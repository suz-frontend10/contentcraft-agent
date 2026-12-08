# GenCraft (CreatorMatch-AI) — Codebase Audit (`PROJECT_AUDIT.md`)

**Repository**: `https://github.com/saipraveen-k/CreatorMatch-AI`  
**Audit Date**: 2026-12-02  
**Status**: Phase 1 Audit Completed (Shell execution currently blocked on host due to missing `powershell` in `%PATH%`)

---

## 1. Project Architecture

GenCraft is a Next.js 14 App Router full-stack marketplace connecting brands/agencies with Generative AI creators.

### 1.1 Frontend Architecture (`src/app/`, `src/components/`)
- **Entry & Shell**: `src/app/layout.tsx` (theme bootstrap via `localStorage` `gencraft_theme` / `createai_theme`, `CameraCursor` overlay) and `src/app/page.tsx` (client-rendered multi-view workspace managing Discovery, Brief Builder, Briefs Feed, Creator Profile, Engagement Workspace, and Modals).
- **Dedicated Pages** (per `docs/ARCHITECTURE.md` & `docs/DEVELOPMENT.md`):
  - `/` — Landing page, auth gate, creator discovery, brief builder, matching explainability, and engagement workspace.
  - `/creator/profile` — Creator profile & portfolio management studio.
  - `/creators/[id]` — Public creator profile showcase with server-side privacy filtering.
- **Client Auth Integration**: `src/lib/auth.ts` coordinates optional Firebase Auth (`src/lib/firebase/client.ts`) with authoritative Next.js API endpoints (`/api/auth/register`, `/api/auth/login`, `/api/auth/me`, `/api/auth/logout`).

### 1.2 Backend & API Architecture (`src/app/api/`)
All API endpoints live under Next.js App Router route handlers and return standardized JSON envelopes (`{ success, ... }`):
- **Authentication**: `/api/auth/register`, `/api/auth/login`, `/api/auth/me`, `/api/auth/logout` backed by `src/lib/userStore.ts` (HMAC-SHA256 salted password hashes, in-memory `activeSessions` map + MongoDB `UserModel`).
- **Auth & RBAC Guard (`src/lib/serverAuth.ts`)**: Resolves `gencraft_session` cookie, `Authorization: Bearer <token>`, or non-production `x-user-id` header (`verifyServerAuth`, `verifyCreatorOwnership`).
- **Creators & Portfolios**: `GET/POST /api/creators`, `GET /api/creators/[id]`, `GET/PUT /api/creators/profile`, `/api/creators/portfolio/*`.
- **Media Upload**: `POST /api/upload` (`src/app/api/upload/route.ts`) — validates binary magic bytes (JPEG, PNG, GIF, WebP, MP4/MOV `ftyp`/`moov`) and enforces size limits (15 MB images, 50 MB videos, 25 MB audio, 5 MB SVG), writing to `public/uploads/` or registering external HTTP/HTTPS URLs.
- **Campaign Briefs & AI**: `GET/POST /api/briefs`, `POST /api/ai/generate-brief`.
- **Matching & ML**: `GET/POST /api/matching`, `POST /api/ml/predict-outcome`, `POST /api/ml/events`, `GET /api/ml/evaluation`.
- **Autonomous Auto-Shortlist Agent**: `GET/POST /api/agent/shortlist`, `POST /api/agent/shortlist/[id]/action`.
- **Engagements & Lifecycle**: `GET/POST /api/engagements`, `POST /api/engagements/[id]/transition`, `POST /api/engagements/[id]/versions`, `POST /api/engagements/[id]/feedback`, `POST /api/engagements/[id]/delivery-check`.
- **Workplace & Health**: `GET /api/workplace/actions` (`src/lib/actionResolver.ts`), `GET /api/health`, `GET /api/ready`.

### 1.3 Persistence Layer (`src/lib/mongodb.ts`, `src/lib/models/`, `src/lib/*Store.ts`)
- **Primary Store**: MongoDB (`mongodb` ^6.9.0, `mongoose` ^8.7.2) with global connection cache (`global.mongooseCache`, `serverSelectionTimeoutMS: 5000`).
- **Models (`src/lib/models/`)**: `User`, `Creator` (with `PortfolioItem` subdocuments), `Brief`, `MatchResult`, `Engagement`, `DeliverableVersion`, `VersionFeedback`, `DeliveryCheck`, `AuditLog`, `ShortlistProposal`, `MarketplaceEvent`.
- **In-Memory Fallback**: `userStore.ts`, `engagementStore.ts`, `briefs/route.ts`, `creators/route.ts`, and `eventTracking.ts` maintain in-memory maps/arrays seeded from `src/data/mockData.ts` when MongoDB is unreachable. Data in fallback mode is non-durable across server restarts.
- **Optional Firebase Mirror**: `src/lib/firebase/client.ts` initializes Firebase Client SDK (`auth`, `firestore`, `storage`), gated by `isFirebaseConfigured()` checking `NEXT_PUBLIC_FIREBASE_API_KEY`.

