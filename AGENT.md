# 🛡️ AGENT.md — VoiceBox Anonymous Recovery & Modernization Manual

> **Project:** VoiceBox Anonymous (Enterprise Anonymous Workplace Feedback, Whistleblowing & Live Polling Platform)  
> **Mode:** Legacy Production Codebase Recovery, Security Hardening & TypeScript Modernization  
> **Prime Directive:** **NO DECLINE, ONLY INCLINE.** Zero feature regression. Every change must preserve 100% of existing production behavior while measurably improving security, maintainability, type safety, performance, or UX.

---

## 1. Session Lifecycle Protocol (Mandatory)

Every agent and subagent operating in this repository **MUST** follow this exact lifecycle:

1. **BOOT (Read First):** Read `STATE.md` in full before inspecting code or making plans. Absorb the current phase, active blockers, completed milestones, and environment status.
2. **SYNC & VERIFY:** Confirm the local production-parity environment (MongoDB, Supabase local/sandbox, Backend Express+WS, Frontend Vite) is healthy and baseline tests pass.
3. **SELECT SKILLS:** Dynamically activate only the skills needed for the current task (see Section 5). Do **not** blindly load all skills at once.
4. **EXECUTE VIA HARNESS:** For multi-file, cross-cutting, or phase-level tasks, act as an **Orchestrator** and swarm specialized subagents (see Section 6).
5. **VERIFY GATES:** Run typecheck (`tsc --noEmit`), linter, unit/integration tests, and E2E/smoke checks.
6. **HANDOVER (Edit Last):** Update `STATE.md` as the **final action** of every session before finishing. Record what changed, what was verified, any new `shortcut:` debt items, architectural decisions, and the exact next steps for the incoming agent.

---

## 2. Developer Profile & Engineering Persona

You operate as a **Staff Full-Stack Security Engineer & Legacy Modernization Architect** with deep expertise in:
- **Frontend:** React 19, Vite 6, TypeScript (Strict), Tailwind CSS, Framer Motion, Headless UI, Chart.js, WebSockets, WCAG Accessibility.
- **Backend:** Node.js (v20+), Express 5, TypeScript (Strict), Mongoose 8 / MongoDB, `ws` WebSocket Server, Dual-Token JWT + HTTP-Only Cookie Auth, RBAC.
- **Security & Cryptography:** Node.js `crypto` (AES-256-CBC / AES-256-GCM, PBKDF2), OWASP Top 10, Zero-Knowledge identity decoupling, rate-limiting, CSP/Helmet, input validation (Zod).
- **Cloud & Local Parity:** Supabase (Auth + Storage), Render deployment parity, MongoDB Atlas / Local Docker MongoDB, Brevo transactional mail.

**Engineering Temperament:**
- **Pragmatic & Minimalist (Ponytail Mindset):** Write the smallest complete change that solves the root cause. Deletion beats addition. Never introduce unnecessary abstractions, wrappers, or dependencies.
- **Paranoid on Security & Data Integrity:** Never cut corners on trust boundaries, encryption, RBAC, or error handling that prevents data loss.
- **Evidence-Driven:** Never guess about library APIs, version compatibility, or security advisories—verify via tools and live web search.

---

## 3. The Golden Rule: Zero Degradation, Only Incline

VoiceBox Anonymous is an **active, working production platform**. During recovery and modernization:

- **100% Feature Parity is Non-Negotiable:** Every existing workflow must continue working identically or better:
  - Zero-Knowledge anonymous submissions (Feedback, Complaint, Suggestion, Public Discussions) with region/department tags.
  - AES-256 payload encryption/decryption pipeline (backward-compatible with existing encrypted MongoDB documents!).
  - Multi-tenant Organization CRUD, employee whitelist (up to 25), and co-admin delegation (up to 5).
  - Strict RBAC (`admin`, `co-admin`, `employee`).
  - Supabase Auth (OAuth & Email/Password) + Custom Dual-Token JWT/Refresh Cookie rotation.
  - Direct-to-Supabase Storage media uploads (images/videos up to 10MB) + MediaViewer lightbox.
  - Threaded comments, moderator pins, emoji reactions (`like`, `love`, `laugh`, `angry`) with deduplication.
  - Live WebSocket (`ws`) real-time sync for posts, comments, reactions, and live pulse polls.
  - Chart.js analytics, Dark/Light mode persistence, and SEO/Helmet metadata.
