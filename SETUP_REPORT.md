# GenCraft (CreatorMatch-AI) — Local Setup & Verification Report (`SETUP_REPORT.md`)

**Date**: 2026-12-02  
**Workspace**: `c:\Users\susanna\OneDrive\Desktop\GenCraft`  
**Live Local URL**: `http://localhost:3000` (Dev server currently running via `npm run dev`)

---

## 1. Installation Status
- **Node.js**: `v24.12.0` (verified via `node -v`)
- **npm**: `11.6.2` (verified via `npm -v`)
- **Dependencies**: Installed cleanly via `npm install`, plus dev dependencies `eslint@^8.57.0` and `eslint-config-next@14.2.15` added to support non-interactive `npm run lint` (`next lint`).

## 2. Environment Configuration Status
- Created [`.env.local`](.env.local) from [`.env.example`](.env.example) (without overwriting any existing file and without hardcoding secrets).
- Configured variables:
  - `MONGODB_URI=mongodb://127.0.0.1:27017/gencraft-marketplace`
  - `NEXT_PUBLIC_APP_URL=http://localhost:3000`
  - `GROQ_API_KEY=` (left blank; optional)
  - `GOOGLE_GEMINI_API_KEY=` (left blank; optional)
  - `NEXT_PUBLIC_FIREBASE_API_KEY=` (left blank; optional — needed only if enabling Firebase client Auth/Storage/Firestore and passing Suite 15 Test 1)
- Note: `.env.local` is ignored by `.gitignore` and has not been committed.

## 3. Database Status
- **Engine**: Local MongoDB Server running on `127.0.0.1:27017` (`gencraft-marketplace`).
- **Connectivity**: Verified `connected` (`readyState: 1`) via `/api/ready` (`latencyMs: 0–20ms`) and direct Mongoose checks.
- **Seeding (`npm run seed`)**: Executed with explicit user approval. Seeded:
  - `8` baseline Creators (`MOCK_CREATORS`)
  - `2` baseline Briefs (`brief-novaphone-demo`, `brief-2`)
  - `8` precomputed `MatchResult` records
  - Demo engagements (`eng-demo-kaveri-novaphone` in `FINAL_REVIEW`, `eng-proposal-nandi-ev` in `CONTACTED`) with `DeliverableVersion`, `VersionFeedback`, `DeliveryCheck`, and `AuditLog` records.
- **Persistence Across Restart**: Verified by creating briefs and engagements through the API, stopping/restarting `npm run dev`, and querying `GET /api/briefs` and `GET /api/engagements` — records (`brief-1796231240526`, `eng-1796231240576` in `COMPLETED`) persisted across the restart.

## 4. AI Provider Status
- **Cloud Providers (`GROQ_API_KEY`, `GOOGLE_GEMINI_API_KEY`)**: Not configured (blank in `.env.local`).
- **Deterministic Platform Engine (`gencraft-neural-engine`)**: Verified active via `GET /api/ready` (`localNeuralEngine.configured: true`), `POST /api/ai/generate-brief`, and invalid-key failover testing (`groqApiKey: 'gsk_invalid_test_key'` cleanly failed over to `gencraft-neural-engine`).
- **Hybrid ML & Auto-Shortlist**: Verified live via `POST /api/matching`, `GET /api/ml/evaluation`, `POST /api/agent/shortlist`, and `POST /api/agent/shortlist/:id/action`.

## 5. Build, Typecheck & Lint Status (After Final Code Edit)
- **`npx tsc --noEmit`**: Passed (`Command exited with code 0`, `0` TypeScript errors).
- **`npm run lint`**: Passed (`Command exited with code 0`, `0` ESLint errors; pre-existing `@next/next/no-img-element` and `react-hooks/exhaustive-deps` warnings remain).
- **`npm run build`**: Passed (`Command exited with code 0`, 24/24 static pages and all 37 App Router API/page routes compiled cleanly).

## 6. Test Results (After Final Code Edit)