### 1.4 Core Domain & AI Engines
1. **Multi-Provider AI Layer (`src/lib/ai/provider.ts`)**:
   - Priority chain: Groq (`llama-3.3-70b-versatile`) -> Google Gemini (`gemini-1.5-flash`) -> Deterministic Local Engine (`gencraft-neural-engine` in `src/lib/ai/fallback.ts`).
   - 10s request timeout (`withTimeout`) and safe fallback on failure or missing API keys.
2. **Creator Recommendation & Hybrid ML Engine (`src/lib/matching.ts`, `src/lib/universalMatching.ts`, `src/lib/ml/rankingAdapter.ts`)**:
   - **6-Factor Baseline (`matching.ts`)**: Content Fit (25%), Style & Format (20%), Skills & Tools (15%), Portfolio Evidence (20%), Trust Signals (10%), Commercial Licensing Compatibility (10%).
   - **Canonical Hybrid ML (`rankingAdapter.ts`, `gencraft-canonical-hybrid-v2.2`)**: Blends 55% baseline + 25% 384-d dense cosine similarity (`gencraft-dense-v1.2`) + 15% calibrated outcome prediction + 5% telemetry conversion signal (reweighted to 65% / 30% / 5% on cold start). Applies MMR diversity reranking and hard legal/budget caps (`isEligible: false`, score capped at <= 25 / <= 30).
3. **Decoupled Licensing Gate (`src/lib/licensing.ts`)**: Evaluates scope (`Editorial Only`, `Commercial Licensed`, `Full Buyout`), territory, duration, channels, exclusivity, and derivative rights (`COMPATIBLE`, `MISMATCH`, `UNKNOWN`). Blocks `AGREEMENT_CONFIRMED` when status is `MISMATCH`.
4. **Autonomous Auto-Shortlist Agent (`src/lib/autoShortlist.ts`)**: Filters unavailable or medium-mismatched creators, runs `rankCreatorsForBrief`, evaluates licensing per candidate, outputs top-N shortlist + excluded candidate reasons + audit log, and persists `PROPOSED` shortlists requiring human brand `ACCEPTED` / `EDITED` / `REJECTED` decision.
5. **19-Stage Engagement State Machine (`src/lib/stateMachine.ts`)**: Enforces valid transitions from `DISCOVERY` through `COMPLETED` (plus `CREATOR_DECLINED`, `ON_HOLD`, `CANCELLED`), role authority (`brand`, `creator`, `system`), revision-round caps (`revisionsUsed < maxRevisions`), licensing lock check, and optimistic concurrency via `atomicTransitionEngagement` (`409` on conflict).
6. **Binary Media Delivery Checker (`src/lib/deliveryCheck.ts`)**: Parses raw PNG (`IHDR`), JPEG (`SOF0`/`SOF2`), WebP (`VP8X`), and ISO-BMFF MP4 (`ftyp`/`moov`/`mvhd`/`tkhd`) headers to verify decodability, dimensions, aspect ratio, duration, and size against brief specs; outputs `PASS`, `FAIL`, `WARNING`, or `UNVERIFIABLE` with SHA-256 checksums.
7. **Workplace Action Resolver (`src/lib/actionResolver.ts`)**: Computes role-scoped, participant-isolated pending actions from persisted engagement states and excludes terminal/hold states.

---

## 2. Technology Stack

| Layer | Technology / Version (from `package.json`) |
| :--- | :--- |
| **Runtime & Language** | Node.js (18.17+ / 20 LTS required), TypeScript `^5.6.3` (strict mode), `tsx ^4.19.1` |
| **Framework & UI** | Next.js `14.2.15` (App Router), React `^18.3.1`, Tailwind CSS `^3.4.14`, Framer Motion `^11.11.9`, Lucide React `^0.453.0` |
| **Database & ODM** | MongoDB driver `^6.9.0`, Mongoose `^8.7.2` |
| **Cloud / Auth SDK** | Firebase client SDK `^13.0.0` (optional), Groq REST API, Google Gemini REST API |
| **Test Runner** | Custom TypeScript harness (`npx tsx tests/run-all.ts`) covering 15 test suites in `tests/run-all.ts` |

---

## 3. Existing Features & Test Coverage

