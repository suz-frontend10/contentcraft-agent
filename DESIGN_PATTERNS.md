# GenCraft Design Patterns (`DESIGN_PATTERNS.md`)

GenCraft applies pragmatic TypeScript and functional design patterns only where real architectural duplication, incompatible external interfaces, or state/safety invariants justify them.

---

## 1. Adapter Pattern — LLM Vendor Isolation

- **Problem**: `provider.ts`, `groq.ts`, `gemini.ts`, and `orchestrator.ts` duplicated `fetch`, `AbortController` timeouts, header formatting, and response parsing for Groq's OpenAI-compatible schema vs Google Gemini's `generateContent` / `functionDeclarations` schema.
- **Files**:
  - [src/lib/ai/adapters.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/ai/adapters.ts) (`LlmProviderAdapter`, `groqAdapter`, `geminiAdapter`, `resolveAvailableAdapters`)
  - [src/lib/ai/provider.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/ai/provider.ts)
  - [src/lib/agent/orchestrator.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/agent/orchestrator.ts)
- **Implementation**: Plain TypeScript `LlmProviderAdapter` interface + object literal implementations (`groqAdapter`, `geminiAdapter`) with one shared `postJsonWithTimeout` helper.
- **SOLID Improved**: **Dependency Inversion** (orchestrator and brief generator depend on `LlmProviderAdapter`), **Single Responsibility** (HTTP vendor details stay out of orchestration).
- **Alternatives & Trade-offs**: Class inheritance hierarchy (`BaseLlmClient`) was rejected as unnecessary ceremony; plain objects implementing one interface are simpler and tree-shake cleanly.
- **Verification**: `tests/unit/backendReliability.test.ts` and `tests/unit/campaignAgent.test.ts` pass (`npm test` `148/148`).

---

## 2. Strategy Pattern — Live LLM vs Deterministic Policy Planning

- **Problem**: Live LLM tool calling and the deterministic policy fallback were interleaved inside one 220-line loop in `orchestrator.ts`, blurring when real AI vs policy logic ran.
- **Files**: [src/lib/agent/orchestrator.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/agent/orchestrator.ts) (`executeLiveLlmPlanningStrategy`, `executeDeterministicPolicyStrategy`, `executePlanningOrchestration`)
- **Implementation**: Separate planning strategy functions selected explicitly by `ctx.forceDeterministic`, `ctx.requireLiveLlm`, and available adapters—never disguising the deterministic planner as an LLM provider.
- **SOLID Improved**: **Open/Closed** and **Single Responsibility**.
- **Trade-offs**: Both strategies operate on shared `AgentRunRecord` and `invokeRegisteredTool` so policy guardrails run identically after either path.
- **Verification**: `npm run eval:agent` passes all 4 deterministic scenarios; `npm run eval:agent:live` fails fast with `BLOCKED_MISSING_CREDENTIALS` instead of silently falling back.

---

## 3. Repository Pattern + Per-Run Scoped Cache — Creator Data Access

- **Problem**: Six modules independently duplicated `CreatorModel.find({})` + `MOCK_CREATORS` fallback logic, and a single agent run scanned the entire `CreatorModel` collection 4+ times plus per-recipient `findOne` calls.
- **Files**:
  - [src/lib/repositories/creatorRepository.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/repositories/creatorRepository.ts) (`getAllCreators`, `getCreatorById`, `getCreatorsByIds`)
  - [src/lib/agent/toolHelpers.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/agent/toolHelpers.ts) (`loadRunScopedCreators`)
  - Callers: `tools.ts`, `/api/creators`, `/api/agent/shortlist`, `/api/matching`, `/api/ml/evaluation`, `/api/ml/predict-outcome`
- **Implementation**: Shared repository functions paired with a per-run cache on `AgentToolContext` keyed strictly by `${run.id}:${brandId}:${fixtureCount}` with an invalidation flag.
- **SOLID Improved**: **DRY**, **Single Responsibility**, **Separation of Concerns**.
- **Trade-offs**: Cache exists strictly in memory for the lifetime of a single `startCampaignAgentRun` / `resumeOrReevaluateRun` invocation—preventing stale cross-run reads or cross-brand leakage without adding Redis.
- **Verification**: `tests/unit/campaignAgent.test.ts` and `tests/unit/creatorProfilePortfolio.test.ts` verify creator retrieval, matching, and approval execution.

---

## 4. Command / Allowlisted Tool Registry — Bounded Agent Execution

- **Problem**: Giving an LLM direct database or email execution access creates prompt-injection and unvalidated-argument risks.
- **Files**: [src/lib/agent/tools.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/agent/tools.ts) (`AGENT_TOOL_REGISTRY`, `invokeRegisteredTool`)
- **Implementation**: Declarative registry of 15 tools (`AgentToolDefinition`), each paired with a Zod `inputSchema`, `requiresApproval` metadata, and centralized `invokeRegisteredTool` dispatcher recording execution telemetry.
- **SOLID Improved**: **Interface Segregation** & **Open/Closed**.
- **Verification**: `campaignAgent.test.ts` explicitly verifies non-allowlisted tools return `BLOCKED` and invalid arguments return `ERROR`.

---

## 5. Finite State Machine (FSM) — Engagement & Agent Lifecycles

- **Files**:
  - [src/lib/stateMachine.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/stateMachine.ts) (`validateEngagementTransition` for 19 engagement stages + optimistic concurrency check in `engagementStore.ts`)
  - [src/lib/agent/store.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/agent/store.ts) (`transitionAgentRunStatus`, `VALID_AGENT_TRANSITIONS`)
- **Implementation**: Explicit transition tables rejecting illegal state jumps and concurrent stale writes (`atomicTransitionEngagement`).
- **Verification**: `tests/unit/stateMachine.test.ts`, `tests/unit/commissionWorkflow.test.ts`, and `tests/unit/backendReliability.test.ts`.
