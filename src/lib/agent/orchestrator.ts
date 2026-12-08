import {
  AgentRunRecord,
  ApprovalProposal,
  CampaignRequirements,
} from '../../types/agent';
import { Creator } from '../../types';
import { extractCampaignRequirements, buildClarificationPrompts } from './requirements';
import {
  AGENT_TOOL_REGISTRY,
  AgentToolContext,
  invokeRegisteredTool,
} from './tools';
import {
  computeApprovalPayloadHash,
  isLiveAgentEmailEnabled,
  sanitizeUntrustedCreatorText,
} from './security';
import {
  findAgentRunsByBriefId,
  getAgentRunById,
  getBrandPreferences,
  saveAgentRun,
  transitionAgentRunStatus,
  updateBrandPreferences,
} from './store';

export interface StartAgentRunInput {
  brandId: string;
  brandName: string;
  brandEmail?: string;
  objective: string;
  overrides?: Partial<CampaignRequirements>;
  fixtureCreators?: Creator[];
  dryRunEmail?: boolean;
  forceDeterministic?: boolean;
  requireLiveLlm?: boolean;
  groqApiKey?: string;
  geminiApiKey?: string;
}

export interface ApprovalDecisionInput {
  approvalId: string;
  decision: 'APPROVE' | 'EDIT' | 'REJECT';
  editedPayload?: Record<string, any>;
  decisionNote?: string;
  expectedPayloadHash?: string;
}

const MAX_TOOL_STEPS = 10;
const LLM_TIMEOUT_MS = 9000;