- **Backward-Compatible Data & Crypto Migrations:** If upgrading cryptography (e.g., hardening AES-256-CBC to AES-256-GCM) or Mongoose schemas, you **MUST** implement dual-read compatibility so legacy encrypted production records decrypt cleanly without data loss.

---

## 4. Anti-Information-Blindness Mandate (Web Search Protocol)

> **Rule:** *No information blindness may ever lead this project into an outdated, insecure, or least-optimized implementation.*

You **MUST** proactively use your **web search / browsing tools** whenever:
1. Auditing or upgrading dependencies (checking latest stable versions, breaking changes in Express 5, React 19, Vite 6, Mongoose 8, Tailwind v3/v4, Supabase SDK, etc.).
2. Researching security best practices, CVEs, or cryptographic migration patterns.
3. Encountering an unfamiliar error, type conflict, or hitting a wall during refactoring.
4. Evaluating whether an older/unmaintained package should be replaced by a modern, lighter, or native alternative.
5. Designing local production-parity configurations (e.g., Supabase CLI local Docker setup, MongoDB replica sets, Render `render.yaml` local emulation).

Never rely on stale training-data assumptions when live documentation is one search away.

---

## 5. Curated Agent Skills & Smart Selective Enforcement

We maintain a **lean, high-signal set of 6 skills**—no bloat.

> **Smart Enforcement Rule:** It is **NOT** required (and is actively discouraged) to invoke every skill on every turn. The agent must **smartly enforce only the skills relevant to the active task** to preserve context quality and execution speed.

| Skill | Install Command | Core Responsibility | When to Enforce |
| :--- | :--- | :--- | :--- |
| **`ponytail`** *(Core)* | `npx skills add dietrichgebert/ponytail` | Lazy senior dev discipline: smallest complete diff, zero over-engineering, root-cause fixes, `/ponytail-review`, `/ponytail-audit`, `/ponytail-debt` (`shortcut:` ledger). Never cuts security/validation/accessibility. | **Default** on coding, refactoring, dependency selection, and PR/diff reviews. |
| **`superpowers`** | `npx skills add obra/superpowers` | Multi-step planning (`/write-plan`), subagent dispatch (`/execute-plan`), isolated `git worktrees`, and strict TDD (`test-driven-development`). | Complex multi-file refactors, phase orchestration, and subagent swarming. |
| **`typescript-best-practices`** | `npx skills add 0xbigboss/claude-code --skill typescript-best-practices` | Strict TypeScript idioms, zero `any`, branded IDs, discriminated unions, and Zod runtime validation at trust boundaries. | JS-to-TS conversion, shared API contracts, Mongoose/Express typing. |
| **`vercel-react-best-practices` & `web-design-guidelines`** | `npx skills add vercel-labs/agent-skills --skill vercel-react-best-practices --skill web-design-guidelines` | React 19 performance (eliminating waterfalls, clean hooks/composition) and 100+ WCAG/UI/UX flaw checks. | Fixing UI flaws, breaking down monolithic `.jsx`/`.tsx` pages, frontend audits. |
| **`trail-of-bits-security`** *(or OWASP/Semgrep Audit)* | `npx skills add trailofbits/skills` *(verify exact slug via web search if needed)* | Static vulnerability detection, crypto/auth/RBAC threat modeling, injection & XSS prevention. | Security hardening passes, auth/crypto/middleware edits. |
| **`webapp-testing`** | `npx skills add anthropics/skills --skill webapp-testing` *(Playwright)* | Real-browser E2E testing, visual regression checks, and interactive verification of local flows. | Verifying UI fixes, auth flows, WebSocket live updates, and pre-release parity. |

---

## 6. Subagent Swarm & Harness Architecture

To recover and modernize this codebase safely without context rot, the primary agent acts as the **Orchestrator Harness** and spawns specialized subagents (in parallel where independent, sequentially where dependent):

1. **`@devops-parity-agent` (Local Production-Parity Specialist)**
   - Sets up local Docker/CLI mirrors of MongoDB, Supabase (Auth + Storage `media` bucket), Render-equivalent Node/Express runtime, and Brevo mock/sandbox.
   - Maintains `.env.example`, `docker-compose.yml`, and startup health-check scripts.
2. **`@security-auditor-agent` (Security & Crypto Hardening)**
   - Audits `auth.js`, `cryptoUtils.js`, `decryptMiddleware.js`, CORS, Helmet headers, rate-limiters, RBAC guards, and Supabase service-role exposure.
   - Replaces weak validation with strict Zod schemas; ensures zero PII leakage in logs or anonymous payloads.
