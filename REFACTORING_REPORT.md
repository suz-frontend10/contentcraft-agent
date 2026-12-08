# GenCraft Refactoring Report (`REFACTORING_REPORT.md`)

**Baseline Checkpoint**: `baseline-pre-refactor` (`735cfcf`, clean working tree)  
**Target Branch State**: Refactored working tree (not pushed to GitHub; existing MongoDB collections and records preserved)

---

## 1. Before-and-After Comparison

| Metric | Before (`735cfcf`) | After Refactoring | Delta / Notes |
|---|---:|---:|---|
| Source files (`src/**/*.{ts,tsx}`) | 135 | 125 | -10 net (16 removed, 6 extracted) |
| Total source LOC | 35,116 | 32,221 | -2,895 LOC (-8.2%) |
| React components (`src/components/**/*.tsx`) | 26 | 21 | -7 dead components removed, +2 extracted |
| App Router API routes (`src/app/api/**/route.ts`) | 46 | 40 | -6 dead / synthetic routes removed |
| Mongoose models (`src/lib/models/*.ts`) | 15 | 14 | `DirectMessage.ts` removed (DB records intact) |
| Production npm dependencies | 11 | 9 | Removed unused `framer-motion` & `mongodb` |
| Dev npm dependencies | 10 | 10 | Unchanged |
| Registered agent tools | 15 | 15 | Preserved 100% |
| Telemetry queries in `executeHybridMLMatching` (`N=8` creators) | `2N` (16 sequential `find` calls) | **1** batched `aggregate` (`0` `find`) | Verified via [verify_telemetry_batch.ts](file:///C:/Users/susanna/.gemini/antigravity/brain/47838146-95a2-4df2-86ad-9e761cdeaae1/scratch/verify_telemetry_batch.ts) (`singleVsBatchEquivalent: true`, `80ms`) |
| Creator queries across single agent planning run | 4+ full collection scans + per-recipient `findOne` | 1 cached load in `AgentToolContext` | Scoped strictly to `(run.id, brandId)` |
| TypeScript check (`npx tsc --noEmit`) | 0 errors | **0 errors** | `TSC_EXIT=0` |
| ESLint (`npm run lint`) | 0 errors (`react-hooks/exhaustive-deps` warnings in 3 files) | **0 errors** (`0` hook dependency warnings) | `LINT_EXIT=0` (only `@next/next/no-img-element` warnings remain) |
| Test suite (`npm test`) | 147/147 passed, 1 skipped | **148/148 passed, 1 skipped** | `TEST_EXIT=0` (+1 security regression test) |
| Production build (`npm run build`) | 27 static pages (baseline prior sprint) | **Exit 0** (`20/20` static pages + dynamic routes) | `BUILD_EXIT=0` |
| Deterministic agent eval (`npm run eval:agent`) | 4/4 passed | **4/4 passed** | `EVAL_EXIT=0` (`llmCalls: 0`, `tokens: 0`) |
| Live LLM agent eval (`npm run eval:agent:live`) | Blocked (no API keys) | **BLOCKED_MISSING_CREDENTIALS** (`0/1`) | `LIVE_EVAL_EXIT=1` (honest fail; no fallback faking) |

---

## 2. Removed Code & Dependencies (With Verification Evidence)

### Dependencies Removed ([package.json](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/package.json))
1. `framer-motion`: `0` imports across `src/` and `tests/`.
2. `mongodb` (direct dependency): `0` direct imports across `src/` and `tests/` (`mongoose` bundles its own driver; verified via `tsc --noEmit`, `npm test`, and `npm run build`).

### Unused / Legacy / Synthetic Files Removed (16 files)
- **UI Components (`7`)**:
  - [CameraCursor.tsx] — `0` external references.
  - [VerificationPanel.tsx] — `0` external references; contained hardcoded `99.8%` trust score fallback.
  - [AuthGate.tsx] + [src/utils/speech.ts] — imported unused in `page.tsx`; duplicated active [AuthModal.tsx](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/components/AuthModal.tsx).
  - [ChatModal.tsx] — `0` external references; only caller of unauthenticated `/api/messages`.
  - [SystemAssistantModal.tsx] — imported unused in `page.tsx`.
  - [ApiConfigModal.tsx] — imported unused in `page.tsx`; `apiConfigModalOpen` state never rendered modal JSX.
  - [ExplainableMatchModal.tsx] — imported unused in `page.tsx`; explainable matching evidence remains active inside [CampaignAgentView.tsx](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/components/CampaignAgentView.tsx), [matching.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/matching.ts), [autoShortlist.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/autoShortlist.ts), and `/api/agent/shortlist`.
- **API Routes (`6`) & Supporting Modules (`3`)**:
  - `/api/live-sync` — called `randomuser.me` and injected fabricated `215K` / `5.1%` creators on Navbar refresh; replaced by real `handleRefreshCreators` fetching `/api/creators`.
  - `/api/ai/assistant` — only called by unused `SystemAssistantModal.tsx`.
  - `/api/messages` + `src/lib/models/DirectMessage.ts` — unauthenticated chat route/model used only by unused `ChatModal.tsx` (MongoDB collection untouched).
  - `/api/creators/search` — `0` callers; ignored MongoDB and searched only static fixtures.
  - `/api/auth/send-verification-code`, `/api/auth/verify-code`, `src/lib/verificationStore.ts` — `0` UI or test callers across the repository.

---

## 3. Hallucinations, Fabricated Data & Misleading Labels Fixed

1. **Fake Creator Sync Replaced**: `handleSyncLiveRealPersons` (`/api/live-sync`) in [page.tsx](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/app/page.tsx) and [Navbar.tsx](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/components/Navbar.tsx) replaced with `handleRefreshCreators` (`"Refresh Creators"`), fetching real records from `/api/creators`.
2. **Fabricated Creator Registration Defaults Removed**:
   - `POST /api/creators` ([route.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/app/api/creators/route.ts)): removed default `isVerified: true`, `safetyScore: 99.9`, `'V24 Neural Production Tier-1'`, `'Platform Audited Checkpoint Tier-1'`, `rating: 5.0`, `reviewCount: 1`, and synthetic `12000` fallback hourly rate.
   - [AuthModal.tsx](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/components/AuthModal.tsx): new registrations default to `isVerified: false`, `rating: 0`, `reviewCount: 0`, `completedProjects: 0` without fabricated `verifiedDetails`.
   - [CreatorProfileEditor.tsx](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/components/CreatorProfileEditor.tsx) & `/api/creators/profile` ([route.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/app/api/creators/profile/route.ts)): fallback creator objects no longer invent verification, ratings (`5.0`), or completed projects (`8`).
   - [CreatorCard.tsx](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/components/CreatorCard.tsx): missing follower count displays `'Not declared'` instead of `'Verified'`.
3. **Misleading Engine & Model Terminology Corrected**:
   - Replaced `'gencraft-neural-engine'` with `'deterministic-template-engine'` across [provider.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/ai/provider.ts), [requirements.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/agent/requirements.ts), [tools.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/agent/tools.ts), and [backendReliability.test.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/tests/unit/backendReliability.test.ts).
   - Replaced stale `veo`/`kling`/`sora` cluster keys and text references with Instagram creator formats/tools (`reels`, `stories`, `carousel`, `ugc`, `premiere`, `capcut`, `lightroom`) in [embeddings.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/ml/embeddings.ts), [outcomePrediction.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/ml/outcomePrediction.ts), [universalMatching.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/universalMatching.ts), [search.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/search.ts), [engagementStore.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/engagementStore.ts), and [evaluation.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/ml/evaluation.ts).

---

## 4. Security Hardening Applied

- **[/api/audit](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/app/api/audit/route.ts)**: Enforces `getAuthenticatedUser(req)` (`401`), engagement/brief ownership checks (`403`), scoped filtering when listing without filters, and removal of sensitive `recipientEmail` from returned `details`.
- **[/api/engagements/[id]/delivery-check](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/app/api/engagements/[id]/delivery-check/route.ts)**: Enforces `401` authentication and `403` `isEngagementParticipant(user, engagement)` isolation on both `GET` and `POST`, and attributes audit records strictly to authenticated `user.id` rather than request body fields.
- **[/api/engagements/[id]](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/app/api/engagements/[id]/route.ts)**: Closed unauthenticated bypass by returning `401 UNAUTHORIZED` when unauthenticated before checking `403 FORBIDDEN`.
- **Added Security Regression Tests**: Section `13h` in [campaignAgent.test.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/tests/unit/campaignAgent.test.ts) verifies `401` / `403` / `200` for `/api/audit` and `/api/engagements/[id]/delivery-check`.

---

## 5. Modular Extractions & Hook Fixes

- Created [src/lib/repositories/creatorRepository.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/repositories/creatorRepository.ts) (consolidated 6 duplicate `CreatorModel.find` + `MOCK_CREATORS` paths).
- Created [src/lib/ai/adapters.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/ai/adapters.ts) (unified Groq/Gemini HTTP adapters & timeout handling used by `provider.ts` and `orchestrator.ts`).
- Created [src/lib/agent/toolHelpers.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/agent/toolHelpers.ts) (run-scoped creator cache and pure requirement/approval helpers extracted from `tools.ts`).
- Created [src/lib/directoryFilters.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/directoryFilters.ts) (extracted directory filter options and `filterPriorityCreators` from `page.tsx`).
- Created [src/components/EngagementModals.tsx](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/components/EngagementModals.tsx) & [src/components/AgentTrackingStage.tsx](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/components/AgentTrackingStage.tsx) (reduced `EngagementWorkspace.tsx` from `1,845` -> `1,606` LOC and `CampaignAgentView.tsx` from `1,733` -> `1,536` LOC).
- Resolved all `react-hooks/exhaustive-deps` warnings in `CreatorProfileEditor.tsx` and `EngagementWorkspace.tsx` using `useCallback`.

---

## 6. Remaining Limitations & Technical Debt

1. **Live LLM Evaluation Requires Keys**: `GROQ_API_KEY` and `GOOGLE_GEMINI_API_KEY` are unset in `.env.local`, so live tool calling remains unexecuted against external APIs (`npm run eval:agent:live` returns `BLOCKED_MISSING_CREDENTIALS`).
2. **Legacy `<img>` Tags**: ESLint still reports `@next/next/no-img-element` warnings on avatar/portfolio `<img>` tags across components (external dynamic domains).
3. **Rule-Based ML Modules**: `src/lib/ml/*` provides deterministic lexical-cluster cosine projection (`embeddings.ts`), hardcoded-weight sigmoid heuristics (`outcomePrediction.ts`), and IR metrics (`evaluation.ts`); it is **not** a trained ML model and relies on sparse telemetry until real campaign volume accumulates.
4. **Large Component Files Remaining**: While reduced, [EngagementWorkspace.tsx](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/components/EngagementWorkspace.tsx) (`1,606` LOC), [tools.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/agent/tools.ts) (`1,541` LOC), [CampaignAgentView.tsx](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/components/CampaignAgentView.tsx) (`1,536` LOC), and [page.tsx](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/app/page.tsx) (`1,392` LOC) can be split further only if future UI complexity grows.
5. **Pre-existing `scratch/` Scripts**: Untouched tracked dev scripts in `scratch/` were excluded in [tsconfig.json](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/tsconfig.json#L26) rather than deleted.
