# GenCraft — Agentic AI Instagram Creator Collaboration Platform

[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-blue.svg)](tsconfig.json)
[![Next.js](https://img.shields.io/badge/Next.js-14.2-black.svg)](package.json)
[![MongoDB](https://img.shields.io/badge/MongoDB-6.9-green.svg)](src/lib/mongodb.ts)
[![Zod](https://img.shields.io/badge/Validation-Zod-3E67B1.svg)](package.json)

**GenCraft** is an **Agentic AI Platform for Intelligent Instagram Creator Discovery, Constraint-Aware Campaign Planning, Personalized Outreach, and Adaptive Collaboration Management**.

It upgrades GenCraft's existing Instagram Brand & Creator marketplace with a goal-driven, tool-calling **Campaign Agent** orchestrator backed by persistent state, human-in-the-loop approvals, deterministic constrained optimization, and event-driven adaptive replanning.

---

## 1. Business Problem & Product Overview

### Business Problem
Regional brands, skincare/D2C teams, and marketing agencies running Instagram campaigns across India frequently face fragmented manual workflows:
- Searching creators across disparate spreadsheets and Instagram profiles by language, city/state, niche, and follower band.
- Manually checking whether creator rates fit a fixed total budget while preserving usage rights and timelines.
- Writing repetitive briefs and follow-up emails when creators miss Instagram DMs.
- Rebuilding shortlists from scratch whenever a creator declines or counters with a higher rate.

### Product Overview
GenCraft provides both:
1. **Manual Marketplace Workflows**: Creator Discovery (Sector, State/Locality, Language filters), Creator Profiles & Works, Brief Builder (Paid & Barter), Sent Briefs & Replies tracking, direct collaboration emails (`POST /api/outreach/email`), and Creator Profile Studio.
2. **Campaign Agent Workspace (`Campaign Agent` tab)**: Brands state a business objective in natural language (e.g., *"Launch oily-skin sunscreen, 5 Telugu skincare creators in AP/Telangana, 20K–80K followers, ₹30,000 budget, 1 Reel + 30-day usage rights in 15 days"*). The orchestrator plans steps, invokes typed tools, checks constraints, stages server-enforced approvals, dispatches approved private briefs/emails, monitors replies, and adaptively replans around rejections or rate increases.

---

## 2. Generative AI vs. Deterministic Automation vs. Predictive Analytics vs. Genuine Agentic AI

| Paradigm | Role Inside GenCraft | Actual Implementation |
| :--- | :--- | :--- |
| **Generative AI** | Extracts initial structure from text & drafts personalized outreach openings | `src/lib/ai/provider.ts`, `src/lib/agent/requirements.ts`, `draft_personalized_outreach` (Groq Llama 3.3 70B / Gemini 1.5 Flash) |
| **Deterministic Automation** | Enforces budgets, hard constraints, compatibility gates, payload hashes, and FSM transitions | `src/lib/agent/optimizer.ts` (combinatorial knapsack + compatibility), `src/lib/licensing.ts`, `src/lib/agent/security.ts` |
| **Predictive Analytics** | Produces calibrated historical acceptance/delivery heuristics when telemetry exists | `src/lib/ml/outcomePrediction.ts` (`/api/ml/predict-outcome`, cold-start gated with `INSUFFICIENT_HISTORICAL_DATA`) |
| **Genuine Agentic AI** | Goal-driven orchestrator that selects registered tools dynamically, inspects observations, requests clarification, waits for human approval, persists state, and replans on new campaign events | `src/lib/agent/orchestrator.ts`, `src/lib/agent/tools.ts`, `src/lib/models/AgentRun.ts`, `/api/agent/*` |

---

## 3. Architecture & Diagrams

### System Architecture

```mermaid
flowchart TB
    Brand["Brand User UI (Campaign Agent & Marketplace)"] --> API["Next.js 14 App Router API Layer (/api/agent/*, /api/briefs/*)"]
    Creator["Creator UI (Campaign Briefs Feed & Profile Studio)"] --> API

    API --> Auth["Auth & Rate Guard (serverAuth.ts, authHelper.ts)"]
    Auth --> Orch["Agent Orchestrator (orchestrator.ts)"]

    Orch --> LLM["LLM Tool-Calling Loop (Groq / Gemini + Policy Fallback)"]
    Orch --> Tools["Typed Zod Tool Registry (tools.ts)"]

    Tools --> Search["4-Layer Creator Search (search.ts)"]
    Tools --> Match["Multi-Factor Matching & Licensing (matching.ts, licensing.ts)"]
    Tools --> Opt["Constrained Budget Optimizer (optimizer.ts)"]
    Tools --> BriefSvc["Brief Formatter & Store (formatBriefEmail.ts, BriefModel)"]
    Tools --> Outreach["Email Outreach (Resend / Dry-Run / mailto fallback)"]

    Orch --> Memory["MongoDB Persistence (AgentRunModel, BrandPreferenceModel, AuditLogModel)"]
    BriefApply["Creator Reply Event (/api/briefs/[id]/apply)"] --> Orch
```

### Agent Execution Lifecycle

```mermaid
stateDiagram-v2
    [*] --> DRAFT
    DRAFT --> CLARIFICATION_REQUIRED: Missing mandatory budget or barter item
    DRAFT --> PLANNING: Requirements valid
    CLARIFICATION_REQUIRED --> PLANNING: Brand answers clarifications
    PLANNING --> SEARCHING
    SEARCHING --> EVALUATING
    EVALUATING --> OPTIMIZING
    OPTIMIZING --> BLOCKED: Zero creators satisfy hard constraints
    OPTIMIZING --> AWAITING_APPROVAL: Shortlist, briefs & emails staged
    BLOCKED --> REPLANNING: Brand approves RELAX_CONSTRAINT
    AWAITING_APPROVAL --> EXECUTING: Brand approves actions (hash verified)
    AWAITING_APPROVAL --> CANCELLED: Brand cancels run
    EXECUTING --> MONITORING: Approved private briefs & emails dispatched
    EXECUTING --> COMPLETED: All target slots ACCEPTED
    MONITORING --> REPLANNING: Creator rejects or quotes over budget
    REPLANNING --> OPTIMIZING: Preserve ACCEPTED, exclude rejected, find replacement
    REPLANNING --> AWAITING_APPROVAL: Revised proposal awaits brand decision
```

### Campaign Approval Sequence

```mermaid
sequenceDiagram
    autonumber
    actor Brand as Brand Owner
    participant UI as Campaign Agent UI
    participant API as /api/agent/runs/[id]/approve
    participant Orch as orchestrator.ts
    participant DB as MongoDB (AgentRunModel & BriefModel)

    Orch->>DB: Stage ApprovalProposal (PENDING, SHA-256 payloadHash)
    UI->>Brand: Render proposed shortlist, brief content & email drafts
    Brand->>API: Submit APPROVE / EDIT / REJECT (+ expectedPayloadHash)
    API->>Orch: Verify brandId ownership & run status != CANCELLED
    alt Payload changed or stale hash
        Orch-->>API: Mark EXPIRED and block execution
    else Valid approval
        Orch->>DB: Write private BriefModel & CONTACTED Engagement
        Orch->>DB: Execute dry-run/Resend email (with idempotencyKey)
        Orch-->>UI: Transition run to MONITORING with audit trail
    end
```

### Adaptive Replanning Workflow

```mermaid
flowchart LR
    Event["Creator Reply Event (ACCEPTED / REJECTED / NEGOTIATION_REQUESTED)"] --> Sync["Sync Applicant Status into AgentRun"]
    Sync --> Preserve["Lock ACCEPTED Creators & Committed Budget"]
    Preserve --> Filter["Exclude Rejected or Budget-Exceeding Creators"]
    Filter --> Recalc["Recalculate Remaining Budget & Unfulfilled Slots"]
    Recalc --> Search["Re-run Search, Match & Combinatorial Budget Optimizer"]
    Search --> Gate["Stage Replacement Brief & Outreach Approvals (AWAITING_APPROVAL)"]
```

---

## 4. Tool Registry (`src/lib/agent/tools.ts`)

Every tool is allowlisted, typed with `zod`, logged safely (sensitive emails/keys redacted via `sanitizeLogValue`), and tagged with `hasSideEffects` / `requiresApproval`:

| Tool Name | Side Effects | Approval Required | Purpose |
| :--- | :--- | :--- | :--- |
| `search_creators` | No | No | Filters & semantically searches creators by niche, location, language, followers, availability |
| `evaluate_creators` | No | No | Invokes `rankCreatorsForBrief` + `checkCreatorCompatibility` for weighted explainable scores |
| `check_compatibility` | No | No | Validates Paid/Barter preferences, licensing/usage rights, followers, deadlines, missing data |
| `optimize_budget` | No | No | Bounded combinatorial knapsack selecting max-fit creators within budget while locking confirmed slots |
| `generate_campaign_brief` | No | No | Formats Paid/Barter structured campaign briefs matching creator & email templates |
| `draft_personalized_outreach` | No | No | Drafts creator-specific pitches from sanitized portfolio evidence preserving approved terms |
| `publish_campaign_brief` | Yes | **Yes** | Stages proposals during planning; writes `BriefModel` + `Engagement` only with verified approval |
| `send_approved_outreach` | Yes | **Yes** | Idempotent Resend email / dev dry-run dispatch with `payloadHash` verification |
| `get_campaign_replies` | No | No | Reads real on-platform `Brief.applicants` & classifies replies |
| `replan_campaign` | No | No | Preserves confirmed creators, excludes rejected/over-budget ones, finds replacements |
| `get_brand_preferences` | No | No | Loads long-term brand preferences (`BrandPreferenceModel`) |
| `get_campaign_history` | No | No | Lists past `AgentRun` records isolated to the authenticated brand |
| `get_campaign_state` | No | No | Inspects persistent state for the active run |
| `update_campaign_state` | Yes | No | Updates safe run state & brand preference memory |
| `verify_deliverable` | No | No | Runs `runDeliveryCheck` spec verification (creative quality flagged for human review) |

---

## 5. Security & Reliability Policies

- **Server-Side Auth, Sessions & Role Guards**: MongoDB-backed hashed session cookies (`gencraft_session` in `SessionModel` with TTL expiry and revocation), `scrypt` password hashing (with automatic upgrade for legacy hashes), strict login-based Brand/Creator access isolation, and `requireBrandAgentAccess` (`401`/`403`) across `/api/agent/*`, `/api/outreach/email`, and `/api/briefs/[id]/apply` (anti-impersonation + private brief enforcement).
- **Rate Limiting & Bounded Execution**: Sliding-window rate limit (`checkAgentRateLimit`), `MAX_TOOL_STEPS = 10`, `9000ms` LLM call timeout, cancellation checks before/during execution.
- **Prompt Injection Defense**: `sanitizeUntrustedCreatorText` strips instruction-override patterns from creator bios, portfolios, and reply notes before LLM ingestion.
- **Tamper-Proof Approvals & Idempotency**: Every proposal binds an approval to `computeApprovalPayloadHash(payload)` and uses idempotency keys (`email:<runId>:<creatorId>:<hash>`). Editing a payload expires stale approvals automatically.
- **Explicit Email Delivery Policy (`ENABLE_LIVE_AGENT_EMAIL`)**: Dry-run remains the strict default (`ENABLE_LIVE_AGENT_EMAIL=false`); development/test runs never dispatch external emails (`DRY_RUN_COMPLETED`). Live Resend submission requires `NODE_ENV=production`, `ENABLE_LIVE_AGENT_EMAIL=true`, `RESEND_API_KEY`, and verified human approval.

---

## 6. Database Architecture & API Endpoints

### Persistence Models
- `AgentRunModel` (`src/lib/models/AgentRun.ts`): Stores `brandId`, `originalObjective`, `requirements`, `clarifications`, `status`, `toolExecutions`, `timeline`, `selectedCreators`, `excludedCreators`, `budgetAllocation`, `pendingApprovals`, `events`, `draftBriefs`, `draftOutreachMessages`, `metrics`, `replanCount`, `needsReplan`.
- `BrandPreferenceModel` (`src/lib/models/BrandPreference.ts`): Stores long-term brand preferences (`preferredLanguages`, `preferredLocations`, `preferredNiches`, `preferredCollabType`, `pastCampaignCount`).
- Extended `BriefModel` (`src/lib/models/Brief.ts`): Backward-compatible fields `agentRunId`, applicant `decisionStatus` + `quotedRateInr`, and `emailedOutreach` audit array.

### Campaign Agent API Routes
- `POST /api/agent/run` — Start a Campaign Agent run from a natural-language objective.
- `GET /api/agent/history` — Fetch brand-isolated past runs and saved brand preferences.
- `GET /api/agent/runs/[id]` — Fetch persistent state for a specific run.
- `POST /api/agent/runs/[id]/clarify` — Submit answers for missing mandatory fields (e.g., Paid budget).
- `POST /api/agent/runs/[id]/approve` — Submit `APPROVE`, `EDIT`, or `REJECT` decisions for staged actions.
- `POST /api/agent/runs/[id]/resume` — Re-evaluate replies and trigger `replan_campaign` when needed.
- `POST /api/agent/runs/[id]/cancel` — Cancel active execution and expire pending approvals.

---

## 7. Setup, Environment Variables & Commands

### Environment Variables (`.env.local`)
```env
MONGODB_URI=mongodb://127.0.0.1:27017/gencraft-marketplace
NEXT_PUBLIC_APP_URL=http://localhost:3000
GROQ_API_KEY=                   # Optional: Groq Llama 3.3 70B tool-calling
GOOGLE_GEMINI_API_KEY=          # Optional: Gemini 1.5 Flash fallback
ENABLE_LIVE_AGENT_EMAIL=false   # Safe dry-run default; set true in prod with RESEND_API_KEY
RESEND_API_KEY=                 # Optional: Live outreach email delivery via Resend
```

### Run Commands
```bash
npm install
npm run dev              # Start Next.js dev server on http://localhost:3000
npx tsc --noEmit         # TypeScript type-check
npm run lint             # ESLint check
npm test                 # Unit & integration suite (16 suites)
npm run eval:agent       # Deterministic Campaign Agent evaluation (4 scenarios)
npm run eval:agent:live  # Strict Live LLM tool-calling evaluation (requires GROQ_API_KEY or GOOGLE_GEMINI_API_KEY)
npm run build            # Production Next.js build
```

---

## 8. Hybrid LLM vs. Deterministic Execution & Measured Results

- **Hybrid Execution Architecture**: When `GROQ_API_KEY` or `GOOGLE_GEMINI_API_KEY` is configured, `executePlanningOrchestration` invokes native function/tool calling over 10 registered tool schemas (`MAX_TOOL_STEPS = 10`, `9000ms` timeout). Deterministic backstops (`search -> evaluate -> optimize -> brief -> outreach -> stage approval`) ensure reliability if an LLM call times out or keys are absent—and `npm run eval:agent:live` (`requireLiveLlm: true`) explicitly disables fallback so missing/failing keys report `[BLOCKED]`/`[FAIL]` rather than passing deterministically.
- **Deterministic Evaluation (`npm run eval:agent`, `SYNTHETIC_DEMO_CREATORS`, `dryRunEmail: true`)**: `4/4` scenarios pass:
  - **Paid 5-Creator Sunscreen Launch (₹30,000 cap)**: `5/5` creators selected (`₹26,600` allocated `<= ₹30,000`), `7` tool calls, status `AWAITING_APPROVAL`.
  - **Adaptive Replanning (1 Accepted + 1 Rejected + 1 ₹16,000 Over-Budget Quote)**: Preserved accepted creator (`₹5,500` committed), excluded rejected/over-budget creators, selected compatible replacement (`₹22,200 <= ₹30,000`, `replanCount: 1`).
  - **Missing Paid Budget Clarification**: Enforced `CLARIFICATION_REQUIRED` without inventing a budget; unlocked to `AWAITING_APPROVAL` (`2` creators) once budget `₹15,000` supplied.
  - **Barter Collaboration (3 Creators)**: Selected `3/3` compatible creators with `₹0` cash spend.

---

## 9. Deployment Checklist, Known Limitations & Attribution

### Deployment Checklist
1. **MongoDB Atlas**: Provision cluster, set `MONGODB_URI`, verify `Session` TTL index (`expiresAt`) and `AgentRun` indexes.
2. **Authentication & Cookies**: Sessions persist in MongoDB (`SessionModel`) with SHA-256 token hashes and `Secure` HttpOnly cookies in `NODE_ENV=production`. Dev `x-user-id` header auth is automatically disabled in production.
3. **AI & Email Secrets**: Configure `GROQ_API_KEY` (or `GOOGLE_GEMINI_API_KEY`), `RESEND_API_KEY`, verified `OUTREACH_FROM_EMAIL` domain, and set `ENABLE_LIVE_AGENT_EMAIL=true` only when ready for live sending.
4. **Media Uploads**: `/api/upload` writes uploaded files to local `public/uploads/`; for multi-instance or serverless hosts (e.g., Vercel), migrate file storage to S3/R2/Firebase Storage before production launch.
5. **Firebase (Optional)**: Populate `NEXT_PUBLIC_FIREBASE_*` variables only if enabling Google OAuth; email/password accounts run independently on MongoDB.

### Current Limitations
1. **No Inbound Gmail / Instagram DM Webhook Sync**: Creators reply on-platform (`Explore Campaigns` / `My Applications`), triggering immediate adaptive replanning; external email/Instagram DM replies are not synced automatically.
2. **Synchronous Planning vs. Background Queue**: Planning and replanning run synchronously inside API handlers rather than a Redis/BullMQ daemon.
3. **Media Verification Scope**: Binary inspection (`deliveryCheck.ts`) checks container headers (`PNG`/`JPEG`/`WebP`/`MP4`) rather than semantic video content review.
4. **Monolithic Client Root (`src/app/page.tsx`)**: Brand and Creator views share client-side view switching inside `page.tsx` (future technical debt: split into dedicated App Router segments).

### Third-Party Attribution
Built with Next.js, React, TypeScript, Tailwind CSS, Mongoose/MongoDB, Zod, Lucide icons, Framer Motion, Groq (`llama-3.3-70b-versatile`), Google Gemini (`gemini-1.5-flash`), Resend, and optional Firebase SDK.