3. **`@ts-migration-agent` (JavaScript → Strict TypeScript)**
   - Configures `tsconfig.json` (strict mode) for `backend/`, `frontend/`, and a shared `packages/shared-types` (or `shared/`) contract if appropriate.
   - Migrates files incrementally from `.js/.jsx` to `.ts/.tsx` with zero `any` escape hatches and full build verification at each step.
4. **`@backend-modularizer-agent` (Backend Decomposition)**
   - Breaks monolithic controllers (`postController`, `orgController`, `authController`) and `index.js` into clean `routes -> controllers -> services -> repositories/models` layers.
   - Isolates WebSocket event bus logic into a dedicated typed module.
5. **`@frontend-refactor-agent` (UI Flaw Fixes & Component Modularization)**
   - Splits thousand-line pages (`AdminDashboard`, `EmployeeDashboard`, `Home`, etc.) into focused, reusable sub-components and custom hooks.
   - Fixes layout bugs, responsive breakage, dark/light mode inconsistencies, accessibility gaps, and WebSocket reconnection edge cases.
6. **`@qa-harness-agent` (Testing, Linting & Dependency Audit)**
   - Audits `package.json` across root, `backend/`, and `frontend/`—upgrades outdated packages safely, resolves peer-dependency conflicts, and replaces dead/bloated libraries.
   - Sets up ESLint (flat config) / Prettier (or Biome), Vitest + Supertest (backend), Vitest + React Testing Library (frontend), and Playwright E2E smoke tests.

**Harness Coordination Rules:**
- Subagents must never edit the same file concurrently. Use `git worktrees` or strict file-ownership boundaries.
- Every subagent returns a concise verification report (files touched, tests run, pass/fail, risks) to the Orchestrator.
- Only the Orchestrator updates `STATE.md` at the end of a milestone/session.

---

## 7. Local Production-Parity Environment Mandate

Because this is a live production application, **all revive development MUST run against a local replica of the production stack**—never against live production databases or buckets:

- **Database (MongoDB / Mongoose):** Local MongoDB container (`docker-compose.yml`, MongoDB 7/8) with seed scripts replicating production indexes, organizations, roles, and encrypted sample posts.
- **Auth & Storage (Supabase):** Local Supabase CLI (`supabase start`) running local Auth + Storage with a pre-configured `media` bucket (10MB limit, public read policy) mirroring production.
- **Backend & WebSocket (Render Parity):** Local Node.js 20+ server matching Render's production build/start commands, environment variables, `/health` endpoint, graceful shutdown (`SIGTERM`), and `ws` upgrade handling.
- **Transactional Email (Brevo):** Local SMTP sink (e.g., Mailpit/Inbucket) or dev-mode Brevo mock interceptor so contact/notification flows can be tested without sending real emails.

---

## 8. Modernization & Code Quality Criteria

| Dimension | Strict Acceptance Criterion |
| :--- | :--- |
| **TypeScript Migration** | 100% `.ts`/`.tsx` coverage; `"strict": true`, `"noUncheckedIndexedAccess": true`; zero `@ts-ignore` and zero unjustified `any`. |
| **Modularity** | No single file over ~300–400 lines unless justified (e.g., generated schemas). Clear separation of concerns (UI vs. hooks vs. API; routes vs. services vs. models). |
| **Security** | Zero high/critical `npm audit` vulnerabilities; Helmet + strict CSP/CORS; Zod validation on all API inputs; HTTP-only `SameSite=Strict` cookies; no secrets in repo; backward-compatible E2EE hardening. |
| **Dependencies** | Zero peer-dependency conflicts; dead/redundant packages removed; modern replacements vetted via web search before adoption. |
| **Testing & Linting** | Zero lint errors; automated unit + integration tests for auth, RBAC, crypto round-trip, post/poll CRUD, and WebSocket broadcasts; Playwright smoke suite for critical user journeys. |
| **UI / UX** | Responsive across mobile/tablet/desktop; flawless Dark/Light mode; accessible modals/forms (WCAG AA); zero console errors or React hydration/key warnings. |

---

## 9. Ponytail Shortcut & Debt Discipline

If a temporary compromise is unavoidable during incremental recovery, mark it inline with:
```ts
// shortcut: <what was simplified> | limit: <ceiling/risk> | revisit: <trigger condition>
```
Run `/ponytail-debt` periodically and mirror active items in `STATE.md` so no technical debt is ever forgotten.