- **Implemented Features**: Email/password registration & login, brand/creator RBAC, AI brief generation with offline fallback, natural-language & structured brief matching, 384-d dense embeddings + outcome prediction + MMR reranking, offline ML evaluation benchmark, autonomous auto-shortlist proposals with brand approval, 19-stage engagement FSM with audit logs, versioned deliverable uploads with magic-byte validation and ISO-BMFF/image inspection, timestamped version feedback, and server-authoritative workplace action queue.
- **Test Coverage (`tests/run-all.ts`)**: Imports and executes **15** test modules:
  1. `tests/unit/search.test.ts`
  2. `tests/unit/auth.test.ts`
  3. `tests/unit/roleGuard.test.ts`
  4. `tests/unit/matching.test.ts`
  5. `tests/unit/licensing.test.ts`
  6. `tests/unit/stateMachine.test.ts`
  7. `tests/unit/deliveryCheck.test.ts`
  8. `tests/unit/commissionWorkflow.test.ts`
  9. `tests/integration/acceptance.test.ts`
  10. `tests/unit/universalBriefMatching.test.ts`
  11. `tests/unit/backendReliability.test.ts`
  12. `tests/unit/creatorProfilePortfolio.test.ts`
  13. `tests/unit/mlIntelligence.test.ts`
  14. `tests/unit/workplaceActions.test.ts`
  15. `tests/unit/firebaseBriefAssignment.test.ts`

---

## 4. Required Environment Variables & External Dependencies

### Environment Variables (from `.env.example` and source inspection)
| Variable | Required? | Purpose |
| :--- | :--- | :--- |
| `MONGODB_URI` | Recommended (fallback exists) | MongoDB connection string; defaults in code to `mongodb://127.0.0.1:27017/gencraft-marketplace` |
| `NEXT_PUBLIC_APP_URL` | Yes | Base URL (`http://localhost:3000` locally) |
| `GROQ_API_KEY` | Optional | Groq Llama-3.3 70B inference (`src/lib/ai/provider.ts`) |
| `GOOGLE_GEMINI_API_KEY` | Optional | Gemini 1.5 Flash failover inference (`src/lib/ai/provider.ts`) |
| `NEXT_PUBLIC_FIREBASE_API_KEY` | Optional | Enables Firebase client Auth/Firestore/Storage when non-empty and not `'demo-api-key'` |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | Optional | Firebase auth domain |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | Optional | Firebase project ID |
| `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` | Optional | Firebase storage bucket |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | Optional | Firebase sender ID |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | Optional | Firebase app ID |

### External Service Dependencies
- **MongoDB 6.9+ / Atlas** (optional at boot due to in-memory fallback, **required** for `PUT /api/creators/profile` and durable persistence across restarts).
- **Groq API & Google Gemini API** (optional; `gencraft-neural-engine` local fallback handles brief generation offline).
- **Firebase** (optional; native `/api/auth/*` + MongoDB/memory store handles auth when Firebase key is unset).
- **External Avatar/Image CDNs**: Seed/mock data references `api.dicebear.com` and `images.unsplash.com`.

---

## 5. Potential Errors, Gaps & Configuration Findings

1. **Destructive Seed Script (`src/scripts/seed.ts`)**: `seedDatabase()` runs `deleteMany({})` across 8 collections (`Creator`, `Brief`, `MatchResult`, `Engagement`, `DeliverableVersion`, `VersionFeedback`, `DeliveryCheck`, `AuditLog`) before inserting seed data. Never run against a non-empty database without explicit approval.
2. **Env Loading Mismatch in CLI Scripts**:
   - `tests/run-all.ts` loads `.env` via `process.loadEnvFile('.env')`, not `.env.local`.
   - `src/scripts/seed.ts` does not load `.env` or `.env.local` itself (relies on process environment or default `mongodb://127.0.0.1:27017/gencraft-marketplace`).
3. **`PUT /api/creators/profile` Requires Live MongoDB**: Unlike briefs/engagements, `src/app/api/creators/profile/route.ts` returns `503 DATABASE_UNAVAILABLE` when `connectToDatabase()` returns `null`.
4. **In-Memory Session Map Ephemerality (`src/lib/userStore.ts`)**: `activeSessions` (`Map<string, string>`) is stored solely in Node.js module memory. Next.js dev mode HMR or server restarts invalidate existing `gencraft_session` cookies, and `memoryUsers` only pre-seeds two accounts (`campaigns@kaveristudios.in` and `karthik@karthiksubramanian.ai`) unless MongoDB is connected.
5. **Unauthenticated Fallbacks on Certain API Routes**:
   - `POST /api/engagements/[id]/transition`, `POST /api/engagements`, and `POST /api/briefs` fall back to request body `actorRole`/`actorId`/`brandId` or default `'user-brand-kaveri'` when `verifyServerAuth` finds no session (likely for test convenience), and `POST /api/agent/shortlist` has no auth check.
