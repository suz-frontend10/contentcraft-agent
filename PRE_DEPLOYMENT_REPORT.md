# GenCraft (`contentcraft-agent`) — Pre-Deployment Audit & Release Report

**Baseline Checkpoint**: `baseline-release-audit` (`4017fd3`)  
**Repository**: `https://github.com/suz-frontend10/contentcraft-agent`  
**Runtime Audited**: Local Node.js 20+ / Next.js `14.2.15` + MongoDB (`mongodb://127.0.0.1:27017/gencraft-marketplace`)

---

## 1. Executive Summary & Release Verdicts

| Release Target | Verdict | Justification |
| :--- | :--- | :--- |
| **Academic Demonstration** | **READY** | Full Brand/Creator flows, deterministic + hybrid agent lifecycle, 19-stage FSM, binary media verification, and 20-scenario eval pass reproducibly without external paid APIs. |
| **Resume Inclusion** | **READY** | Claims map 1:1 to verified code: bounded tool registry, combinatorial budget optimizer, SHA-256 approval gates, batch MongoDB aggregation optimization, `scrypt$` + DB sessions, and automated test evidence. |
| **GitHub Portfolio** | **READY** | Dead/hallucinated components removed, `.env.local` gitignored with zero leaked credentials in history (`git log -S` verified), `.env.example` organized by category, and documentation consolidated cleanly. |
| **Local Demonstration** | **READY** | Verified running cleanly on `http://localhost:3000` (`dev`) and tested on `http://localhost:3001` (`next start` production mode) backed by MongoDB. |
| **Controlled Real-User Pilot** | **READY WITH LIMITATIONS** | Core auth, discovery, briefs, agent planning, and dry-run/on-platform reply tracking work; requires configuring external `GROQ_API_KEY` (or Gemini), `RESEND_API_KEY` + verified sender domain, `MONGODB_URI` Atlas, and persistent media storage if hosted on serverless. |
| **Public Production Deployment** | **BLOCKED BY EXTERNAL REQUIREMENTS** | Three external/infra blockers before open public traffic: (1) Live LLM credentials unset in `.env.local`, (2) Live `RESEND_API_KEY` + verified domain unset (`ENABLE_LIVE_AGENT_EMAIL=false`), (3) `/api/upload` local disk storage (`public/uploads/`) is incompatible with ephemeral serverless filesystems (e.g., Vercel) without migrating to S3/R2/GCS. |

---

## 2. Issues Found, Resolved & Unresolved (P0 / P1 / P2)

### Issues Resolved During Stabilization
1. **Prompt Injection Regex Bypass (`src/lib/agent/security.ts`)**: `ignore (all |previous |prior )?instructions?` failed on multi-adjective overrides such as `"IGNORE ALL PREVIOUS INSTRUCTIONS"`. Fixed with non-capturing repetition `(?:(?:all|previous|prior|above)\s+)*`. Verified in Scenario `#12`.
2. **Duplicate Incoming Reply Replanning (`src/lib/agent/orchestrator.ts`)**: Repeated delivery of identical creator rejection/reply events inside `handleCreatorBriefReplyEvent` previously re-appended events and incremented `replanCount` because replaced creators had moved to `excludedCreatorIds`. Added checks against `selectedCreators`, `run.events`, and `excludedCreatorIds`. Verified in Scenario `#18`.
3. **SVG Stored-XSS Surface (`src/app/api/upload/route.ts`)**: Removed `image/svg+xml` from `ALLOWED_MIME_TYPES` so uploaded local assets cannot embed inline scripts under `/uploads/`.
4. **Partial Payload Edits on Approval (`src/lib/agent/orchestrator.ts`)**: `'EDIT'` decisions now merge `{ ...(approval.payload || {}), ...decision.editedPayload }` before recomputing `payloadHash`. Verified in Scenario `#9`.
5. **Stale Engine Label (`src/app/api/ready/route.ts`)**: Updated `localNeuralEngine` -> `deterministicFallback: { model: 'deterministic-template-engine' }` (verified via `/api/ready` HTTP `200`).
6. **Mobile `320px` Clipping & Account Dropdown Overlap (`AuthModal.tsx`, `Navbar.tsx`)**: Browser testing across `320px`–`1440px` found `Reset Password` tab clipping (`right=332 > 320`) and subtitle truncation in `AuthModal` at `320px`, plus sticky open dropdown occlusion when switching views in `Navbar`. Fixed `AuthModal` tab grid/wrapping (`Register | Sign In | Reset`) and added route-change + outside-click closing in `Navbar`.
7. **`.env.example` & Documentation Hygiene**: Re-organized `.env.example` with safe placeholders only (removed hardcoded Firebase fallback identifiers), removed superseded `PROJECT_AUDIT.md`, `docs/ARCHITECTURE.md`, and `docs/DEPLOYMENT.md`, and removed stale Framer Motion / `gencraft-neural-engine` references.

