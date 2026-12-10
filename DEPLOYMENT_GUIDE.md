# GenCraft (`contentcraft-agent`) — Production Deployment Guide

---

## 1. Recommended Hosting Architecture

Because GenCraft uses local filesystem persistence (`/api/upload` writes verified assets to `public/uploads/`) and synchronous API route execution without external Redis/worker infrastructure, the **simplest zero-rewrite production target** is a **persistent Node.js container or VPS (e.g., Railway, Render Web Service, Fly.io with a volume, or AWS EC2/Docker)** backed by **MongoDB Atlas**.

- **Why not stock Vercel serverless without modifications?** Next.js App Router + MongoDB Atlas deploy cleanly on Vercel (`vercel.json` security headers included), **however** serverless lambdas have ephemeral filesystems, so local file uploads written to `public/uploads/` disappear on cold starts unless `/api/upload` is migrated to S3/R2/Firebase Storage. External media URLs (`application/json` mode in `/api/upload`) continue to work anywhere.

---

## 2. Step-by-Step Deployment Setup

1. **Provision MongoDB Atlas**:
   - Create a cluster, allowlisted network access, and database user.
   - Obtain `MONGODB_URI` (`mongodb+srv://...`). Mongoose automatically initializes collection indexes including `Session.expiresAt` TTL expiration.
2. **Configure Environment Variables (see [.env.example](file:///c:/Users/susanna/OneDrive/Desktop/GenCraft/.env.example))**:
   - **Required**: `MONGODB_URI`, `NEXT_PUBLIC_APP_URL`, `NODE_ENV=production`
   - **Live AI (strongly recommended)**: `GROQ_API_KEY` (primary `llama-3.3-70b-versatile`) and/or `GOOGLE_GEMINI_API_KEY` (fallback `gemini-1.5-flash`)
   - **Live Email Outreach**: `RESEND_API_KEY`, verified sender `OUTREACH_FROM_EMAIL`, and `ENABLE_LIVE_AGENT_EMAIL=true` *(keep `false` until domain DKIM/SPF is verified)*
   - **Optional OAuth**: `NEXT_PUBLIC_FIREBASE_*` keys for Google sign-in
3. **Seed Initial Directory (optional on empty DB)**:
   ```bash
   npm ci
   npm run seed
   ```
4. **Build & Run Production Server**:
   ```bash
   npm run build
   npm run start
   ```
5. **Verify Live AI & Probes Before Opening Traffic**:
   ```bash
   npm run eval:agent:live
   curl -fsS https://your-domain.example/api/health
   curl -fsS https://your-domain.example/api/ready
   ```

---

## 3. Feature Availability Matrix by Configuration

| Feature | MongoDB Only | + Groq/Gemini Key | + Resend Verified Domain | + Persistent Volume / Object Store |
| :--- | :---: | :---: | :---: | :---: |
| Email/Password Auth, Profiles, Paid & Barter Briefs | Ready | Ready | Ready | Ready |
| Campaign Agent (Deterministic Optimizer, Approvals, Replanning) | Ready | Ready | Ready | Ready |
| Live LLM Tool Selection & Personalized Pitch Hooks | Fallback only | **Live** | **Live** | **Live** |
| Real Email Outreach Dispatch (`RESEND_API_KEY`) | Dry-run logged | Dry-run logged | **Live** | **Live** |
| Binary File Upload Persistence Across Restarts | Ephemeral on serverless | Ephemeral on serverless | Ephemeral on serverless | **Persistent** |

---

## 4. Operational Recovery & Rollback

- **MongoDB Connection Drop**: `/api/ready` returns `status: "ready"` with `database.status: "degraded_in_memory"` if MongoDB drops mid-request; restore `MONGODB_URI` / Atlas IP allowlist and verify `/api/ready` returns `"connected"`.
- **LLM Provider Outage / Quota (`429`/`5xx`)**: Interactive runs fall back automatically to Gemini (if configured) and then to `deterministic-policy-planner` while preserving budget/licensing rules.
- **Emergency Email Kill Switch**: Set `ENABLE_LIVE_AGENT_EMAIL=false` and redeploy/restart immediately halts outbound Resend calls cleanly without disabling planning or dry-run previews.
- **Rollback**: Redeploy previous immutable Docker image / release tag; avoid destructive collection drops (`Brief`, `Engagement`, `AgentRun`, `Session` are backward-compatible across `735cfcf` and release commits).
