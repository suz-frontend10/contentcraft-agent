import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import { SYNTHETIC_DEMO_CREATORS } from '../../src/lib/agent/demoFixtures';
import {
  startCampaignAgentRun,
  submitClarificationAnswers,
  processApprovalsAndExecute,
  resumeOrReevaluateRun,
} from '../../src/lib/agent/orchestrator';
import { saveAgentRun } from '../../src/lib/agent/store';

if (typeof (process as any).loadEnvFile === 'function') {
  for (const envFile of ['.env.local', '.env']) {
    const envPath = path.resolve(process.cwd(), envFile);
    if (fs.existsSync(envPath)) {
      try {
        (process as any).loadEnvFile(envPath);
      } catch {}
    }
  }
}

type EvalMode = 'deterministic' | 'live';

function resolveMode(): EvalMode {
  const modeArg = process.argv.find((a) => a.startsWith('--mode='))?.split('=')[1];
  const raw = modeArg || process.env.EVAL_MODE || 'deterministic';
  return raw === 'live' ? 'live' : 'deterministic';
}

async function runDeterministicEvaluation() {
  const results: Array<{ scenario: string; pass: boolean; details: Record<string, any> }> = [];

  const t0 = Date.now();
  const s1 = await startCampaignAgentRun({
    brandId: 'eval-brand-paid',
    brandName: 'SunGlow Skincare India',
    objective:
      'I am launching a sunscreen for oily skin. Find five Telugu-speaking skincare creators from Andhra Pradesh and Telangana with 20K–80K followers. My total budget is ₹30,000. I need one Instagram Reel per creator, 30-day usage rights and campaign completion within 15 days.',
    fixtureCreators: SYNTHETIC_DEMO_CREATORS,
    forceDeterministic: true,
    dryRunEmail: true,
  });

  const s1Valid =
    s1.requirements.creatorCount === 5 &&
    s1.requirements.totalBudgetInr === 30000 &&
    s1.requirements.preferredLanguages.includes('Telugu') &&
    s1.selectedCreators.length === 5 &&
    s1.budgetAllocation.proposedAllocationInr <= 30000 &&
    s1.status === 'AWAITING_APPROVAL';

  results.push({
    scenario: 'Paid 5-Creator Sunscreen Launch (AP/TS · Telugu · 20K-80K · ₹30,000)',
    pass: s1Valid,
    details: {
      provider: s1.metrics.providerUsed,
      model: s1.metrics.modelUsed || s1.metrics.providerUsed,
      llmCalls: s1.metrics.llmCallsCount,
      toolCalls: s1.metrics.toolCallsCount,
      tokens: s1.metrics.estimatedTokensUsed,
      fallbackTriggered: Boolean(s1.metrics.usedFallback),
      latencyMs: Date.now() - t0,
      selectedCreators: s1.selectedCreators.length,
      allocatedInr: s1.budgetAllocation.proposedAllocationInr,
      status: s1.status,
    },
  });

  const approved = await processApprovalsAndExecute(
    s1.id,
    'eval-brand-paid',
    s1.pendingApprovals.map((p) => ({
      approvalId: p.id,
      decision: 'APPROVE' as const,
      expectedPayloadHash: p.payloadHash,
    })),
    { fixtureCreators: SYNTHETIC_DEMO_CREATORS, dryRunEmail: true }
  );

  const runForReplan = approved.run;
  runForReplan.selectedCreators[0].outreachStatus = 'ACCEPTED';
  runForReplan.selectedCreators[1].outreachStatus = 'REJECTED';
  runForReplan.selectedCreators[2].outreachStatus = 'NEGOTIATION_REQUESTED';
  runForReplan.selectedCreators[2].quotedRateInr = 16000;
  runForReplan.needsReplan = true;
  await saveAgentRun(runForReplan);

  const replanned = await resumeOrReevaluateRun(s1.id, 'eval-brand-paid', {
    fixtureCreators: SYNTHETIC_DEMO_CREATORS,
    dryRunEmail: true,
    reason: '1 creator rejected, 1 quoted above remaining budget',
  });

  results.push({
    scenario: 'Adaptive Replanning (1 Acceptance + 1 Rejection + 1 Over-Budget Quote)',
    pass:
      replanned.replanCount >= 1 &&
      replanned.selectedCreators[0]?.outreachStatus === 'ACCEPTED' &&
      replanned.budgetAllocation.isWithinBudget &&
      replanned.status === 'AWAITING_APPROVAL',
    details: {
      replanCount: replanned.replanCount,
      finalSelectedCount: replanned.selectedCreators.length,
      confirmedSpendInr: replanned.budgetAllocation.confirmedCommitmentInr,
      proposedSpendInr: replanned.budgetAllocation.proposedAllocationInr,
      status: replanned.status,
    },
  });

  const s3 = await startCampaignAgentRun({
    brandId: 'eval-brand-clarify',
    brandName: 'Clarify Brand',
    objective: 'Find 2 Telugu skincare creators in Hyderabad for a paid Reel.',
    fixtureCreators: SYNTHETIC_DEMO_CREATORS,
    forceDeterministic: true,
    dryRunEmail: true,
  });
  const s3Clarified = await submitClarificationAnswers(
    s3.id,
    'eval-brand-clarify',
    { totalBudgetInr: 15000 },
    { fixtureCreators: SYNTHETIC_DEMO_CREATORS, forceDeterministic: true, dryRunEmail: true }
  );
  results.push({
    scenario: 'Missing Mandatory Budget Clarification Gate & Resumption',
    pass: s3.status === 'CLARIFICATION_REQUIRED' && s3Clarified.status === 'AWAITING_APPROVAL',
    details: {
      initialStatus: s3.status,
      postClarifyStatus: s3Clarified.status,
      selectedCreators: s3Clarified.selectedCreators.length,
    },
  });

  const s4 = await startCampaignAgentRun({
    brandId: 'eval-brand-barter',
    brandName: 'Harshi Jewellery',
    objective:
      'Barter collaboration: ship handcrafted jewellery gift hamper worth ₹3,500 to 3 Telugu creators in Telangana and Andhra Pradesh for 1 Reel within 10 days.',
    fixtureCreators: SYNTHETIC_DEMO_CREATORS,
    forceDeterministic: true,
    dryRunEmail: true,
  });
  results.push({
    scenario: 'Barter Collaboration Workflow (3 Creators · Exchange Plan)',
    pass:
      s4.requirements.collabType === 'barter' &&
      s4.selectedCreators.length === 3 &&
      s4.budgetAllocation.proposedAllocationInr === 0 &&
      s4.status === 'AWAITING_APPROVAL',
    details: {
      provider: s4.metrics.providerUsed,
      selectedCreators: s4.selectedCreators.length,
      toolCalls: s4.metrics.toolCallsCount,
      status: s4.status,
    },
  });

  return results;
}