6. **Legacy Config / Doc Drift**:
   - `README.md` and `docs/TESTING.md` cite 13 or 14 test suites (114 tests), whereas `tests/run-all.ts` executes 15 suites.
   - `package.json` contains `pnpm` metadata while scripts/docs use `npm`.
7. **Host Blocker Observed During Audit**: `run_command` currently fails on the host because `powershell` is not resolvable in `%PATH%`, preventing dependency installation, build checks, and server startup until fixed.

---

## 6. Final Stabilization Sprint — Before vs. After Readiness Comparison (2026-12-08)

| Area | Before Final Sprint | After Final Sprint | Verified Evidence |
| :--- | :--- | :--- | :--- |
| **Session Persistence** | In-memory `globalThis.gencraftActiveSessions` map; wiped on restart | MongoDB `SessionModel` (`src/lib/models/Session.ts`) storing SHA-256 `tokenHash` with TTL `expiresAt` & `revokedAt` | Security regression test passes across simulated memory wipe + restart (`npm test`) |
| **Password Storage** | Single-pass HMAC-SHA256 | Built-in `crypto.scryptSync` (`N=16384, r=8, p=1`, `scrypt$` prefix) + constant-time `timingSafeEqual` + automatic login rehash for legacy accounts | `tests/unit/campaignAgent.test.ts` legacy upgrade test passes |
| **API Auth & Anti-Impersonation** | `/api/outreach/email`, `/api/briefs/[id]/apply`, and `/api/agent/shortlist` lacked strict caller/role/ownership verification | Strict `401` unauthenticated / `403` role & ownership checks; `apply` derives identity strictly from session and guards `visibility === 'private'` | Regression tests verify `401`/`403` across all endpoints |
| **Role Integrity** | In-session browser role toggle could drift UI from server session cookie | Removed client-side role switching; `/api/auth/me` syncs authoritative identity & `/api/auth/logout` clears `gencraft_session` cookie | Verified via HTTP `register -> me -> logout -> 401` and `tsc`/`lint` |
| **Email Execution Policy** | Hardcoded `dryRunEmail: true` in agent routes | Explicit `isLiveAgentEmailEnabled()` policy (`NODE_ENV === 'production' && ENABLE_LIVE_AGENT_EMAIL === 'true' && RESEND_API_KEY`); distinguishes `DRY_RUN_COMPLETED`, `EMAIL_SUBMITTED`, `DELIVERY_FAILED` | `.env.example`, `tools.ts`, `security.ts`, `npm test` |
| **Live LLM vs. Deterministic Eval** | `eval:agent` passed via deterministic planner with unclosed Mongoose pool | Split into `npm run eval:agent` (`--mode=deterministic`) and `npm run eval:agent:live` (`--mode=live`, `requireLiveLlm: true` blocks/fails if keys absent); clean `mongoose.disconnect()` in `finally` | `eval:agent` exits `0` (`4/4` passed); `eval:agent:live` exits `1` (`[BLOCKED]` without keys) |
| **Firebase Env Test** | Suite #15.1 failed (`140/141`) when optional `NEXT_PUBLIC_FIREBASE_API_KEY` was unset | Separated optional Firebase SDK check as `SKIPPED` when unconfigured while keeping strict assertion when configured | `npm test`: `147/147 PASSED, 1 SKIPPED (0 FAILED)` |
| **Production Build & Repo Hygiene** | Unverified `next build`; obsolete zip & legacy Veo/Kling/Sora assistant copy | `npm run build` exits `0` (`27/27` static pages); removed obsolete `.zip` & `SETUP_REPORT.md`; updated `/api/ai/assistant` & `SystemAssistantModal` copy | `npm run build` exit `0`; `tsc --noEmit` & `npm run lint` exit `0` |

### Remaining Limitations & Unblocked Prerequisites for Live Production
1. **Live Cloud LLM Keys**: `GROQ_API_KEY` and `GOOGLE_GEMINI_API_KEY` are currently unset in `.env.local`; live LLM tool calling is implemented (`orchestrator.ts`) and fail-closed tested (`eval:agent:live`), but end-to-end cloud LLM execution requires valid provider keys.
2. **External Media Storage**: `/api/upload` writes locally to `public/uploads/`; serverless production hosts require object storage (S3/R2/Firebase Storage).
3. **Firebase OAuth**: Optional `NEXT_PUBLIC_FIREBASE_API_KEY` is unset locally; native MongoDB email/password auth runs independently.
4. **External Reply Sync**: On-platform replies (`BriefsFeed` / `/api/briefs/[id]/apply`) trigger automatic agent replanning; external Gmail/Instagram DM webhooks are not integrated.
5. **Monolithic Root Component**: `src/app/page.tsx` remains a large multi-view client component (documented technical debt).