function addTimeline(
  run: AgentRunRecord,
  phase: AgentRunRecord['status'] | string,
  title: string,
  detail: string,
  evidence?: string[]
) {
  run.timeline.push({
    id: `tl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    phase,
    title,
    detail,
    evidence,
    timestamp: new Date().toISOString(),
  });
}

function getToolDeclarationsForLlm() {
  const planningToolNames = [
    'get_brand_preferences',
    'get_campaign_history',
    'search_creators',
    'evaluate_creators',
    'check_compatibility',
    'optimize_budget',
    'generate_campaign_brief',
    'draft_personalized_outreach',
    'publish_campaign_brief',
    'send_approved_outreach',
  ];

  return planningToolNames.map((name) => {
    const tool = AGENT_TOOL_REGISTRY[name];
    return {
      type: 'function',
      function: {
        name: tool.name,
        description: tool.description,
        parameters: tool.jsonSchema,
      },
    };
  });
}

async function callGroqToolStep(
  messages: Array<Record<string, any>>,
  apiKey: string
): Promise<{
  toolCalls: Array<{ id: string; name: string; args: Record<string, any> }>;
  content: string;
  tokens: number;
}> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), LLM_TIMEOUT_MS);

  try {
    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'llama-3.3-70b-versatile',
        messages,
        tools: getToolDeclarationsForLlm(),
        tool_choice: 'auto',
        temperature: 0.2,
        max_tokens: 900,
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      throw new Error(`Groq tool step HTTP ${res.status}`);
    }

    const data = await res.json();
    const msg = data.choices?.[0]?.message || {};
    const rawCalls = Array.isArray(msg.tool_calls) ? msg.tool_calls : [];
    const parsedCalls = rawCalls.map((tc: any) => {
      let args: Record<string, any> = {};
      try {
        args = tc.function?.arguments ? JSON.parse(tc.function.arguments) : {};
      } catch {
        args = {};
      }
      return {
        id: tc.id || `call_${Date.now()}`,
        name: tc.function?.name || '',
        args,
      };
    });

    return {
      toolCalls: parsedCalls,
      content: typeof msg.content === 'string' ? msg.content : '',
      tokens: data.usage?.total_tokens || 650,
    };
  } finally {
    clearTimeout(timer);
  }
}

async function callGeminiToolStep(
  systemInstruction: string,
  conversationSummary: string,
  apiKey: string
): Promise<{
  toolCalls: Array<{ id: string; name: string; args: Record<string, any> }>;
  content: string;
  tokens: number;
}> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), LLM_TIMEOUT_MS);

  try {
    const toolDecls = getToolDeclarationsForLlm().map((t) => ({
      name: t.function.name,
      description: t.function.description,
      parameters: t.function.parameters,
    }));

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemInstruction }] },
          contents: [{ role: 'user', parts: [{ text: conversationSummary }] }],
          tools: [{ functionDeclarations: toolDecls }],
          generationConfig: { temperature: 0.2, maxOutputTokens: 900 },
        }),
        signal: controller.signal,
      }
    );

    if (!res.ok) {
      throw new Error(`Gemini tool step HTTP ${res.status}`);
    }

    const data = await res.json();
    const parts = data.candidates?.[0]?.content?.parts || [];
    const toolCalls: Array<{ id: string; name: string; args: Record<string, any> }> = [];
    let textContent = '';

    for (const part of parts) {
      if (part.functionCall?.name) {
        toolCalls.push({
          id: `gem_${Date.now()}_${toolCalls.length}`,
          name: part.functionCall.name,
          args: part.functionCall.args || {},
        });
      }
      if (part.text) {
        textContent += part.text;
      }
    }

    return {
      toolCalls,
      content: textContent,
      tokens: data.usageMetadata?.totalTokenCount || 600,
    };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Executes the tool-calling agent planning loop using live LLM tool selection
 * (Groq / Gemini) with deterministic policy fallback when LLMs are unavailable,
 * strictly enforcing allowlisting, bounded execution, and observation feedback.
 */
async function executePlanningOrchestration(run: AgentRunRecord, ctx: AgentToolContext) {
  const loopStart = Date.now();
  const groqKey = ctx.groqApiKey || process.env.GROQ_API_KEY;
  const geminiKey = ctx.geminiApiKey || process.env.GOOGLE_GEMINI_API_KEY;

  const systemPrompt = `You are GenCraft Campaign Agent, an autonomous marketing campaign planner.
Your goal: fulfill the brand's structured campaign requirements using ONLY the registered tools.
Workflow guidance:
1. Search & evaluate eligible creators (search_creators, evaluate_creators).
2. Optimize budget & creator subset (optimize_budget).
3. If creators were selected, generate structured briefs (generate_campaign_brief), draft personalized outreach (draft_personalized_outreach), and stage approvals (publish_campaign_brief, send_approved_outreach).
4. Never fabricate creator metrics, budgets, or emails. Never skip hard constraints (location, language, follower range, budget).
5. Stop once proposals & approvals are staged or if zero compatible creators exist.`;

  const messages: Array<Record<string, any>> = [
    { role: 'system', content: systemPrompt },
    {
      role: 'user',
      content: `Campaign Objective: "${sanitizeUntrustedCreatorText(run.originalObjective, 600)}"
Brand: ${run.brandName}
Structured Requirements: ${JSON.stringify({
        creatorCount: run.requirements.creatorCount,
        niche: run.requirements.niche,
        locations: run.requirements.locations,
        preferredLanguages: run.requirements.preferredLanguages,
        followerMin: run.requirements.followerMin,
        followerMax: run.requirements.followerMax,
        collabType: run.requirements.collabType,
        totalBudgetInr: run.requirements.totalBudgetInr,
        barterExchangeDetails: run.requirements.barterExchangeDetails,
        usageRights: run.requirements.usageRights,
        timelineDays: run.requirements.timelineDays,
      })}
Select the next appropriate tool(s).`,
    },
  ];

  const executedToolNames = new Set<string>();
  let usedLiveToolCalling = false;

  if (ctx.requireLiveLlm && !groqKey && !geminiKey) {
    throw new Error('LIVE_LLM_BLOCKED: No GROQ_API_KEY or GOOGLE_GEMINI_API_KEY configured.');
  }

  if (!ctx.forceDeterministic && (groqKey || geminiKey)) {
    for (let step = 0; step < MAX_TOOL_STEPS; step++) {
      // Cancellation check
      const latest = await getAgentRunById(run.id);
      if (latest?.status === 'CANCELLED' || run.status === 'CANCELLED') {
        return;
      }

      let toolCalls: Array<{ id: string; name: string; args: Record<string, any> }> = [];
      let assistantText = '';

      try {
        if (groqKey) {
          const res = await callGroqToolStep(messages, groqKey);
          toolCalls = res.toolCalls;
          assistantText = res.content;
          run.metrics.llmCallsCount += 1;
          run.metrics.estimatedTokensUsed += res.tokens;
          run.metrics.estimatedCostUsd += Number((res.tokens * 0.0000008).toFixed(6));
          run.metrics.providerUsed = 'groq-llama-3.3-70b-tool-calling';
          run.metrics.modelUsed = 'llama-3.3-70b-versatile';
          run.metrics.usedFallback = false;
          usedLiveToolCalling = true;
        } else if (geminiKey) {
          const transcript = messages
            .slice(1)
            .map((m) => `${m.role.toUpperCase()}: ${typeof m.content === 'string' ? m.content : JSON.stringify(m)}`)
            .join('\n\n');
          const res = await callGeminiToolStep(systemPrompt, transcript, geminiKey);
          toolCalls = res.toolCalls;
          assistantText = res.content;
          run.metrics.llmCallsCount += 1;
          run.metrics.estimatedTokensUsed += res.tokens;
          run.metrics.estimatedCostUsd += Number((res.tokens * 0.0000004).toFixed(6));
          run.metrics.providerUsed = 'gemini-1.5-flash-tool-calling';
          run.metrics.modelUsed = 'gemini-1.5-flash';
          run.metrics.usedFallback = false;
          usedLiveToolCalling = true;
        }
      } catch (llmErr: any) {
        if (groqKey && geminiKey && !run.metrics.providerUsed.includes('gemini')) {
          try {
            const transcript = messages
              .slice(1)
              .map((m) => `${m.role.toUpperCase()}: ${typeof m.content === 'string' ? m.content : JSON.stringify(m)}`)
              .join('\n\n');
            const res = await callGeminiToolStep(systemPrompt, transcript, geminiKey);
            toolCalls = res.toolCalls;
            assistantText = res.content;
            run.metrics.llmCallsCount += 1;
            run.metrics.estimatedTokensUsed += res.tokens;
            run.metrics.providerUsed = 'gemini-1.5-flash-tool-calling';
            run.metrics.modelUsed = 'gemini-1.5-flash';
            run.metrics.usedFallback = false;
            usedLiveToolCalling = true;
          } catch (gemErr: any) {
            run.metrics.usedFallback = true;
            if (ctx.requireLiveLlm) {
              throw new Error(`LIVE_LLM_FAILED: ${gemErr?.message || llmErr?.message}`);
            }
            run.errors.push(`Live LLM tool-calling unavailable (${gemErr?.message || llmErr?.message}); fell back to bounded policy planner.`);
            break;
          }
        } else {
          run.metrics.usedFallback = true;
          if (ctx.requireLiveLlm) {
            throw new Error(`LIVE_LLM_FAILED: ${llmErr?.message}`);
          }
          run.errors.push(`Live LLM tool-calling unavailable (${llmErr?.message}); fell back to bounded policy planner.`);
          break;
        }
      }

      if (toolCalls.length === 0) {
        if (assistantText) {
          addTimeline(run, run.status, 'Agent Decision Summary', sanitizeUntrustedCreatorText(assistantText, 300));
        }
        break;
      }

      messages.push({
        role: 'assistant',
        content: assistantText || null,
        tool_calls: toolCalls.map((tc) => ({
          id: tc.id,
          type: 'function',
          function: { name: tc.name, arguments: JSON.stringify(tc.args) },
        })),
      });

      for (const tc of toolCalls) {
        if (run.metrics.toolCallsCount >= MAX_TOOL_STEPS) break;

        if (tc.name === 'search_creators') transitionAgentRunStatus(run, 'SEARCHING');
        else if (tc.name === 'evaluate_creators' || tc.name === 'check_compatibility') transitionAgentRunStatus(run, 'EVALUATING');
        else if (tc.name === 'optimize_budget') transitionAgentRunStatus(run, 'OPTIMIZING');

        const result = await invokeRegisteredTool(tc.name, tc.args, ctx);
        executedToolNames.add(tc.name);

        addTimeline(run, run.status, `Executed ${tc.name}`, result.summary);

        messages.push({
          role: 'tool',
          tool_call_id: tc.id,
          name: tc.name,
          content: JSON.stringify({ ok: result.ok, summary: result.summary, data: result.data }),
        });
      }

      // Stop early if staging approvals completed and creators were processed
      if (
        executedToolNames.has('optimize_budget') &&
        (run.selectedCreators.length === 0 ||
          (executedToolNames.has('publish_campaign_brief') && executedToolNames.has('send_approved_outreach')))
      ) {
        break;
      }
    }
  }

  if (ctx.requireLiveLlm && (!usedLiveToolCalling || executedToolNames.size === 0)) {
    run.metrics.usedFallback = true;
    throw new Error('LIVE_LLM_NO_TOOLS: LLM responded without selecting any registered tools.');
  }

  // Policy guarantee: complete any required deterministic pipeline steps not yet executed by LLM
  // (or when running with forceDeterministic / offline LLM fallback)
  if (!usedLiveToolCalling && run.metrics.providerUsed === 'uninitialized') {
    run.metrics.providerUsed = 'deterministic-policy-planner';
    run.metrics.modelUsed = 'deterministic-policy-planner';
    run.metrics.usedFallback = true;
  }

  if (!executedToolNames.has('search_creators')) {
    transitionAgentRunStatus(run, 'SEARCHING');
    const r = await invokeRegisteredTool('search_creators', {}, ctx);
    addTimeline(run, 'SEARCHING', 'Creator Database Searched', r.summary);
  }

  if (!executedToolNames.has('evaluate_creators')) {
    transitionAgentRunStatus(run, 'EVALUATING');
    const r = await invokeRegisteredTool('evaluate_creators', {}, ctx);
    addTimeline(run, 'EVALUATING', 'Creators Evaluated & Scored', r.summary);
  }

  if (!executedToolNames.has('optimize_budget')) {
    transitionAgentRunStatus(run, 'OPTIMIZING');
    const r = await invokeRegisteredTool('optimize_budget', {}, ctx);
    addTimeline(run, 'OPTIMIZING', 'Budget & Creator Combination Optimized', r.summary);
  }

  if (run.selectedCreators.length > 0) {
    if (!executedToolNames.has('generate_campaign_brief')) {
      const r = await invokeRegisteredTool('generate_campaign_brief', {}, ctx);
      addTimeline(run, 'OPTIMIZING', 'Structured Briefs Prepared', r.summary);
    }
    if (!executedToolNames.has('draft_personalized_outreach')) {
      const r = await invokeRegisteredTool('draft_personalized_outreach', {}, ctx);
      addTimeline(run, 'OPTIMIZING', 'Personalized Outreach Drafted', r.summary);
    }
    if (!executedToolNames.has('publish_campaign_brief')) {
      const r = await invokeRegisteredTool('publish_campaign_brief', {}, ctx);
      addTimeline(run, 'AWAITING_APPROVAL', 'Brief Publish Approvals Staged', r.summary);
    }
    if (!executedToolNames.has('send_approved_outreach')) {
      const r = await invokeRegisteredTool('send_approved_outreach', {}, ctx);
      addTimeline(run, 'AWAITING_APPROVAL', 'Email Outreach Approvals Staged', r.summary);
    }
  }

  run.completedSteps = Array.from(new Set(run.toolExecutions.map((t) => t.toolName)));
  run.metrics.executionLatencyMs += Date.now() - loopStart;
}

function evaluateGoalSatisfactionAndSetGate(run: AgentRunRecord) {
  const req = run.requirements;

  if (run.selectedCreators.length === 0) {
    transitionAgentRunStatus(
      run,
      'BLOCKED',
      `No creators satisfied all mandatory constraints (${req.hardConstraints.join('; ') || req.niche}).`
    );

    // Stage optional constraint relaxation proposal for human approval (never silently relaxed!)
    if (req.followerMin !== undefined || req.followerMax !== undefined || req.locations.length > 0) {
      const existingRelax = run.pendingApprovals.find((p) => p.actionType === 'RELAX_CONSTRAINT' && p.status === 'PENDING');
      if (!existingRelax) {
        const relaxPayload = {
          followerMin: req.followerMin ? Math.max(5000, Math.round(req.followerMin * 0.5)) : undefined,
          followerMax: req.followerMax ? Math.round(req.followerMax * 3) : undefined,
          keepLocations: req.locations,
        };
        run.pendingApprovals.push({
          id: `apr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          actionType: 'RELAX_CONSTRAINT',
          title: 'Approve Relaxing Follower Range to Find Eligible Creators',
          summary: `0 creators matched exact constraints (${req.hardConstraints.join(', ')}). Approve expanding follower cap to re-search without removing language/niche rules.`,
          payload: relaxPayload,
          payloadHash: computeApprovalPayloadHash(relaxPayload),
          status: 'PENDING',
          createdAt: new Date().toISOString(),
        });
      }
    }

    addTimeline(
      run,
      'BLOCKED',
      'Campaign Blocked on Hard Constraints',
      run.statusReason || 'No compatible creators found.'
    );
    return;
  }

  // If fewer creators than requested or budget tight, still move to AWAITING_APPROVAL for matched ones + note shortfall
  const shortfall = req.creatorCount - run.selectedCreators.length;
  const reason =
    shortfall > 0
      ? `Found ${run.selectedCreators.length} of ${req.creatorCount} requested creators within constraints/budget. Review proposed shortlist & approvals.`
      : `All ${run.selectedCreators.length} creator slot(s) planned within constraints. Brand approval required before publishing or sending emails.`;

  transitionAgentRunStatus(run, 'AWAITING_APPROVAL', reason);
  run.events.push({
    id: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    type: 'SHORTLIST_PROPOSED',
    source: 'agent',
    summary: reason,
    timestamp: new Date().toISOString(),
    processedByAgent: true,
  });
  addTimeline(run, 'AWAITING_APPROVAL', 'Human Approval Required', reason);
}