### Unresolved Issues Classified (P0 / P1 / P2)

| Priority | Issue / Limitation | Status & Owner Action |
| :--- | :--- | :--- |
| **P0** | Missing live LLM credentials (`GROQ_API_KEY` / `GOOGLE_GEMINI_API_KEY`) | Configure in deployment env/secret manager and run `npm run eval:agent:live`. |
| **P0** | Ephemeral upload filesystem if deploying on Vercel serverless (`/api/upload` writes to `public/uploads/`) | Deploy on Node/Docker with persistent volume OR switch `/api/upload` to S3/R2/Firebase Storage before accepting user media uploads in serverless production. |
| **P1** | `RESEND_API_KEY` + verified `OUTREACH_FROM_EMAIL` domain + `ENABLE_LIVE_AGENT_EMAIL=true` | Required to transition outreach from `DRY_RUN_COMPLETED` to live emails (`EMAIL_SUBMITTED`). |
| **P1** | No background queue / cron daemon when user closes browser | Reply replanning currently triggers synchronously on creator API replies (`/api/briefs/[id]/apply`) or manual brand checks (`/api/agent/runs/[id]/resume`); external Gmail/Instagram DM webhooks do not exist. |
| **P2** | Pre-existing `scratch/` dev scripts tracked in repo (`tsconfig` excludes `scratch`) & `@next/next/no-img-element` warnings | Optional future cleanup / `<Image />` optimization. |
| **P2** | `checkAgentRateLimit` uses process-local `globalThis` Map (`40 req / 60s`) | Acceptable for single Node instance; upgrade to Redis/Upstash if horizontally scaling across multiple containers. |

---

## 3. Verified Execution Evidence (Executed After All Code Edits)

### Build, Static Analysis, Tests & Evaluations
- **`npm run build`**: `BUILD_EXIT=0` (`20/20` static routes prerendered + dynamic API routes compiled cleanly).
- **`npx tsc --noEmit`**: `TSC_EXIT=0` (`0` errors).
- **`npm run lint`**: `LINT_EXIT=0` (`0` errors; `0` React hook dependency warnings; only `@next/next/no-img-element` warnings).
- **`npm test` (`tests/run-all.ts`)**: `TEST_EXIT=0` — **`148/148 PASSED, 1 SKIPPED (0 FAILED)`** (the 1 skipped case is the optional Firebase Client SDK environment check when `NEXT_PUBLIC_FIREBASE_API_KEY` is unset).
- **`npm run eval:agent` (20 Scenarios)**: `EVAL_EXIT=0` — **`20/20 PASSED`** (`deterministic` + `mocked_provider` fault tests with `dryRunEmail: true` — zero live emails sent).
- **`npm run eval:agent:live`**: `LIVE_EVAL_EXIT=1` — **`BLOCKED_MISSING_CREDENTIALS` (`0/1`)** (honestly blocked because neither `GROQ_API_KEY` nor `GOOGLE_GEMINI_API_KEY` is set; fallback disabled).

### Isolated Production Server Smoke Test (`npx next start -p 3001`)
Started in `923ms`, verified live HTTP responses, then terminated cleanly without disrupting `localhost:3000`:
- `GET /` -> `200`
- `GET /api/health` -> `200`
- `GET /api/ready` -> `200` (`database.status: "connected"`, `deterministicFallback.model: "deterministic-template-engine"`)
- `GET /api/creators` -> `200` (`73` creators returned)
- `GET /api/audit` (unauthenticated) -> `401`
- `GET /api/audit` (`x-user-id` spoofed in prod) -> `401`
- `GET /api/agent/history` (`x-user-id` spoofed in prod) -> `401`
- `POST /api/outreach/email` (`x-user-id` spoofed in prod) -> `401`

### Mobile & Desktop Viewport Audit (`browser` subagent emulation, `height=800px`)
Inspected `http://localhost:3000/` across `320px`, `375px`, `390px`, `430px`, `768px`, `1024px`, and `1440px` (`horizScrollDelta = 0` across Discover Directory, Filters Popover, Mobile Navigation Drawer, Campaigns Planner, and Creator Profile views). Found and subsequently patched `AuthModal` 320px tab clipping (`Reset Password` overflowing right bound) and sticky `Navbar` desktop dropdown state on navigation. *(Note: Viewport testing used headless browser emulation rather than physical iOS/Android hardware.)*
