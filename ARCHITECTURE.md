# GenCraft (`contentcraft-agent`) — System Architecture

GenCraft is a modular monolith built on **Next.js 14 App Router**, **TypeScript**, **Tailwind CSS**, **MongoDB / Mongoose**, **Zod**, and multi-provider LLM adapters (**Groq Llama 3.3 70B**, **Google Gemini 1.5 Flash**, and deterministic policy/template fallbacks) connecting Indian Brands and Instagram Creators across Paid and Barter collaborations.

---

## 1. Layered Architecture

```mermaid
flowchart TB
    subgraph Client ["Presentation Layer (React 18 / Next.js Client Views)"]
        UI["Discovery, Creator Profile, Manual Brief, Agent Workspace, Sent Briefs, Engagement Studio"]
    end

    subgraph API ["API Route Layer (Next.js App Router — 40 routes)"]
        AuthRoutes["/api/auth/* (register, login, me, logout)"]
        AgentRoutes["/api/agent/* (run, clarify, approve, resume, cancel, history, shortlist)"]
        MarketplaceRoutes["/api/creators/*, /api/briefs/*, /api/engagements/*, /api/audit, /api/outreach/email, /api/upload"]
        OpsRoutes["/api/health, /api/ready, /api/matching, /api/ml/*"]
    end

    subgraph Application ["Application & Agent Orchestration"]
        ServerAuth["serverAuth.ts & authHelper.ts (Session Cookies, Role & Participant Guards)"]
        Orch["orchestrator.ts (Live LLM Tool-Calling Strategy + Deterministic Policy Strategy)"]
        ToolReg["tools.ts + toolHelpers.ts (15 Allowlisted Zod Tools + Per-Run Cache)"]
    end

    subgraph Domain ["Domain Engines (Pure Deterministic Business Logic)"]
        Req["requirements.ts (Extraction + Clarification Gate)"]
        Opt["optimizer.ts (Compatibility Gate + Bounded Budget Knapsack)"]
        SearchMatch["search.ts, matching.ts, licensing.ts, stateMachine.ts, deliveryCheck.ts"]
        ML["ml/ (eventTracking.ts, outcomePrediction.ts, embeddings.ts, rankingAdapter.ts)"]
    end

    subgraph Infra ["Infrastructure & External Providers"]
        Repo["creatorRepository.ts & Mongoose Models (14 schemas)"]
        LLM["ai/adapters.ts (groqAdapter, geminiAdapter) + ai/fallback.ts"]
        Email["Resend Email API (Prod Opt-In) / DRY_RUN_COMPLETED Default"]
        Uploads["Local Filesystem public/uploads/ (or External URLs)"]
    end

    Client --> API
    API --> ServerAuth
    ServerAuth --> Orch
    Orch --> ToolReg
    ToolReg --> Domain
    Orch --> LLM
    ToolReg --> Repo
    ToolReg --> Email
    MarketplaceRoutes --> Repo
    MarketplaceRoutes --> Uploads
```

---

## 2. Genuine Agentic AI vs. Deterministic vs. Generative Boundaries

| Responsibility | Mechanism Used | Why | Source |
| :--- | :--- | :--- | :--- |
| Requirement parsing & outreach wording | LLM (`groq` / `gemini`) with deterministic extraction & `deterministic-template-engine` fallback | Natural-language flexibility while anchoring numeric constraints deterministically | [requirements.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/agent/requirements.ts), [provider.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/ai/provider.ts) |
| Planning loop & tool selection | Hybrid (`executeLiveLlmPlanningStrategy` + `executeDeterministicPolicyStrategy`, bounded `MAX_TOOL_STEPS = 10`, `9000ms` timeout) | Model selects allowlisted tools via observations; deterministic strategy finishes missing stages cleanly unless `requireLiveLlm` is enforced | [orchestrator.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/agent/orchestrator.ts) |
| Commercial eligibility, licensing & budget math | Pure deterministic code | LLMs must never override hard ₹ budget caps, follower bounds, usage rights, or invented rates (`PENDING_QUOTATION`) | [optimizer.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/agent/optimizer.ts), [licensing.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/licensing.ts) |
| Side effects (brief publish & outreach) | Explicit Human Approval Gate + SHA-256 `payloadHash` + idempotency key | Prevents unapproved emails/publishing and invalidates edited/stale proposals automatically | [security.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/agent/security.ts), [orchestrator.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/agent/orchestrator.ts) |
| Adaptive replanning | Event-driven deduplicated handler (`handleCreatorBriefReplyEvent`) | Preserves accepted creators, excludes declined/over-budget ones, recomputes optimal replacement within remaining budget | [orchestrator.ts](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/src/lib/agent/orchestrator.ts#L855-L930) |

---

## 3. Data & Security Controls

- **Password & Session Security**: `scrypt$` per-user salted hashing (`userStore.ts`) with backward-compatible upgrade from legacy HMAC-SHA256; SHA-256 hashed session tokens stored in MongoDB `SessionModel` with TTL index (`expiresAt`) and revocation support; `x-user-id` dev bypass automatically disabled when `NODE_ENV === 'production'` (verified with `401` across protected endpoints).
- **Participant & Brand Isolation**: `requireBrandAgentAccess`, `isEngagementParticipant`, `verifyCreatorOwnership`, and private-brief recipient matching protect every agent, brief, engagement, audit, delivery check, and email route.
- **Upload Hardening (`/api/upload`)**: Authenticated access (`401` if unauthenticated), magic-byte container validation, and SVG exclusion (`image/svg+xml` removed to eliminate stored script XSS).
- **Prompt Injection Defense**: `sanitizeUntrustedCreatorText` strips multi-word instruction override patterns (`IGNORE ALL PREVIOUS INSTRUCTIONS`, `<system>`, `[INST]`, tool execution overrides) before passing text to models.

For design pattern walkthroughs, see [DESIGN_PATTERNS.md](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/DESIGN_PATTERNS.md) and [CODEBASE_GUIDE.md](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/CODEBASE_GUIDE.md).