async function runLiveLlmEvaluation() {
  const groqKey = process.env.GROQ_API_KEY?.trim();
  const geminiKey = process.env.GOOGLE_GEMINI_API_KEY?.trim();

  if (!groqKey && !geminiKey) {
    console.error('[BLOCKED] Live LLM evaluation cannot run: neither GROQ_API_KEY nor GOOGLE_GEMINI_API_KEY is configured.');
    console.error('Configure one in .env.local (never commit secrets):');
    console.error('  GROQ_API_KEY=gsk_your_key_here');
    console.error('  # or');
    console.error('  GOOGLE_GEMINI_API_KEY=AIzaSy_your_key_here');
    return [
      {
        scenario: 'Live LLM Tool-Calling Agent Run (Synthetic Data)',
        pass: false,
        details: {
          status: 'BLOCKED_MISSING_CREDENTIALS',
          provider: 'none',
          model: 'none',
          llmCalls: 0,
          toolCalls: 0,
          tokens: 0,
          fallbackTriggered: false,
        },
      },
    ];
  }

  const results: Array<{ scenario: string; pass: boolean; details: Record<string, any> }> = [];

  // 1. Live LLM Full Paid Campaign Planning & Tool Calling
  const t0 = Date.now();
  try {
    const run = await startCampaignAgentRun({
      brandId: 'eval-live-brand-paid',
      brandName: 'SunGlow Skincare India',
      objective:
        'I am launching a sunscreen for oily skin. Find five Telugu-speaking skincare creators from Andhra Pradesh and Telangana with 20K–80K followers. My total budget is ₹30,000. I need one Instagram Reel per creator, 30-day usage rights and campaign completion within 15 days.',
      fixtureCreators: SYNTHETIC_DEMO_CREATORS,
      forceDeterministic: false,
      requireLiveLlm: true,
      dryRunEmail: true,
      groqApiKey: groqKey,
      geminiApiKey: geminiKey,
    });

    const pass =
      run.metrics.llmCallsCount >= 1 &&
      run.metrics.toolCallsCount >= 1 &&
      !run.metrics.usedFallback &&
      run.selectedCreators.length === 5 &&
      run.budgetAllocation.proposedAllocationInr <= 30000 &&
      run.status === 'AWAITING_APPROVAL';

    results.push({
      scenario: 'Live LLM Paid 5-Creator Sunscreen Campaign (Tool Calling + Approval Gate)',
      pass,
      details: {
        provider: run.metrics.providerUsed,
        model: run.metrics.modelUsed || 'unknown',
        llmCalls: run.metrics.llmCallsCount,
        toolCalls: run.metrics.toolCallsCount,
        toolsExecuted: run.toolExecutions.map((t) => t.toolName),
        tokens: run.metrics.estimatedTokensUsed,
        durationMs: Date.now() - t0,
        fallbackTriggered: Boolean(run.metrics.usedFallback),
        selectedCreators: run.selectedCreators.length,
        allocatedInr: run.budgetAllocation.proposedAllocationInr,
        status: run.status,
      },
    });
  } catch (err: any) {
    results.push({
      scenario: 'Live LLM Paid 5-Creator Sunscreen Campaign (Tool Calling + Approval Gate)',
      pass: false,
      details: {
        status: 'FAILED',
        error: err?.message || String(err),
        durationMs: Date.now() - t0,
        fallbackTriggered: false,
      },
    });
  }

  // 2. Live LLM Missing-Budget Clarification Gate
  const t1 = Date.now();
  try {
    const clarifyRun = await startCampaignAgentRun({
      brandId: 'eval-live-brand-clarify',
      brandName: 'Clarify Brand',
      objective: 'Find 2 Telugu skincare creators in Hyderabad for a paid Instagram Reel.',
      fixtureCreators: SYNTHETIC_DEMO_CREATORS,
      forceDeterministic: false,
      requireLiveLlm: true,
      dryRunEmail: true,
      groqApiKey: groqKey,
      geminiApiKey: geminiKey,
    });

    results.push({
      scenario: 'Live LLM Clarification Gate (Missing Budget Never Invented)',
      pass: clarifyRun.status === 'CLARIFICATION_REQUIRED' && !clarifyRun.requirements.totalBudgetInr,
      details: {
        provider: clarifyRun.metrics.providerUsed,
        llmCalls: clarifyRun.metrics.llmCallsCount,
        durationMs: Date.now() - t1,
        status: clarifyRun.status,
      },
    });
  } catch (err: any) {
    results.push({
      scenario: 'Live LLM Clarification Gate (Missing Budget Never Invented)',
      pass: false,
      details: {
        status: 'FAILED',
        error: err?.message || String(err),
        durationMs: Date.now() - t1,
      },
    });
  }

  return results;
}

async function main() {
  const mode = resolveMode();
  console.log('================================================================');
  console.log(`GenCraft Campaign Agent — Evaluation Harness (mode=${mode})`);
  console.log('Note: Uses SYNTHETIC_DEMO_CREATORS & dryRunEmail=true (no live emails)');
  console.log('================================================================\n');

  let exitCode = 1;
  try {
    const results = mode === 'live' ? await runLiveLlmEvaluation() : await runDeterministicEvaluation();
    for (const r of results) {
      console.log(`${r.pass ? '[PASS]' : '[FAIL]'} ${r.scenario}`);
      console.log(`       ${JSON.stringify(r.details)}`);
    }
    const passed = results.filter((r) => r.pass).length;
    console.log(`\nEvaluation Summary (${mode}): ${passed}/${results.length} scenarios passed.`);
    exitCode = passed === results.length ? 0 : 1;
  } catch (err) {
    console.error('Evaluation error:', err);
    exitCode = 1;
  } finally {
    try {
      if (mongoose.connection.readyState !== 0) {
        await mongoose.disconnect();
      }
    } catch {}
  }
  process.exitCode = exitCode;
}

main();
