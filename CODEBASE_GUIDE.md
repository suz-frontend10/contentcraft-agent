# GenCraft Codebase Guide (`CODEBASE_GUIDE.md`)

A practical map for navigating, modifying, and debugging GenCraft.

---

## 1. Architecture Overview

GenCraft is a Next.js 14 App Router full-stack application connecting Indian Brands and Instagram Creators for Paid and Barter campaigns:
- **Frontend (`src/app/` + `src/components/`)**: Client-rendered brand/creator views backed by HTTP cookie + header session authentication.
- **Backend API (`src/app/api/`)**: 40 Next.js Route Handlers enforcing session auth, role guards (`brand` vs `creator`), and resource ownership.
- **Domain & Agent Core (`src/lib/`)**: Campaign matching, licensing checks, engagement 19-stage FSM, binary media delivery verification, LLM adapters, and the Campaign Agent orchestrator.
- **Persistence (`src/lib/models/`, `src/lib/mongodb.ts`)**: 14 Mongoose schemas with MongoDB (`gencraft-marketplace`) + bounded in-memory fallbacks for resilience/unit tests.

---

## 2. Core Directories & Key Modules

| Directory / File | Purpose |
|---|---|
| [src/app/page.tsx](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/app/page.tsx) | Main marketplace view router (Discovery, Creator Profile, Manual Brief, Agent Planner, Sent Briefs, Briefs Feed, Engagement Workspace) |
| [src/components/CampaignAgentView.tsx](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/components/CampaignAgentView.tsx) & [AgentTrackingStage.tsx](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/components/AgentTrackingStage.tsx) | 4-stage guided Brand Campaign Agent UI (Details → Shortlist/Budget → Brief Approval → Tracking/Replan) |
| [src/components/EngagementWorkspace.tsx](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/components/EngagementWorkspace.tsx) & [EngagementModals.tsx](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/components/EngagementModals.tsx) | Brand/Creator collaboration workspace (Action Hub, Proposals, Versions, Media Delivery Check, Audit Trail) |
| [src/lib/repositories/creatorRepository.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/repositories/creatorRepository.ts) | Centralized MongoDB + mock fallback creator lookup (`getAllCreators`, `getCreatorById`, `getCreatorsByIds`) |
| [src/lib/ai/adapters.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/ai/adapters.ts) & [provider.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/ai/provider.ts) | Groq (`llama-3.3-70b-versatile`) & Gemini (`gemini-1.5-flash`) adapters + deterministic template fallback (`deterministic-template-engine`) |
| [src/lib/agent/orchestrator.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/agent/orchestrator.ts) | Agent run lifecycle, clarification gates, live LLM / deterministic planning strategies, approval execution, replanning |
| [src/lib/agent/tools.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/agent/tools.ts) & [toolHelpers.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/agent/toolHelpers.ts) | 15 Zod-validated tools (`AGENT_TOOL_REGISTRY`) + per-run creator cache |
| [src/lib/agent/optimizer.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/agent/optimizer.ts) | Hard commercial/location/language/licensing checks + bounded budget subset optimizer |
| [src/lib/matching.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/matching.ts), [search.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/search.ts), [universalMatching.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/universalMatching.ts) | 6-factor explainable creator scoring and discovery search |
| [src/lib/ml/](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/ml/rankingAdapter.ts) | Batch telemetry aggregation (`eventTracking.ts`), heuristic outcome estimator (`outcomePrediction.ts`), SHA-256 cluster vector similarity (`embeddings.ts`), offline IR benchmark (`evaluation.ts`) |
| [src/lib/serverAuth.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/serverAuth.ts) & [userStore.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/userStore.ts) | `scrypt$` password hashing, MongoDB-backed SHA-256 session cookies, role & participant guards |

---

## 3. Common Development Commands

- `npm run dev` — Start local Next.js dev server (`http://localhost:3000`)
- `npx tsc --noEmit` — Typecheck project (`tsconfig.json` excludes `node_modules` and legacy `scratch/`)
- `npm run lint` — ESLint check
- `npm test` — Master test suite (`tests/run-all.ts`) covering all 16 unit & integration suites
- `npm run eval:agent` — Deterministic Campaign Agent evaluation (4 scenarios, `dryRunEmail: true`)
- `npm run eval:agent:live` — Live LLM tool-calling evaluation (requires `GROQ_API_KEY` or `GOOGLE_GEMINI_API_KEY` in `.env.local`)
- `npm run build` — Production Next.js build