// ============================================================================
// PUBLIC ORCHESTRATOR ENTRYPOINTS
// ============================================================================

export async function startCampaignAgentRun(input: StartAgentRunInput): Promise<AgentRunRecord> {
  const startMs = Date.now();
  const brandPrefs = await getBrandPreferences(input.brandId, input.brandName);
  const extracted = await extractCampaignRequirements(input.objective, input.overrides, {
    groqApiKey: input.groqApiKey,
    geminiApiKey: input.geminiApiKey,
    forceDeterministic: input.forceDeterministic,
  });

  const runId = `run-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const campaignId = `cmp-${Date.now().toString(36)}`;
  const now = new Date().toISOString();

  const run: AgentRunRecord = {
    id: runId,
    brandId: input.brandId,
    brandName: input.brandName,
    campaignId,
    originalObjective: input.objective.trim(),
    requirements: extracted.requirements,
    clarifications: extracted.clarifications,
    executionPlan: [
      'Understand structured requirements & validate mandatory constraints',
      'Discover & evaluate compatible creators',
      'Optimize creator combination within budget / barter rules',
      'Draft tailored briefs & personalized outreach',
      'Await human approval before publishing or sending outreach',
      'Monitor creator replies & replan on rejections or rate changes',
    ],
    completedSteps: [],
    status: 'DRAFT',
    toolExecutions: [],
    timeline: [
      {
        id: `tl-${Date.now()}-init`,
        phase: 'DRAFT',
        title: 'Campaign Objective Received',
        detail: `Extracted ${extracted.requirements.collabType.toUpperCase()} campaign for ${extracted.requirements.creatorCount} ${extracted.requirements.niche} creator(s) via ${extracted.provider}.`,
        evidence: extracted.requirements.hardConstraints,
        timestamp: now,
      },
    ],
    selectedCreators: [],
    excludedCreators: [],
    budgetAllocation: {
      collabType: extracted.requirements.collabType,
      totalApprovedBudgetInr: extracted.requirements.totalBudgetInr || 0,
      proposedAllocationInr: 0,
      confirmedCommitmentInr: 0,
      remainingAvailableBudgetInr: extracted.requirements.totalBudgetInr || 0,
      pendingQuotationsCount: 0,
      targetCreatorCount: extracted.requirements.creatorCount,
      selectedCreatorCount: 0,
      confirmedCreatorCount: 0,
      unfulfilledCount: extracted.requirements.creatorCount,
      isWithinBudget: true,
      optimizationStrategy: 'Pending optimization',
      notes: [],
    },
    pendingApprovals: [],
    events: [
      {
        id: `evt-${Date.now()}-obj`,
        type: 'OBJECTIVE_RECEIVED',
        source: 'brand',
        summary: input.objective.trim(),
        timestamp: now,
        processedByAgent: true,
      },
    ],
    draftBriefs: [],
    draftOutreachMessages: [],
    metrics: {
      toolCallsCount: 0,
      llmCallsCount: extracted.usedLlm ? 1 : 0,
      estimatedTokensUsed: extracted.usedLlm ? 500 : 0,
      estimatedCostUsd: extracted.usedLlm ? 0.0004 : 0,
      providerUsed: extracted.usedLlm ? extracted.provider : 'uninitialized',
      executionLatencyMs: Date.now() - startMs,
    },
    replanCount: 0,
    needsReplan: false,
    errors: [],
    createdAt: now,
    updatedAt: now,
  };

  if (brandPrefs.excludedCreatorIds.length > 0) {
    run.requirements.excludedCreatorIds = Array.from(
      new Set([...run.requirements.excludedCreatorIds, ...brandPrefs.excludedCreatorIds])
    );
  }

  // Gate on missing mandatory commercial terms or conflicting constraints
  if (extracted.clarifications.length > 0) {
    transitionAgentRunStatus(
      run,
      'CLARIFICATION_REQUIRED',
      extracted.clarifications.map((c) => c.question).join(' ')
    );
    addTimeline(
      run,
      'CLARIFICATION_REQUIRED',
      'Clarification Required',
      extracted.clarifications.map((c) => c.question).join(' ')
    );
    return saveAgentRun(run);
  }

  transitionAgentRunStatus(run, 'PLANNING', 'Generated multi-step campaign execution plan.');
  await saveAgentRun(run);

  const ctx: AgentToolContext = {
    brandId: input.brandId,
    brandName: input.brandName,
    brandEmail: input.brandEmail,
    run,
    fixtureCreators: input.fixtureCreators,
    dryRunEmail: input.dryRunEmail ?? !isLiveAgentEmailEnabled(),
    forceDeterministic: input.forceDeterministic,
    requireLiveLlm: input.requireLiveLlm,
    groqApiKey: input.groqApiKey,
    geminiApiKey: input.geminiApiKey,
  };

  try {
    await executePlanningOrchestration(run, ctx);
    evaluateGoalSatisfactionAndSetGate(run);
  } catch (err: any) {
    if (input.requireLiveLlm) {
      transitionAgentRunStatus(run, 'FAILED', err?.message || 'Live LLM orchestration failed.');
      run.errors.push(err?.message || 'Live LLM orchestration failed.');
      await saveAgentRun(run);
      throw err;
    }
    throw err;
  }

  await updateBrandPreferences(input.brandId, input.brandName, {
    pastCampaignCount: (brandPrefs.pastCampaignCount || 0) + 1,
    preferredCollabType: run.requirements.collabType,
    preferredLanguages: run.requirements.preferredLanguages,
    preferredLocations: run.requirements.locations,
    preferredNiches: [run.requirements.niche],
  });

  return saveAgentRun(run);
}

export async function submitClarificationAnswers(
  runId: string,
  brandId: string,
  answers: Record<string, any>,
  opts: Omit<StartAgentRunInput, 'brandId' | 'brandName' | 'objective'> & { brandName?: string } = {}
): Promise<AgentRunRecord> {
  const run = await getAgentRunById(runId);
  if (!run) throw new Error(`Agent run "${runId}" not found.`);
  if (run.brandId !== brandId) throw new Error('FORBIDDEN: Brand ownership check failed.');
  if (run.status === 'CANCELLED') throw new Error('Cannot update a cancelled campaign run.');

  const req = { ...run.requirements };
  if (answers.totalBudgetInr !== undefined) {
    const parsed = Number(String(answers.totalBudgetInr).replace(/[^\d.]/g, ''));
    if (Number.isFinite(parsed) && parsed > 0) req.totalBudgetInr = Math.round(parsed);
  }
  if (answers.perCreatorBudgetInr !== undefined) {
    const parsed = Number(String(answers.perCreatorBudgetInr).replace(/[^\d.]/g, ''));
    if (Number.isFinite(parsed) && parsed > 0) {
      req.perCreatorBudgetInr = Math.round(parsed);
      if (!req.totalBudgetInr) req.totalBudgetInr = req.perCreatorBudgetInr * req.creatorCount;
    }
  }
  if (answers.barterExchangeDetails) {
    req.barterExchangeDetails = String(answers.barterExchangeDetails).trim();
  }
  if (answers.collabType === 'paid' || answers.collabType === 'barter') {
    req.collabType = answers.collabType;
  }
  if (answers.followerMin !== undefined) req.followerMin = Number(answers.followerMin) || undefined;
  if (answers.followerMax !== undefined) req.followerMax = Number(answers.followerMax) || undefined;

  run.requirements = req;
  run.clarifications = buildClarificationPrompts(req);

  if (run.clarifications.length > 0) {
    transitionAgentRunStatus(run, 'CLARIFICATION_REQUIRED', run.clarifications.map((c) => c.question).join(' '));
    return saveAgentRun(run);
  }

  transitionAgentRunStatus(run, 'PLANNING', 'Clarifications received; executing campaign plan.');
  addTimeline(run, 'PLANNING', 'Clarifications Provided', 'Mandatory campaign terms confirmed.');

  const ctx: AgentToolContext = {
    brandId: run.brandId,
    brandName: opts.brandName || run.brandName,
    brandEmail: opts.brandEmail,
    run,
    fixtureCreators: opts.fixtureCreators,
    dryRunEmail: opts.dryRunEmail ?? !isLiveAgentEmailEnabled(),
    forceDeterministic: opts.forceDeterministic,
    groqApiKey: opts.groqApiKey,
    geminiApiKey: opts.geminiApiKey,
  };

  await executePlanningOrchestration(run, ctx);
  evaluateGoalSatisfactionAndSetGate(run);
  return saveAgentRun(run);
}

export async function processApprovalsAndExecute(
  runId: string,
  brandId: string,
  decisions: ApprovalDecisionInput[],
  opts: { fixtureCreators?: Creator[]; dryRunEmail?: boolean; brandEmail?: string } = {}
): Promise<{ run: AgentRunRecord; executedCount: number; rejectedCount: number; errors: string[] }> {
  const run = await getAgentRunById(runId);
  if (!run) throw new Error(`Agent run "${runId}" not found.`);
  if (run.brandId !== brandId) throw new Error('FORBIDDEN: Brand ownership check failed.');
  if (run.status === 'CANCELLED') throw new Error('Cannot execute approvals on a cancelled campaign run.');

  const errors: string[] = [];
  let executedCount = 0;
  let rejectedCount = 0;
  let triggerReplan = false;

  transitionAgentRunStatus(run, 'EXECUTING', 'Processing brand approval decisions.');

  for (const decision of decisions) {
    const approval = run.pendingApprovals.find((p) => p.id === decision.approvalId);
    if (!approval) {
      errors.push(`Approval "${decision.approvalId}" not found.`);
      continue;
    }

    if (approval.status === 'EXECUTED') {
      continue; // Idempotent guard against duplicate approval submission
    }
    if (approval.status === 'EXPIRED') {
      errors.push(`Approval "${approval.title}" expired because its payload changed.`);
      continue;
    }

    if (decision.expectedPayloadHash && decision.expectedPayloadHash !== approval.payloadHash) {
      approval.status = 'EXPIRED';
      errors.push(`Stale approval for "${approval.title}" rejected; payload modified.`);
      continue;
    }

    if (decision.decision === 'REJECT') {
      approval.status = 'REJECTED';
      approval.decidedAt = new Date().toISOString();
      approval.decisionNote = decision.decisionNote;
      rejectedCount += 1;

      if (approval.targetCreatorId && (approval.actionType === 'PUBLISH_BRIEF' || approval.actionType === 'SEND_EMAIL')) {
        const rec = run.selectedCreators.find((c) => c.creatorId === approval.targetCreatorId);
        if (rec) {
          rec.outreachStatus = 'EXCLUDED';
          if (!run.requirements.excludedCreatorIds.includes(rec.creatorId)) {
            run.requirements.excludedCreatorIds.push(rec.creatorId);
          }
        }
      }

      run.events.push({
        id: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        type: 'APPROVAL_REJECTED',
        source: 'brand',
        creatorId: approval.targetCreatorId,
        creatorName: approval.targetCreatorName,
        summary: `Rejected proposal: ${approval.title}`,
        timestamp: new Date().toISOString(),
        processedByAgent: true,
      });
      continue;
    }

    if (decision.decision === 'EDIT' && decision.editedPayload) {
      approval.payload = decision.editedPayload;
      approval.payloadHash = computeApprovalPayloadHash(decision.editedPayload);
      approval.status = 'EDITED';
    } else {
      approval.status = 'APPROVED';
    }
    approval.decidedAt = new Date().toISOString();
    approval.decisionNote = decision.decisionNote;

    run.events.push({
      id: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type: 'APPROVAL_GRANTED',
      source: 'brand',
      creatorId: approval.targetCreatorId,
      creatorName: approval.targetCreatorName,
      summary: `Approved: ${approval.title}`,
      timestamp: new Date().toISOString(),
      processedByAgent: true,
    });

    const ctx: AgentToolContext = {
      brandId: run.brandId,
      brandName: run.brandName,
      brandEmail: opts.brandEmail,
      run,
      fixtureCreators: opts.fixtureCreators,
      dryRunEmail: opts.dryRunEmail ?? !isLiveAgentEmailEnabled(),
      approvedActionId: approval.id,
    };

    if (approval.actionType === 'PUBLISH_BRIEF') {
      const res = await invokeRegisteredTool('publish_campaign_brief', {}, ctx);
      if (res.ok) executedCount += 1;
      else errors.push(res.summary);
    } else if (approval.actionType === 'SEND_EMAIL' || approval.actionType === 'FOLLOW_UP_OUTREACH') {
      const res = await invokeRegisteredTool('send_approved_outreach', {}, ctx);
      if (res.ok) executedCount += 1;
      else errors.push(res.summary);
    } else if (approval.actionType === 'BUDGET_INCREASE') {
      const newBudget = Number(approval.payload.requiredTotalBudgetInr);
      if (Number.isFinite(newBudget) && newBudget > 0) {
        run.requirements.totalBudgetInr = newBudget;
        run.requirements.excludedCreatorIds = run.requirements.excludedCreatorIds.filter(
          (id) => id !== approval.targetCreatorId
        );
        const rec = run.selectedCreators.find((c) => c.creatorId === approval.targetCreatorId);
        if (rec) {
          rec.outreachStatus = 'PROPOSED';
          if (approval.payload.quotedRateInr) {
            rec.allocatedBudgetInr = Number(approval.payload.quotedRateInr);
          }
        }
        approval.status = 'EXECUTED';
        approval.executedAt = new Date().toISOString();
        executedCount += 1;
        triggerReplan = true;
      }
    } else if (approval.actionType === 'RELAX_CONSTRAINT') {
      run.requirements.followerMin = approval.payload.followerMin;
      run.requirements.followerMax = approval.payload.followerMax;
      approval.status = 'EXECUTED';
      approval.executedAt = new Date().toISOString();
      executedCount += 1;
      triggerReplan = true;
    } else if (approval.actionType === 'REVISED_TERMS' || approval.actionType === 'CONFIRM_COLLAB') {
      approval.status = 'EXECUTED';
      approval.executedAt = new Date().toISOString();
      executedCount += 1;
    }
  }

  if (triggerReplan) {
    transitionAgentRunStatus(run, 'REPLANNING', 'Approved constraint/budget update triggered replanning.');
    await invokeRegisteredTool(
      'replan_campaign',
      { reason: 'Approved constraint or budget adjustment' },
      {
        brandId: run.brandId,
        brandName: run.brandName,
        run,
        fixtureCreators: opts.fixtureCreators,
        dryRunEmail: opts.dryRunEmail ?? !isLiveAgentEmailEnabled(),
      }
    );
    evaluateGoalSatisfactionAndSetGate(run);
  } else {
    const hasPendingApprovals = run.pendingApprovals.some((p) => p.status === 'PENDING');
    const allAccepted =
      run.selectedCreators.length >= run.requirements.creatorCount &&
      run.selectedCreators.every((c) => c.outreachStatus === 'ACCEPTED');

    if (allAccepted) {
      transitionAgentRunStatus(run, 'COMPLETED', 'All target creator collaborations accepted.');
    } else if (hasPendingApprovals) {
      transitionAgentRunStatus(run, 'AWAITING_APPROVAL', 'Remaining proposals await brand approval.');
    } else {
      transitionAgentRunStatus(run, 'MONITORING', 'Approved outreach executed; monitoring creator responses.');
    }
  }

  addTimeline(
    run,
    run.status,
    'Approved Actions Executed',
    `Executed ${executedCount} action(s), rejected ${rejectedCount}. Status: ${run.status}.`
  );

  const saved = await saveAgentRun(run);
  return { run: saved, executedCount, rejectedCount, errors };
}

export async function resumeOrReevaluateRun(
  runId: string,
  brandId: string,
  opts: { fixtureCreators?: Creator[]; dryRunEmail?: boolean; reason?: string; forceReplan?: boolean } = {}
): Promise<AgentRunRecord> {
  const run = await getAgentRunById(runId);
  if (!run) throw new Error(`Agent run "${runId}" not found.`);
  if (run.brandId !== brandId) throw new Error('FORBIDDEN: Brand ownership check failed.');
  if (run.status === 'CANCELLED') throw new Error('Cannot resume a cancelled run.');

  const ctx: AgentToolContext = {
    brandId: run.brandId,
    brandName: run.brandName,
    run,
    fixtureCreators: opts.fixtureCreators,
    dryRunEmail: opts.dryRunEmail ?? !isLiveAgentEmailEnabled(),
  };

  // 1. Poll real on-platform creator replies
  const replyRes = await invokeRegisteredTool('get_campaign_replies', {}, ctx);
  addTimeline(run, run.status, 'Campaign Replies Checked', replyRes.summary);

  const hasRejectionsOrNegotiations = run.selectedCreators.some(
    (c) => c.outreachStatus === 'REJECTED' || c.outreachStatus === 'NEGOTIATION_REQUESTED'
  );
  const hasShortfall = run.selectedCreators.filter((c) => c.outreachStatus !== 'EXCLUDED').length < run.requirements.creatorCount;

  if (opts.forceReplan || run.needsReplan || hasRejectionsOrNegotiations || hasShortfall) {
    transitionAgentRunStatus(run, 'REPLANNING', opts.reason || 'Detected campaign change or creator shortfall.');
    const repRes = await invokeRegisteredTool(
      'replan_campaign',
      { reason: opts.reason || 'Creator rejection, higher quote, or slot shortfall detected' },
      ctx
    );
    addTimeline(run, 'REPLANNING', 'Campaign Replanned', repRes.summary);
    evaluateGoalSatisfactionAndSetGate(run);
  } else {
    const allAccepted =
      run.selectedCreators.length >= run.requirements.creatorCount &&
      run.selectedCreators.every((c) => c.outreachStatus === 'ACCEPTED');
    if (allAccepted) {
      transitionAgentRunStatus(run, 'COMPLETED', 'All creator slots accepted.');
    }
  }

  return saveAgentRun(run);
}

export async function cancelAgentRun(runId: string, brandId: string): Promise<AgentRunRecord> {
  const run = await getAgentRunById(runId);
  if (!run) throw new Error(`Agent run "${runId}" not found.`);
  if (run.brandId !== brandId) throw new Error('FORBIDDEN: Brand ownership check failed.');

  const t = transitionAgentRunStatus(run, 'CANCELLED', 'Cancelled by brand owner.');
  if (!t.allowed && run.status !== 'CANCELLED') {
    run.status = 'CANCELLED';
    run.statusReason = 'Cancelled by brand owner.';
  }

  for (const p of run.pendingApprovals) {
    if (p.status === 'PENDING' || p.status === 'APPROVED' || p.status === 'EDITED') {
      p.status = 'EXPIRED';
    }
  }

  run.events.push({
    id: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    type: 'RUN_CANCELLED',
    source: 'brand',
    summary: 'Campaign Agent run cancelled; pending proposals expired.',
    timestamp: new Date().toISOString(),
    processedByAgent: true,
  });
  addTimeline(run, 'CANCELLED', 'Campaign Run Cancelled', 'Execution stopped and pending approvals invalidated.');

  return saveAgentRun(run);
}

/**
 * Event-driven adaptation hook invoked when a creator applies, rejects, accepts,
 * or requests a higher rate on an agent-linked brief.
 */
export async function handleCreatorBriefReplyEvent(params: {
  briefId: string;
  creatorId: string;
  creatorName: string;
  note?: string;
  decisionStatus?: 'INTERESTED' | 'ACCEPTED' | 'REJECTED' | 'NEGOTIATION_REQUESTED' | 'MORE_INFO_REQUIRED';
  quotedRateInr?: number;
  fixtureCreators?: Creator[];
}): Promise<AgentRunRecord[]> {
  const linkedRuns = await findAgentRunsByBriefId(params.briefId);
  if (linkedRuns.length === 0) return [];

  const updatedRuns: AgentRunRecord[] = [];

  for (const run of linkedRuns) {
    if (run.status === 'CANCELLED') continue;

    const rec = run.selectedCreators.find((c) => c.creatorId === params.creatorId);
    const derivedStatus =
      params.decisionStatus ||
      (params.quotedRateInr
        ? 'NEGOTIATION_REQUESTED'
        : /\b(reject|decline|unavailable)\b/i.test(params.note || '')
          ? 'REJECTED'
          : /\b(accept|confirm|agreed)\b/i.test(params.note || '')
            ? 'ACCEPTED'
            : 'INTERESTED');

    if (rec) {
      rec.creatorReplyNote = sanitizeUntrustedCreatorText(params.note, 260);
      if (params.quotedRateInr) rec.quotedRateInr = params.quotedRateInr;
      rec.outreachStatus = derivedStatus;
    }

    const evtType =
      derivedStatus === 'REJECTED'
        ? 'CREATOR_REJECTED'
        : derivedStatus === 'NEGOTIATION_REQUESTED'
          ? 'CREATOR_QUOTED_HIGHER'
          : derivedStatus === 'ACCEPTED'
            ? 'CREATOR_CONFIRMED'
            : 'CREATOR_APPLIED';

    run.events.push({
      id: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type: evtType,
      source: 'creator',
      creatorId: params.creatorId,
      creatorName: params.creatorName,
      summary: `${params.creatorName}: ${derivedStatus}${params.quotedRateInr ? ` (₹${params.quotedRateInr.toLocaleString('en-IN')})` : ''}${params.note ? ` — "${sanitizeUntrustedCreatorText(params.note, 140)}"` : ''}`,
      timestamp: new Date().toISOString(),
      processedByAgent: false,
    });

    if (derivedStatus === 'REJECTED' || derivedStatus === 'NEGOTIATION_REQUESTED') {
      run.needsReplan = true;
      await saveAgentRun(run);
      const replanned = await resumeOrReevaluateRun(run.id, run.brandId, {
        fixtureCreators: params.fixtureCreators,
        forceReplan: true,
        reason: `${params.creatorName} triggered ${derivedStatus}`,
      });
      updatedRuns.push(replanned);
    } else {
      const allAccepted =
        run.selectedCreators.length >= run.requirements.creatorCount &&
        run.selectedCreators.every((c) => c.outreachStatus === 'ACCEPTED');
      if (allAccepted) {
        transitionAgentRunStatus(run, 'COMPLETED', 'All selected creators confirmed participation.');
      }
      updatedRuns.push(await saveAgentRun(run));
    }
  }

  return updatedRuns;
}
