# GenCraft Architecture & Interview Defense Guide (`INTERVIEW_ARCHITECTURE_GUIDE.md`)

Concise technical walkthrough for defending GenCraft's architecture, trade-offs, security, and agent engineering in interviews and academic reviews.

---

## 1. End-to-End Request & Agent Flow

1. **Authentication & Role Isolation**:
   - Users register/login via `/api/auth/register` & `/api/auth/login` (with `scrypt$` per-user salted hashes in [userStore.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/userStore.ts) and SHA-256 hashed session tokens persisted in MongoDB `SessionModel`).
   - API routes validate identity via `getAuthenticatedUser(req)` (`gencraft_session` cookie or Bearer token; test `x-user-id` restricted to non-production) and enforce participant/brand ownership (`requireBrandAgentAccess`, `isEngagementParticipant`, `verifyCreatorOwnership`).
2. **Creator Discovery & Refresh**:
   - `GET /api/creators` loads creators through the shared repository (`creatorRepository.ts`), runs 4-layer lexical/domain search (`search.ts`), and filters client-side by Sector → Locality → Language (`directoryFilters.ts`).
3. **Guided Campaign Agent Orchestration**:
   - `POST /api/agent/run` extracts structured `CampaignRequirements` (objective, creator count, Paid budget vs Barter offer, location, language, follower range, timeline, usage rights).
   - **Clarification Gate**: Paid campaigns omitting budget pause in `CLARIFICATION_REQUIRED` rather than hallucinating ₹ spend.
   - **Planning Strategy**: `executeLiveLlmPlanningStrategy` invokes `GroqAdapter` or `GeminiAdapter` for tool selection within `MAX_TOOL_STEPS = 10` and `LLM_TIMEOUT_MS = 9000`. If no keys are present (unless `requireLiveLlm: true`), `executeDeterministicPolicyStrategy` completes required steps deterministically.
   - **Deterministic Safety & Optimizer Guardrails**: LLMs never override eligibility or spend limits. `checkCreatorCompatibility` enforces hard availability, location, language, follower range, and commercial usage compatibility; `optimizeCampaignBudget` finds the highest-scoring creator combination fitting the budget without fabricating missing rates (`PENDING_QUOTATION`).
   - **Human-in-the-Loop Approval Gate**: `publish_campaign_brief` and `send_approved_outreach` stage proposals hashed via SHA-256 (`computeApprovalPayloadHash`). `POST /api/agent/runs/[id]/approve` verifies brand ownership, hash freshness (preventing stale/tampered approvals), and idempotency before creating `Brief` records or sending email (dry-run by default outside explicit production opt-in).
   - **Persistent State & Replanning**: `get_campaign_replies` inspects live `Brief.applicants`, and `replan_campaign` preserves confirmed creators, excludes declined/over-budget creators, and re-optimizes the remaining budget.

---

## 2. Anticipated Senior-Engineer Interview Questions & Honest Answers

### Q1: Is your ML module actually training neural models?
**Honest Answer**: No—and our code explicitly separates deterministic scoring from statistical ML. `embeddings.ts` computes 384-d vectors via SHA-256 n-gram hashing plus domain keyword cluster projections, `outcomePrediction.ts` uses a logistic sigmoid heuristic with cold-start gating (`INSUFFICIENT_HISTORICAL_DATA` when `< 3` projects/events), and `evaluation.ts` runs offline NDCG/Recall/MRR comparisons. This gives explainable, zero-training-data cold-start behavior today while collecting structured telemetry (`MarketplaceEventModel`) for future supervised reranking.

### Q2: How did you prevent LLM hallucinations and unsafe side effects in the agent?
**Honest Answer**: Three deterministic boundaries: (1) Zod validation on every tool input and `AGENT_TOOL_REGISTRY` allowlisting; (2) deterministic commercial compatibility (`checkCreatorCompatibility`), licensing checks (`licensing.ts`), and bounded combinatorial budgeting (`optimizeCampaignBudget`) in TypeScript rather than letting the LLM do arithmetic or invent pricing; (3) SHA-256 approval payload hashing + `POST /approve` server verification so side-effecting brief publishing and emails require explicit Brand confirmation and stay safe in `dryRunEmail` mode during evaluation.

### Q3: What concrete database/performance bottleneck did you find and fix?
**Honest Answer**: In `executeHybridMLMatching` (`rankingAdapter.ts`), the candidate loop previously made `2N` sequential `MarketplaceEventModel.find({ creatorId })` calls (`predictCampaignOutcomes` + `getCreatorEventStats` per creator). Replacing that with `getBatchCreatorEventStats` (a single `MarketplaceEventModel.aggregate` `$match` + `$group` query over the `{ creatorId: 1, eventType: 1 }` index) reduced telemetry queries for `8` candidates from `16` sequential finds down to **1 aggregation** (`singleVsBatchEquivalent: true`, `80ms`). Similarly, adding a run-scoped cache in `AgentToolContext` eliminated repeated full `CreatorModel` scans across tools in a single run.

### Q4: How do you handle dual MongoDB + memory fallbacks safely?
**Honest Answer**: Stores attempt MongoDB first (`connectToDatabase`) and only fall back to bounded in-memory maps when MongoDB is unavailable (such as isolated unit execution). Critical security checks—sessions (`SessionModel`), approval payload hashes, and atomic state transitions (`atomicTransitionEngagement`)—validate consistently across MongoDB and memory paths.
