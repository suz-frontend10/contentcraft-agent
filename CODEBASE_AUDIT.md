# GenCraft Codebase Audit (`CODEBASE_AUDIT.md`)

**Phase**: Phase 1 — Read-Only Architecture, Hallucination & Optimization Audit  
**Git Baseline Commit**: `735cfcf` (`origin`: `https://github.com/suz-frontend10/contentcraft-agent.git`, working tree clean)

---

## 1. Baseline Repository Metrics (Measured)

| Metric | Value | Source / Verification |
|---|---|---|
| Total source files (`src/**/*.{ts,tsx}`) | **135** | File inventory script |
| Total source LOC | **35,116** | Non-asset TS/TSX files |
| React components (`src/components/**/*.tsx`) | **26** | Component scan |
| App Router API routes (`src/app/api/**/route.ts`) | **46** | Route inventory |
| Mongoose models (`src/lib/models/*.ts`) | **15** | Model scan |
| Test files (`tests/**/*.ts`) | **18** | Test directory scan |
| Registered agent tools (`AGENT_TOOL_REGISTRY`) | **15** | [tools.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/agent/tools.ts) |
| Production npm dependencies (`package.json`) | **11** | [package.json](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/package.json#L15-L27) |
| Dev npm dependencies (`package.json`) | **10** | [package.json](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/package.json#L28-L39) |
| Baseline TypeScript check (`npx tsc --noEmit`) | **0 errors** | Executed directly |
| Baseline lint check (`npm run lint`) | **0 errors** (warnings only) | Executed directly |

### Top 10 Largest Source Files (Monolith Hotspots)

| LOC | File | Primary Concern |
|---|---|---|
| 1,845 | [EngagementWorkspace.tsx](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/components/EngagementWorkspace.tsx) | Combines Action Hub, Proposals, Deliverable Version Upload, Spec Check UI, Feedback, Audit Log, and Agreements |
| 1,733 | [CampaignAgentView.tsx](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/components/CampaignAgentView.tsx) | Combines Prompt Launcher, Clarification Gate, Budget/Allocation Table, Approvals, Outreach Replies, Replanning, and Demo Simulator |
| 1,668 | [tools.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/agent/tools.ts) | 15 tool definitions + Zod schemas + DB loading + matching + email/brief formatting |
| 1,477 | [page.tsx](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/app/page.tsx) | Global brand/creator state, search/filters, API sync, view router, modals, and stale unused modal imports |
| 1,376 | [CreatorProfileEditor.tsx](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/components/CreatorProfileEditor.tsx) | Profile metadata editing + portfolio upload/CRUD + completeness gauge |
| 1,057 | [orchestrator.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/agent/orchestrator.ts) | Multi-step planning loop, Groq/Gemini tool-calling adapters, deterministic fallback, approval execution, replanning |
| 923 | [mockData.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/data/mockData.ts) | Fallback seeded creators, briefs, and marketplace fixtures |
| 905 | [BrandSentBriefsView.tsx](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/components/BrandSentBriefsView.tsx) | Brand sent briefs, applicant decisions, outreach tracking, and collaboration handoff |
| 830 | [BriefBuilder.tsx](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/components/BriefBuilder.tsx) | Paid/Barter manual campaign brief creation, AI draft generation, and email dispatch |
| 773 | [engagementStore.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/engagementStore.ts) | MongoDB + memory dual-write store for Engagements, Versions, Checks, Feedback, Shortlists, Audit |

---

## 2. Module-by-Module Classification

### A. Core Domain & Active Features (`Essential` / `Supporting`)

- **Agent Orchestration (`Essential`)**:
  - [orchestrator.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/agent/orchestrator.ts), [tools.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/agent/tools.ts), [requirements.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/agent/requirements.ts), [optimizer.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/agent/optimizer.ts), [security.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/agent/security.ts), [store.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/agent/store.ts), [authHelper.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/agent/authHelper.ts), [demoFixtures.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/agent/demoFixtures.ts).
  - Genuine tool registry, Zod argument validation, bounded ReAct loop, approval payload hashing, prompt-injection sanitization, and persistent `AgentRun` + `BrandPreference` state.
- **Brand & Creator Workflows (`Essential`)**:
  - Auth & Session: [serverAuth.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/serverAuth.ts), [userStore.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/userStore.ts), [auth.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/auth.ts), [AuthModal.tsx](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/components/AuthModal.tsx).
  - Discovery & Profiles: [CreatorCard.tsx](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/components/CreatorCard.tsx), [CreatorProfile.tsx](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/components/CreatorProfile.tsx), [CreatorProfileEditor.tsx](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/components/CreatorProfileEditor.tsx), [PortfolioModal.tsx](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/components/PortfolioModal.tsx), [SavedModal.tsx](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/components/SavedModal.tsx), [profileCompleteness.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/profileCompleteness.ts).
  - Briefs & Collaborations: [BriefBuilder.tsx](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/components/BriefBuilder.tsx), [BriefsFeed.tsx](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/components/BriefsFeed.tsx), [BrandSentBriefsView.tsx](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/components/BrandSentBriefsView.tsx), [HireModal.tsx](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/components/HireModal.tsx), [SendCollabEmailModal.tsx](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/components/SendCollabEmailModal.tsx), [EngagementWorkspace.tsx](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/components/EngagementWorkspace.tsx), [actionResolver.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/actionResolver.ts), [stateMachine.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/stateMachine.ts), [deliveryCheck.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/deliveryCheck.ts), [licensing.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/licensing.ts).
- **AI Provider Layer (`Essential`)**:
  - [provider.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/ai/provider.ts), [groq.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/ai/groq.ts), [gemini.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/ai/gemini.ts), [aiConfigStore.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/aiConfigStore.ts) (`tests/unit/roleGuard.test.ts` depends on `/api/ai/config` and `aiConfigStore`).
- **Search, Matching & Scoring (`Supporting` with Overlap)**:
  - [search.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/search.ts) (Discovery tab live filtering), [matching.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/matching.ts) (structured `Brief` ranking & agent tools), [universalMatching.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/universalMatching.ts) (natural-language matching & ML input), [autoShortlist.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/autoShortlist.ts) (tested in `tests/integration/acceptance.test.ts`).
- **Offline ML Evaluation & Telemetry (`Optional` / Test-Backed)**:
  - [rankingAdapter.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/ml/rankingAdapter.ts), [embeddings.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/ml/embeddings.ts), [outcomePrediction.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/ml/outcomePrediction.ts), [personalization.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/ml/personalization.ts), [evaluation.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/ml/evaluation.ts), [eventTracking.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/ml/eventTracking.ts). Covered by `tests/unit/mlIntelligence.test.ts`, though API routes `/api/ml/*` and `/api/matching` currently have 0 frontend callers.

### B. Unused, Dead, Legacy, or Misleading Artifacts

| Item | Classification | Evidence / Exact References | Risk if Touched |
|---|---|---|---|
| `framer-motion` in `package.json` | **Unused Dependency** | `0` imports across `src/` and `tests/` ([package.json](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/package.json#L18)) | Very low |
| `mongodb` in `package.json` | **Unused Direct Dependency** | `0` direct imports across `src/` and `tests/`; `mongoose` brings its own driver ([package.json](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/package.json#L20)) | Low (verify `tsc` + `build`) |
| [CameraCursor.tsx](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/components/CameraCursor.tsx) | **Unused Component** | `0` references anywhere in `src/` or `tests/` | Very low |
| [VerificationPanel.tsx](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/components/VerificationPanel.tsx) | **Unused + Misleading** | `0` references anywhere; contains hardcoded `99.8%` trust score fallback | Very low |
| [ChatModal.tsx](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/components/ChatModal.tsx) | **Unused / Legacy** | `0` external references; sole caller of unauthenticated `/api/messages` | Medium (confirm removal vs future feature) |
| [AuthGate.tsx](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/components/AuthGate.tsx) + [speech.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/utils/speech.ts) | **Unused / Duplicate** | Imported at [page.tsx](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/app/page.tsx#L15) with `0` JSX usages; duplicates [AuthModal.tsx](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/components/AuthModal.tsx); sole caller of `speech.ts` | Low-Medium |
| [SystemAssistantModal.tsx](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/components/SystemAssistantModal.tsx) + `/api/ai/assistant` | **Unused Import / Legacy** | Imported at [page.tsx](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/app/page.tsx#L16) with `0` JSX usages | Low-Medium |
| [ExplainableMatchModal.tsx](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/components/ExplainableMatchModal.tsx) | **Unused Import / Legacy** | Imported at [page.tsx](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/app/page.tsx#L18) with `0` JSX usages; only caller of `/api/agent/shortlist` UI | Low-Medium |
| [ApiConfigModal.tsx](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/components/ApiConfigModal.tsx) (in `page.tsx`) | **Broken / Unrendered Modal** | State `apiConfigModalOpen` set on [page.tsx](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/app/page.tsx#L1236), imported line 17, but `<ApiConfigModal .../>` is **never rendered in JSX**! | Bugfix / Cleanup |
| `/api/live-sync` ([route.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/app/api/live-sync/route.ts)) + `handleSyncLiveRealPersons` | **Hallucinated / Synthetic Feature** | Navbar Refresh button ([Navbar.tsx](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/components/Navbar.tsx#L183)) triggers [page.tsx](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/app/page.tsx#L418-L442), fetching `randomuser.me` (or fallback `REAL_CREATOR_TEMPLATES`) and attaching fake `215K` followers & `5.1%` engagement as "Live Real Persons" | Medium (replace with real `/api/creators` refresh!) |
| `/api/creators/search` ([route.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/app/api/creators/search/route.ts)) | **Unused / Incomplete Duplicate** | `0` callers; ignores MongoDB `CreatorModel` and filters only `MOCK_CREATORS` | Low |
| `/api/messages` ([route.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/app/api/messages/route.ts)) + `DirectMessage` model | **Unused + Unauthenticated** | Defaults `userId` to `'user-brand-kaveri'`; only called by unused `ChatModal.tsx` | Medium |
| `/api/audit` ([route.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/app/api/audit/route.ts)) | **Unused + Unauthenticated** | `0` callers; returns audit logs with no session/auth check | Low (secure or remove) |
| `/api/auth/send-verification-code` & `/verify-code` + `verificationStore.ts` | **Unused OTP Subsystem** | `0` UI or test callers across repo | Low-Medium |
| `MatchResult` model ([MatchResult.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/models/MatchResult.ts)) | **Write-Only Seed Model** | Only imported by `src/scripts/seed.ts`; `0` runtime readers/writers | Low |

---

## 3. AI-Generated Hallucinations & Misleading Claims

1. **Fake "Live Real Persons" Creator Sync ([live-sync/route.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/app/api/live-sync/route.ts#L1-L100))**: Fetches random faces from `randomuser.me` and injects fabricated creator stats (`followersCount: '215K'`, `engagementRate: '5.1%'`) on clicking the Navbar Refresh button (`page.tsx:418`).
2. **Fabricated Verification Defaults on Creator Creation ([creators/route.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/app/api/creators/route.ts#L118-L134))**: Newly created creators receive `isVerified: true`, `safetyScore: 99.9`, and `certifiedPipeline: 'V24 Neural Production Tier-1'` by default instead of conservative unverified defaults.
3. **Misleading Engine Names (`gencraft-neural-engine` / `gencraft-dense-v1.2`)**:
   - [fallback.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/ai/fallback.ts#L1-L89) & [provider.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/ai/provider.ts): Rule-based keyword template synthesizer reports itself under neural engine terminology (`gencraft-neural-engine`).
   - [embeddings.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/ml/embeddings.ts): Uses deterministic SHA-256 token hashing + static semantic cluster keyword lists (including stale generative-video tokens like `veo`/`kling`/`sora`) rather than a transformer neural embedding model, labeled `gencraft-dense-v1.2`.
4. **Hardcoded Trust Score in [VerificationPanel.tsx](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/components/VerificationPanel.tsx)**: Unused UI displays `99.8%` trust fallback.

---

## 4. SOLID, Architectural & Performance Bottlenecks

1. **N+1 Sequential MongoDB Queries in Hybrid ML Ranking ([rankingAdapter.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/ml/rankingAdapter.ts#L107-L124))**:
   - Inside `for (const match of baselineRun.matches)`, calls `await predictCampaignOutcomes(creator, ...)` (which queries `MarketplaceEventModel.find({ creatorId })` inside `outcomePrediction.ts:53`) **and then** calls `await getCreatorEventStats(creator.id)` **a second time** for the same creator (`2N` sequential DB queries per search!).
   - Fix: Add a batched telemetry aggregator `getBatchCreatorEventStats(creatorIds: string[])` using a single `$in` / aggregation query + pass precomputed stats into `predictCampaignOutcomes`.
2. **Repeated Full-Collection Loads in Agent Tools ([tools.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/agent/tools.ts#L67-L90), lines 208, 311, 410, 455, 1009)**:
   - Each tool (`search_creators`, `evaluate_creators`, `check_compatibility`, `optimize_budget`) re-executes `CreatorModel.find({})` independently within the same agent run, and `send_approved_outreach` runs per-creator `findOne` calls inside a loop.
   - Fix: Introduce a per-run / shared **Creator Repository** helper with request-scoped caching on `AgentToolContext` and batch `$in` lookup for recipients.
3. **Three Overlapping Search/Match Implementations + Duplicated Matching Helpers**:
   - [search.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/search.ts), [matching.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/matching.ts), and [universalMatching.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/universalMatching.ts) duplicate stop-word/text tokenization, keyword matching, budget/rate comparisons, and licensing evaluations while `search.ts` & `matching.ts` remain focused on Instagram + structured `Brief`.
4. **Monolithic React Components & Hooks Warnings**:
   - [page.tsx](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/app/page.tsx) (1,477 LOC), [EngagementWorkspace.tsx](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/components/EngagementWorkspace.tsx) (1,845 LOC), and [CampaignAgentView.tsx](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/components/CampaignAgentView.tsx) (1,733 LOC) mix state orchestration, API calls, filtering, and multi-panel UI rendering.
   - `react-hooks/exhaustive-deps` lint warnings in `CreatorProfileEditor.tsx:159`, `EngagementWorkspace.tsx:219`, and `ChatModal.tsx:99`.
5. **Security & Route Hygiene Gaps**:
   - `/api/audit` exposes audit entries without authentication (`getAuthenticatedUser`).
   - `/api/messages` defaults `userId` to `'user-brand-kaveri'` without authentication.
   - `/api/engagements/[id]/delivery-check` lacks authentication check on `POST`/`GET` unlike other protected endpoints.
   - `AgentOrchestrator` & `provider.ts` mix LLM provider HTTP calls, tool-calling loops, deterministic fallback, and run state persistence inside a single 1,057-LOC module.

---

## 5. Proposed Phased Refactoring & Optimization Plan

### Group A — Low-Risk Safe Cleanups & Bugfixes (No Feature Loss)
1. Remove unused `framer-motion` (and `mongodb` if clean under `tsc`/`build`) from `package.json`.
2. Remove dead/unused modal imports in `src/app/page.tsx` (`AuthGate`, `SystemAssistantModal`, `ExplainableMatchModal`), and either remove dead `apiConfigModalOpen` state/prop OR wire `<ApiConfigModal />` cleanly if needed.
3. Replace the synthetic `/api/live-sync` call inside `handleSyncLiveRealPersons` (`src/app/page.tsx`) with a genuine `/api/creators` directory refresh so refreshing does not inject RandomUser profiles.
4. Relabel misleading identifiers:
   - Update `ai/provider.ts` / `ai/fallback.ts` labels from `'gencraft-neural-engine'` to `'deterministic-template-synthesizer'` (verifying no test breaks).
   - Update `ml/embeddings.ts` docstring/metadata and remove stale non-Instagram `veo`/`kling`/`sora` cluster labels so it honestly describes deterministic lexical-semantic hash projection.
   - Fix `POST /api/creators` default `verification` metadata so new creators do not get fabricated `safetyScore: 99.9` / `'V24 Neural Production Tier-1'` / `isVerified: true` claims.
5. Add session authentication checks to `/api/audit` and `/api/engagements/[id]/delivery-check`.

### Group B — Design Pattern & Modular Refactoring (Pending Approval for Scope / Deletions)
1. **Confirm Removal of Dead Components & Legacy Endpoints**:
   - Delete `CameraCursor.tsx`, `VerificationPanel.tsx`, `AuthGate.tsx` + `src/utils/speech.ts`, `ChatModal.tsx` + `/api/messages` + `DirectMessage.ts`, `SystemAssistantModal.tsx` + `/api/ai/assistant`, `ExplainableMatchModal.tsx`, `/api/live-sync`, `/api/creators/search`, `/api/auth/send-verification-code` + `/verify-code` + `verificationStore.ts`? *(Note: check `/api/agent/shortlist` callers if `ExplainableMatchModal` is removed — `campaignAgent.test.ts` still tests `/api/agent/shortlist`, so keep `/api/agent/shortlist` API route!).*
2. **Apply Clean Design Patterns Where Justified**:
   - **Adapter + Strategy Pattern** for LLM Providers (`src/lib/ai/`): cleanly standardize `GroqAdapter`, `GeminiAdapter`, and `DeterministicFallbackStrategy` behind one `LlmProviderAdapter` interface instead of duplicated `fetch` + tool-step logic in `orchestrator.ts` & `provider.ts`.
   - **Repository Pattern** for Creators & Briefs (`src/lib/repositories/creatorRepository.ts`): unify repeated `CreatorModel.find({})` + `MOCK_CREATORS` fallback + request-scoped caching (`ctx` cache in `tools.ts`) so N+1 loops and duplicate loads vanish.
   - **Batch Query Optimization** in `ml/eventTracking.ts` + `ml/outcomePrediction.ts` + `ml/rankingAdapter.ts`: replace `2N` sequential `MarketplaceEventModel` queries with 1 batched query per ranking run.
   - **Modular Extraction** (preserving identical behavior & props): extract domain utilities/hooks from `page.tsx` (e.g., `useDirectoryFilters`), extract tool schemas/formatters from `tools.ts`, and split large JSX panels in `EngagementWorkspace.tsx` / `CampaignAgentView.tsx` cleanly where helpful without altering UI or API contracts.