### Automated Master Suite (`npm test` -> `npx tsx tests/run-all.ts`)
- **Result**: **`122/124 PASSED (2 FAILED)`** (exit code `1`).
- Suites 1–12 and 14 passed 100%; Suite 13 had 12/13 passing (`Offline Evaluation Engine` failed on this post-E2E run); Suite 15 had 9/10 passing (`Firebase Client` config check failed due to unset `NEXT_PUBLIC_FIREBASE_API_KEY`).

### Live HTTP API & End-to-End Verification (Against `http://localhost:3000`)
- **Page & Health Probes**: `/` -> `200`, `/creators/creator-1` -> `200`, `/creator/profile` -> `200`, `/api/health` -> `200`, `/api/ready` -> `200` (`database.status: "connected"`).
- **Live AI & E2E Workflow Suite**: **`22/22 PASSED`**:
  - Brief generation (`gencraft-neural-engine`), empty prompt `400 VALIDATION_ERROR`, and invalid Groq key failover.
  - Creator discovery, tool/verified filtering, and public creator profile retrieval (`creator-1`).
  - Hybrid ML matching (`POST /api/matching`) and hard licensing gate (`creator-4` flagged `MISMATCH`, score capped at `25`, ranked last).
  - Autonomous Auto-Shortlist Agent (`POST /api/agent/shortlist`) evaluating candidates, outputting shortlist + excluded candidate reasons, and persisting brand decision (`POST /api/agent/shortlist/:id/action` -> `ACCEPTED`).
  - Full E2E engagement lifecycle with cookie sessions: Brand register/login (`/api/auth/me`) -> Creator register -> RBAC negative checks (`creator` -> `POST /api/engagements` `403`, `brand` -> `PUT /api/creators/profile` `403`, unauthenticated -> `POST /api/upload` `401`) -> Brand creates brief -> AI matches brief -> Brand creates proposal (`CONTACTED`) -> Brand blocked from `CREATOR_ACCEPTED` (`403`) -> Creator accepts (`CREATOR_ACCEPTED`) -> Brand confirms agreement (`IN_PRODUCTION`) -> Creator submits Draft V1 (`DRAFT_SUBMITTED`, `DeliveryCheck` `PASS`) -> Brand approves (`FINAL_REVIEW` -> `DELIVERY_APPROVED` -> `COMPLETED`) -> Terminal immutability (`409`) and `0` remaining workplace actions.

## 7. Fixed Errors
1. **Missing ESLint Setup (`npm run lint` interactive prompt)**: Added [`.eslintrc.json`](.eslintrc.json) (`{"extends": "next/core-web-vitals"}`) and installed `eslint@^8.57.0` and `eslint-config-next@14.2.15` so `npm run lint` executes non-interactively.
2. **React Hooks Order Violation (`src/components/ApiConfigModal.tsx`)**: Moved `useEffect` above the early `if (!isOpen || currentUser?.role !== 'brand') return null;` guard to resolve `react-hooks/rules-of-hooks`.
3. **Unescaped JSX Entities (`src/components/CreatorProfileEditor.tsx`, `src/components/EngagementWorkspace.tsx`)**: Escaped literal quotes/apostrophes (`&quot;`, `&apos;`) to satisfy `react/no-unescaped-entities`.
4. **Cross-Route In-Memory Session Isolation (`src/lib/userStore.ts`)**: Anchored `memoryUsers` and `activeSessions` maps on `globalThis` so `gencraft_session` cookies created in `/api/auth/register` and `/api/auth/login` are visible to `/api/auth/me`, `/api/engagements`, `/api/creators/profile`, and `/api/engagements/[id]/transition`.
5. **Test Env File Loading (`tests/run-all.ts`)**: Extended env loader to read `.env.local` in addition to `.env` when running `npm test`.

## 8. Remaining Errors
1. **Suite 15 Test 1 (`tests/unit/firebaseBriefAssignment.test.ts`)**: Fails (`Configured: false`) because `NEXT_PUBLIC_FIREBASE_API_KEY` is intentionally left blank in `.env.local` (no Firebase API key provided).
2. **Suite 13 Test 7 (`tests/unit/mlIntelligence.test.ts`)**: `Offline Evaluation Engine` reported `Hybrid NDCG@10: 0.5742, Recall@3: 0.5, Latency: 40.6ms` (failing the `>= 0.60` threshold) on the final run after live `POST /api/matching` calls accumulated `RESULT_IMPRESSION` events with `0` acceptances in MongoDB `marketplaceevents`, which shifts the 5% conversion weight in `rankingAdapter.ts` (`getCreatorEventStats`).

