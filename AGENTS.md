# GenCraft Workspace Development Rules

Follow these persistent workflow and safety rules for every task in this repository. Prioritize efficient, targeted execution without compromising code quality, security, or functionality.

## 1. Background Task Management

- Keep the existing Next.js development server on port `3000` (`npm run dev`) running.
- Keep MongoDB running (`mongod`).
- Reuse existing running services instead of stopping and restarting them unnecessarily.
- Clean up completed temporary background tasks, idle subagents, and finished browser automation sessions instead of leaving stale handles open.

## 2. Efficient Task Execution

- Do not spawn subagents for simple frontend, backend, styling, or configuration changes.
- Use direct file reads and edits (`read_file`, `edit_file`, `write_file`) for straightforward tasks.
- Avoid repeatedly analyzing or searching the entire repository; inspect only the files and line ranges relevant to the active request.
- Do not expand scope or make unrelated refactors/improvements beyond what was requested.

## 3. Browser Automation

- Do not automatically launch browser subagents after every minor edit.
- Do not perform comprehensive multi-page screenshot audits unless explicitly requested.
- For routine UI changes, rely on Next.js Fast Refresh / hot reload and targeted code checks.
- Run browser verification only when needed to validate requested interactive or visual behavior.
- For routine responsive edits, check one desktop viewport and one mobile viewport; reserve multi-device (`320px–1440px`) sweeps for dedicated testing phases.

## 4. Build and Validation

- Use Next.js hot reload during development rather than stopping and restarting the dev server after every change.
- Run targeted TypeScript (`npx tsc --noEmit`) and lint checks (`npm run lint`) when appropriate.
- Avoid repeated full production builds (`npm run build`) for minor changes; run full production builds only before deployment, at major integration milestones, or when explicitly requested.
- Never report unperformed tests, builds, or checks as passing.

## 5. Task Completion

- Conclude promptly once requested changes and appropriate validation are complete.
- Do not continue with unnecessary extra inspection, screenshots, or repeated verification loops.
- Terminate only temporary processes/subagents created specifically for the completed task.
- Finish with a concise summary of changes, exact validation performed, and any remaining issues.

## 6. Safety Constraints

- Never weaken authentication, authorization, role guards, database integrity, input validation, or existing features for execution speed.
- Never terminate unrelated Windows desktop applications or OS processes.
- Preserve the existing visual design, palette, typography, and layout unless UI changes are explicitly requested.