## 9. Known Limitations
- **In-Memory Fallback & Session Ephemerality**: `activeSessions` in `src/lib/userStore.ts` resides in `globalThis` memory; restarting the Node server invalidates existing `gencraft_session` cookies and requires logging in again. If MongoDB is stopped, `engagementStore.ts`, `briefs/route.ts`, and `creators/route.ts` fall back to non-persistent in-memory caches, and `PUT /api/creators/profile` returns `503 DATABASE_UNAVAILABLE`.
- **Unauthenticated Route Fallbacks**: `POST /api/briefs`, `POST /api/engagements`, `POST /api/engagements/[id]/transition`, and `POST /api/agent/shortlist` include test-compatibility fallbacks when no session cookie/header is supplied.
- **Test Pollution in MongoDB**: Running `npm test` inserts timestamped test users, briefs, creators, engagements, and telemetry events into the configured `MONGODB_URI` database (`gencraft-marketplace`).
- **Browser Verification Scope**: Direct browser rendering on `http://localhost:3000` was visually confirmed on the landing page and guest discovery header before the browser verification subagent was canceled; all page/API routes (`/`, `/creators/creator-1`, `/creator/profile`, `/api/health`, `/api/ready`) were verified via HTTP `200` checks.

## 10. AI Agent Architecture Summary
- **Brief Synthesis (`src/lib/ai/provider.ts`)**: Multi-tier inference pipeline trying Groq (`llama-3.3-70b-versatile`), failing over to Google Gemini (`gemini-1.5-flash`), and falling back to the zero-network deterministic `gencraft-neural-engine` (`src/lib/ai/fallback.ts`) with a 10s timeout guard.
- **Hybrid ML Matching (`src/lib/matching.ts`, `src/lib/universalMatching.ts`, `src/lib/ml/rankingAdapter.ts`)**: Combines a 6-factor weighted baseline (Content Fit 25%, Style & Format 20%, Skills & Tools 15%, Portfolio Evidence 20%, Trust 10%, Commercial Licensing 10%) with 384-d $L_2$-normalized dense semantic embeddings (`gencraft-dense-v1.2`), calibrated outcome probabilities (`outcomePrediction.ts`), telemetry conversion signals (`eventTracking.ts`), and MMR diversity reranking (`personalization.ts`).
- **Licensing Gate & Autonomous Auto-Shortlist Agent (`src/lib/licensing.ts`, `src/lib/autoShortlist.ts`)**: Enforces legal compatibility as a hard gate (disqualifying mismatches from top eligibility and blocking `AGREEMENT_CONFIRMED`). The Auto-Shortlist Agent filters unavailable or medium-mismatched creators, ranks eligible talent, attaches licensing checks and exclusion rationales, logs audit events, and submits `PROPOSED` shortlists for human brand decision (`ACCEPTED` / `EDITED` / `REJECTED`).
- **19-Stage Lifecycle & Delivery Verification (`src/lib/stateMachine.ts`, `src/lib/deliveryCheck.ts`, `src/lib/actionResolver.ts`)**: Enforces role-guarded FSM transitions with atomic concurrency checks, binary magic-byte/ISO-BMFF header verification on deliverables, and a server-authoritative workplace action queue.

## 11. Exact Commands to Start & Local URL
```powershell
# Development server (already running on port 3000)
npm run dev

# Or production build & start
npm run build
npm run start
```
- **Local Application URL**: `http://localhost:3000`
- **Demo Credentials** (in-memory pre-seeded in `src/lib/userStore.ts`):
  - Brand: `campaigns@kaveristudios.in` / `GenCraft@2026`
  - Creator: `karthik@karthiksubramanian.ai` / `GenCraft@2026`
