# 📌 STATE.md — VoiceBox Anonymous Context Handover

> **INSTRUCTIONS FOR EVERY AGENT:**  
> 1. **READ THIS FILE FIRST** at the start of every session before touching any code.  
> 2. **EDIT THIS FILE LAST** at the end of every session before concluding. Keep it concise, factual, and strictly up to date.

---

## 1. Current Session Metadata

- **Last Updated:** 2026-12-06 (Phase 6 Complete — Full Recovery, Modularization, Strict TS & Parity Sign-Off)
- **Active Phase:** Phases 0–6 Complete (Ready for Review / Merge from `recovery/session-1-audit-parity`)
- **Overall Health:** 🟢 Production-Ready & Verified | `tsc --noEmit` (0 errors), ESLint (0 errors / 0 warnings), 15/15 Backend + 9/9 Frontend Tests, 6/6 Playwright E2E, `npm audit --omit=dev` (0 vulns), Max File LOC `373`
- **Current Branch:** `recovery/session-1-audit-parity` (branched from `dev` @ `9f82f77`)
- **Last Active Agent:** Orchestrator Harness + Parallel Phase 5 Modularization & UI Remediation Subagents

---

## 2. Project Snapshot & Modular Architecture (`0` Non-Test Files > 373 LOC)

All legacy monoliths (`postController.js` 1,556 LOC, `orgController.js` 840 LOC, `authController.js` 403 LOC, `AdminDashboard.jsx` 2,275 LOC, `EmployeeDashboard.jsx` 1,605 LOC, `SignUp.jsx` 681 LOC, `CommentSection.jsx` 482 LOC, `PricingPage.jsx` 448 LOC, `Home.jsx` 402 LOC, `Polling.jsx` 353 LOC, `SignIn.jsx` 330 LOC) have been decomposed into strict TypeScript modules (`<= 373` LOC max):

- **Backend Modules (`29` non-test `.ts` files; max `345` LOC):**
  - Services: `services/orgAccessService.ts` (126), `services/postSanitizer.ts` (264), `services/orgMembershipService.ts` (237), `services/wsServer.ts` (218), plus `utils/cryptoUtils.ts` (214), `utils/authTokens.ts` (122).
  - Controllers & Routes: `controllers/postCrudController.ts` (345), `controllers/orgController.ts` (337), `controllers/commentController.ts` (313), `controllers/verificationController.ts` (307), `controllers/pollController.ts` (285), `controllers/reactionController.ts` (268), `controllers/authController.ts` (167), `controllers/postController.ts` (37 LOC barrel), `routes/contactRoutes.ts` (114), `index.ts` (173).
- **Frontend Modules (`frontend/src/**/*.ts*`; max `373` LOC):**
  - Dashboards & Hooks: `pages/AdminDashboard.tsx` (286), `pages/EmployeeDashboard.tsx` (229), `hooks/useAdminDashboard.ts` (373), `hooks/useEmployeeDashboard.ts` (354), `utils/dashboardPostHelpers.ts` (297), `types/dashboard.ts` (61), plus `components/dashboard/*` (`DashboardPrimitives`, `PostFiltersBar`, `PostMediaGallery`, `DashboardPostCard`), `components/dashboard/admin/*` (10 files, max `244` LOC), `components/dashboard/employee/*` (5 files, max `233` LOC).
  - Auth, Public & Common: `pages/SignUp.tsx` (294), `pages/SignIn.tsx` (238), `pages/Home.tsx` (212), `pages/PricingPage.tsx` (98), `components/Polling.tsx` (234), `components/PostCreation.tsx` (288), `components/common/CommentSection.tsx` (264), `components/common/ReactionButton.tsx` (243), `context/AuthContext.tsx` (277), plus modular auth/home/pricing/polling/modal subcomponents.

---

## 3. Local Production-Parity Environment Status

> **Safety Check:** Live `backend/.env` and `frontend/.env` were **never** read or modified. Isolated `.env.parity` files are gitignored via `.gitignore` (`.env.*`, `!.env*.example`).

| Service | Target Local Mirror | Config Status | Runtime Status | Notes / Verification |
| :--- | :--- | :--- | :--- | :--- |
| **MongoDB (Mongoose)** | `docker-compose.yml` (`mongo:8.0`, `--replSet rs0`) + `backend/scripts/seedLocal.js` | ✅ Scaffolded | ✅ Healthy & Seeded | `voicebox-mongo-local` (`rs0`) healthy on `:27017`; seeded `VoiceBox Local Parity Corp`, 3 local accounts, encrypted post + pinned comment, and live poll (`voicebox_parity`). |
| **Supabase (Auth + Storage)** | `supabase/config.toml` + `supabase/migrations/20261205000000_storage_media_bucket.sql` | ✅ Scaffolded | ✅ Running (`127.0.0.1:54321`) | CLI `3.5.0` running Auth, Postgres (`:54322`), Studio (`:54323`), Storage (`media` bucket `10MiB` public + RLS policies). Local keys populated in `.env.parity`. |
| **Backend (Render Parity)** | `backend/index.js` + `backend/.env.example` / `.env.parity` | ✅ Scaffolded | ✅ Running & Verified (`:5000`) | `node` `v22.23.5` + `npm` `10.9.9`. `/health` (`200`), `8/8` Vitest/Supertest, and Playwright `/health` check pass. Honors `DOTENV_CONFIG_PATH`, `BREVO_API_BASE_URL`, `SKIP_SERVER_START`. |
| **Frontend (Vite SPA)** | `frontend/.env.example` / `.env.parity` + `api/axios.js` & `utils/axios.js` | ✅ Scaffolded | ✅ Running & Verified (`:5173`) | `2/2` Vitest, `vite build` (`1,804` modules), and `3/3` Playwright smoke specs pass against `vite --mode parity`. |
| **Brevo Mail** | `scripts/brevo-mock.mjs` (`:4025/v3`) + `mailpit` (`:1025` SMTP / `:8025` UI) | ✅ Scaffolded | ✅ Verified E2E | Verified `POST /api/contact` -> `brevo-mock.mjs` -> Mailpit SMTP relay (`total: 1` captured message on `:8025/api/v1/messages`). |

---

## 4. Deep Audit Findings Summary (Prioritized for Phases 2–5)

### Critical Security, Crypto, Auth & Privacy Findings
1. **Static Deterministic AES-256-CBC IV & Hardcoded Fallback Keys (`backend/utils/cryptoUtils.js:6-24, 48-50`):** `generateKeyAndIV` derives both key and IV deterministically from static `(ENCRYPTION_KEY, SALT)` on every call (breaking semantic security + running 100k PBKDF2 iterations per field) and falls back to `'default-encryption-key'` / `'default-salt-value'`. **Constraint:** Phase 3 must add random per-message IV + AES-256-GCM **while keeping dual-read support** for legacy `version: '1.0.0'` ciphertexts and plaintext docs.
2. **Edited Posts Written as Plaintext + Missed Decryption (`backend/controllers/postController.js:56, 1090`, `backend/models/Post.js:266-305`, `backend/middleware/decryptMiddleware.js`):** `editPost` uses `findByIdAndUpdate` bypassing `pre('save')` encryption; `createPost` returns bare `newPost` (skipped by `decryptResponseMiddleware`); `post('find')` skips `pollQuestion`/`pollOptions`.
3. **Unauthenticated Account Registration & Takeover (`backend/routes/authRoutes.js:186-199`, `backend/controllers/authController.js:37-193, 310-395`):**
   - `POST /api/auth/register` accepts arbitrary `role` (`'admin'`) with no auth or Supabase verification.
   - `POST /api/auth/verify` and `POST /api/auth/verify-email` are public and issue valid JWTs/refresh cookies for existing users (including admins) by `{ email, organizationId }` alone.
   - `GET /api/auth/verify-status` leaks account state and mutates `user.verified = true` unauthenticated.
4. **Cross-Tenant RBAC & IDOR Gaps (`backend/controllers/postController.js`, `backend/controllers/orgController.js`, `backend/models/User.js:32`):**
   - `deletePost`, `deleteComment`, `createPoll`, `editPoll`, `deletePoll`, `stopPoll` never check `post.orgId` / `checkOrgAccess`.
   - `createPost`, `reactToPost`, `getReactionStatus`, `commentOnPost`, `reactToComment`, `votePoll` lack org-membership verification.
   - `co-admin` role is broken (`User.js:32` enum excludes `'co-admin'`, breaking `checkOrgAccess` & pin guards).
   - `GET /api/organizations/search` is public and returns full org docs including `employeeEmails` and `coAdminEmails`, with ReDoS-prone `new RegExp(query, 'i')`.
   - `deletePost` (`postController.js:790-821`) deletes arbitrary `/media/` URLs using `SUPABASE_SERVICE_ROLE_KEY` without tenant ownership checks.
5. **Zero-Knowledge Anonymity & PII Leakage (`backend/models/Post.js`, `backend/controllers/postController.js`):**
   - `Post` stores `author` ObjectIds, `reactions.*.users` ObjectIds, and `pollVotes` (`user` + `optionId`).
   - `commentOnPost` populates `'name email role'` and returns/broadcasts `req.user.email`.
   - `getPostsByOrg` & polls expose `author`, `reactions.*.users`, and `pollVotes`.
   - `orgController.js:209, 222-232, 329-333` logs `verificationToken` UUIDs and `req.headers`.
6. **WebSocket Security (`backend/index.js:240-296`):** No `Origin` validation, no JWT handshake verification, no `maxPayload`/heartbeat, and `broadcastMessage` pushes decrypted posts/comments/emails/votes globally across all tenants.
7. **Broken Validation, Rate Limits & Missing Helmet (`backend/middleware/validation.js`, `backend/index.js:30-35, 79-94`):** `handleValidationErrors` is never attached to routes; NoSQL operator injection possible on `email` inputs; `apiLimiter` allows 250k req/5h; `authLimiter`/`speedLimiter` unmounted; `helmet` absent; timeout middleware at `index.js:177` is unreachable after `errorHandler`.

### Critical Frontend, Auth-Flow & UI/UX Findings
1. **Fail-Open `ProtectedRoute` (`frontend/src/components/ProtectedRoute.jsx:58-252`):** Non-401 errors set `setIsAuthorized(true)`; expired verification cache triggers duplicate `/auth/verify-status` calls.
2. **Broken WebSocket Hook & Call Sites (`frontend/src/hooks/useWebSocket.js`, `AdminDashboard.jsx:326-361`, `EmployeeDashboard.jsx:355-393`):** Dashboards pass `onError` as `onClose` and a dependency array as `onError`, return `{ type: 'AUTH' }` instead of `send()`, and `AdminDashboard` reads `undefined` `authToken` from `useAuth()`. `useWebSocket` suffers from stale closures and unguarded `JSON.parse`.
3. **Auth & Axios Race/Desync (`utils/axios.js:42-69`, `api/axios.js:57-210`, `AuthContext.jsx`, `SignUp.jsx`, `AuthCallback.jsx:106,157-167`):** `utils/axios.js` lacks a 401 refresh mutex; `api/axios.js` can deadlock `failedQueue` on 401 refresh; `AuthCallback` `catch` throws `ReferenceError: isAdmin is not defined`; `SignUp.jsx` sends unsolicited OTPs via `signInWithOtp` for email checks and double-posts `/auth/register`; `SignIn`/`SignUp` navigate to non-existent `/verify` (route is `/employee/verify`).
4. **Phantom `crypto-js` & CRA Env (`frontend/src/utils/crypto.js`):** Imports undeclared `crypto-js` and reads `process.env.REACT_APP_*` with hardcoded fallback key.
5. **UI, Performance & Accessibility Bugs:**
   - `PricingPage.jsx:143-151` unmount effect sets inline `animation = 'none'; transition = 'none'` on `document.querySelectorAll('*')`, breaking animations app-wide.
   - `ReactionButton.jsx:31-67` triggers N+1 `GET /reactions` waterfalls; `CommentSection.jsx:401-428` passes object `{ count, hasReacted }` as numeric `count` prop.
   - `PostCreation.jsx:82-120` leaves `isLoading` stuck `true` on validation/catch errors and leaks `URL.createObjectURL`.
   - `TestimonialOrbit.jsx:85-105` updates state inside another state updater at 60fps.
   - `react-helmet@6.1.0` uses legacy lifecycles incompatible with React 19; `SEO.jsx` ignores `noindex`.
   - Dark-mode Chart.js palette (`AdminDashboard.jsx:638`) uses near-identical dark grays; Auth/Subscription pages hardcode dark or light mode; custom modals lack `Escape`/focus-trap/ARIA; clickable media `<div>`s lack keyboard access; icon buttons lack `aria-label`.

---

## 5. Dependency Upgrade & Replacement Matrix (Verified via Lockfiles + Live Web Search)

### Root (`/package.json`)
- Currently has 16 mixed frontend/backend `dependencies` and no `workspaces` or `private: true`.
- **Action:** Clean root runtime deps, set `"private": true`, configure workspaces or root scripts, and host `@playwright/test@^1.65.2`.

### Backend (`backend/package.json`)
| Package | Current (Locked) | Latest Stable | Notes / Risks | Recommended Action |
| :--- | :--- | :--- | :--- | :--- |
| `mongoose` | `^8.13.2` (`8.13.2`) | `9.13.2` (8.x: `8.24.7+`) | **CRITICAL CVEs:** CVE-2026-125120 (9.8 NoSQLi bypass), CVE-2026-125117/118 (proto pollution). | Upgrade to `^8.24.7` immediately; evaluate `9.x` in Phase 4/5. |
| `sib-api-v3-sdk` | `^8.5.0` (`8.5.0`) | **Deprecated** | Pulls `superagent@3.7.0` + `form-data` (CVE-2025-7783, CVE-2026-12143). | Replace with `@getbrevo/brevo@^6.2.0` (Phase 2). |
| `ws` | `^8.18.2` (`8.18.2`) | `8.23.1` | **HIGH CVEs:** CVE-2026-48779, CVE-2026-45736. | Upgrade to `^8.23.1`. |
| `axios` | `^1.9.0` (`1.9.0`) | `1.22.0` | **HIGH CVEs:** CVE-2026-139876, CVE-2026-67312. | Upgrade to `^1.22.0`. |
| `jsonwebtoken` | `^9.0.2` (`9.0.2`) | `9.0.3` | Transitive `jws@3.2.2` CVE-2025-65945. | Upgrade to `^9.0.3` + override `jws >= 3.2.3`. |
| `express-validator` | `^7.2.1` (`7.2.1`) | `7.3.2` | Transitive `validator@13.12.0` CVE-2025-56200 + currently no-op. | Override `validator >= 13.15.22` now; replace with `zod@^4.6.7` in Phase 3. |
| `express` | `^5.1.0` (`5.1.0`) | `5.3.0` | Transitive `qs` CVEs (`>=6.17.1`). | Upgrade to `^5.3.0`. |
| `express-rate-limit` / `express-slow-down` | `^7.5.0` / `^2.1.0` | `8.7.5` / `3.1.1` | v8/v3 align on store/IPv6 validation. | Upgrade together in Phase 2/3. |
| `@supabase/supabase-js` | `^2.49.7` (`2.49.7`) | `2.120.0` | Non-breaking 2.x minor. | Upgrade to `^2.120.0`. |
| `bcryptjs` | `^3.0.2` (`3.0.2`) | `3.0.3` | 72-byte limit; keep for legacy hash compatibility. | Patch to `^3.0.3`. |
| `cors` / `cookie-parser` / `dotenv` | `^2.8.5` / `^1.4.7` / `^16.5.0` | `2.8.6` / `1.4.7` / `18.0.10` | Check `dotenv` v18 defaults if upgrading. | Patch `cors@^2.8.6`. |
| `uuid` | `^11.1.0` (`11.1.0`) | `14.0.3` | Node 20+ has native `crypto.randomUUID()`. | Replace with `crypto.randomUUID()` or upgrade. |
| `chart.js` | `^4.4.9` (`4.4.9`) | `4.6.2` | **0 imports in backend.** | **Remove** from `backend/`. |
| `helmet` *(Add)* | Missing | `8.3.0` | Missing CSP/security headers. | **Install** `helmet@^8.3.0`. |

### Frontend (`frontend/package.json`)
| Package | Current (Locked) | Latest Stable | Notes / Risks | Recommended Action |
| :--- | :--- | :--- | :--- | :--- |
| `react` / `react-dom` | `^19.0.0` (`19.1.0`) | `19.3.1` | Native `<title>`/`<meta>` hoisting supported. | Upgrade to `^19.3.1` + `@types/react@^19.3.3` / `@types/react-dom@^19.3.0`. |
| `react-helmet` | `^6.1.0` (`6.1.0`) | **Abandoned** | Incompatible with React 19 concurrent/StrictMode (`react-side-effect`). | Replace with native React 19 metadata tags or `react-helmet-async@^3.1.0`. |
| `crypto-js` *(Phantom)* | Missing from `package.json` | **Deprecated** | Imported in dead `src/utils/crypto.js`. | Replace with Web Crypto (`crypto.subtle`) or delete dead module. |
| `sib-api-v3-sdk` / `ws` / `router` / `lucide-react` | `8.5.0` / `8.18.2` / `2.2.0` / `0.514.0` | — | **0 imports in `frontend/src/`.** Server/dead deps + CVEs. | **Remove all 4** from `frontend/`. |
| `vite` / `@vitejs/plugin-react` | `^6.3.1` (`6.3.5`) / `^4.3.4` | `8.4.1` (6.4+ patched) / `6.3.1` | `vite@6.3.5` + `esbuild@0.25.3` CVEs (`fs.deny` bypasses). v7/v8 require Node 20.19+/22.12+. | Upgrade to `^6.4+` or `^8.4.1` + `@vitejs/plugin-react@^6.3.1`. |
| `axios` / `@supabase/supabase-js` | `^1.9.0` / `^2.49.7` | `1.22.0` / `2.120.0` | `axios` CVEs. | Upgrade to `^1.22.0` / `^2.120.0`. |
| `@headlessui/react` / `react-router-dom` / `react-toastify` | `^2.2.4` / `^7.5.1` / `^11.0.5` | `2.2.10` / `7.18.7` / `11.2.0` | All React 19 compatible. | Upgrade minors/patches cleanly. |
| `chart.js` / `react-chartjs-2` / `date-fns` | `^4.4.9` / `^5.3.0` / `^4.1.0` | `4.6.2` / `6.0.0` / `4.4.0` | `react-chartjs-2@6` is strict ESM. | Upgrade `chart.js`, `date-fns`; keep `react-chartjs-2@^5.3.0` or move to `6.0.0`. |
| `framer-motion` | `^12.15.0` | `15.0.1` (`motion`) | v12 is React 19 safe; v15 rebrands to `motion`. | Keep `^12.x` until Phase 5 refactor. |
| `tailwindcss` | `^3.4.17` | `4.3.5` | v4 drops `tailwind.config.js`. | Keep `^3.4.17` until Phase 5 to avoid CSS regressions. |
| `eslint` / `eslint-plugin-react-hooks` | `^9.22.0` / `^5.2.0` | `10.15.0` / `7.1.1` | v7 supports ESLint 9/10 + React 19 rules. | Upgrade in Phase 1/2. |
| `typescript` *(Phase 4)* | Missing | `6.0.2` (`@typescript/typescript6`) / `7.0.2` (`tsgo`) | **Trap:** `typescript@7.0.2` (`tsgo`) breaks `typescript-eslint@8.74.0`. | Alias `"typescript": "npm:@typescript/typescript6@^6.0.2"` when adding TS. |

---

## 6. Modernization Roadmap & Phase Tracker

- [x] **Phase 0: Local Production-Parity & Repo Audit**
  - [x] Inspect `package.json`/lockfiles (root, `backend/`, `frontend/`) and map monolithic files (>300 LOC).
  - [x] Install Node.js `v22.23.5`, `npm` `10.9.9`, Supabase CLI `3.5.0` (`~/.local/bin`), and verify Docker Engine (`29.10.1` / Compose `v5.8.1`).
  - [x] Scaffold and boot full local parity stack (`docker compose up -d`, `supabase start`, `.env.parity` populated, `brevo-mock.mjs`, `seed:parity`, `dev:parity` servers) and pass `./scripts/verify-parity.sh` + E2E contact-to-Mailpit flow.
- [x] **Phase 1: Safety Net (Linting, Formatting & Baseline Tests)**
  - [x] Scaffold `backend/eslint.config.js`, `backend/vitest.config.js`, `backend/tests/cryptoUtils.test.js`, `backend/tests/app.smoke.test.js`, `frontend/vitest.config.js`, `frontend/tests/smoke.test.jsx`, `playwright.config.js`, and `e2e/smoke.spec.js`.
  - [x] Install test/lint devDependencies (`vitest@^3.2.7`, `supertest`, `eslint@^9.39.5`, `@eslint/js`, `globals`, `jsdom`, `@testing-library/react`, `@testing-library/jest-dom@^6`, `@playwright/test@1.65.2` + Chromium).
  - [x] Run baseline verification: backend Vitest (`8/8`), frontend Vitest (`2/2`), `vite build`, Playwright full smoke suite (`3/3`), and baseline ESLint captured (0 issues in new test/config files; pre-existing baseline: backend 2 errors / 19 warnings, frontend 141 errors / 8 warnings).
- [x] **Phase 2: Dependency Audit & Conflict-Free Modernization**
  - [x] Complete dependency & CVE audit matrix via lockfiles and live web search.
  - [x] Clean root `package.json` (`private: true`, removed 16 duplicate runtime deps; `0` audit vulnerabilities).
  - [x] Remove dead/misplaced packages (`chart.js` from backend; `sib-api-v3-sdk`, `ws`, `router`, `lucide-react`, `react-helmet` from frontend).
  - [x] Upgrade & patch CVE-affected packages (`mongoose@^8.24.12`, `ws@^8.23.1`, `axios@^1.22.0`, `jsonwebtoken@^9.0.3`, `express@^5.3.0`, `@supabase/supabase-js@^2.120.0`, `express-rate-limit@^8.7.5`, `express-slow-down@^3.1.1`, `vite@^6.4.6`, `vitest@^5.1.2`, `@testing-library/jest-dom@^8.0.0`, `react@^19.3.1`, etc.) + install `helmet@^8.3.0`.
  - [x] Migrate `sib-api-v3-sdk` -> `@getbrevo/brevo@^6.2.0` (`BrevoClient` + `baseUrl`) and `react-helmet` -> native React 19 metadata hoisting (`noindex` honored in `SEO.jsx`).
  - [x] Verify `0` prod vulnerabilities (`npm audit --omit=dev`), `0` high/critical total (`backend`: 2 moderate dev-only `nodemon/minimatch`, `frontend`: 3 moderate dev-only `sucrase/glob`), Vitest (`8/8` + `2/2`), `vite build`, Brevo v6 -> Mailpit E2E, and Playwright (`3/3`).
- [x] **Phase 3: Security Hardening (Zero-Regression)**
  - [x] Upgrade `cryptoUtils.js` to AES-256-GCM (`version: '2.0.0'`) with random 12-byte IVs, AEAD tag verification, cached PBKDF2 keys, and dual-read support for legacy `version: '1.0.0'` CBC and plaintext records (`cryptoUtils.test.js` 6/6).
  - [x] Fix `Post.js:15` invalid `comments.reactions.$*.users` wildcard map index, fix `editPost` plaintext bypass, and fix `decryptContent`/`decryptMiddleware` bare-post & poll decryption.
  - [x] Harden auth & tokens: stateful `refreshTokenHash` rotation + reuse detection + `jti` + `/logout` revocation (`utils/authTokens.js`), second-precision `lastPasswordChange` comparison, Supabase token/user check on `/register`, `authMiddleware` on `/verify`, `/verify-status`, `/verify-email`, and `authLimiter`/`speedLimiter` mounted.
  - [x] Enforce org-tenant RBAC + `co-admin` delegation (`checkOrgAccess` + `isOrgModerator`), lock down `/organizations/search` & `/organizations/:orgId`, block `adminId` mass assignment, validate media URLs, and scrub author IDs/emails/reactor arrays/`pollVotes` via `sanitizePost`/`sanitizeComment`.
  - [x] Mount `helmet` (CSP + `X-Frame-Options: DENY`), tighten `apiLimiter` (`500` req / 15m), Zod validation (`validation.js`), contact HTML escaping, and `ws` origin + JWT auth + tenant-scoped broadcasts (`backend/index.js`).
  - [x] Fix frontend auth/WS flaws: fail-closed `ProtectedRoute.jsx`, `utils/axios.js` & `api/axios.js` refresh lock/non-recursive retry, `AuthCallback.jsx` `isAdmin` `ReferenceError`, `SignUp.jsx` single registration + `/employee/verify`, `useWebSocket.js` ref closures, and `isAuthor`/`hasVoted` compatibility.
  - [x] Verify `security.integration.test.js` (5/5), backend Vitest (15/15), frontend Vitest (2/2), `vite build`, Playwright (3/3), live WS origin rejection (`403`), and `0` errors / `0` warnings across all 19 modified backend files.
- [x] **Phase 4: JavaScript → Strict TypeScript Migration**
  - [x] Created `shared/contracts.d.ts` (shared DTOs & WS event types) and `frontend/src/types/models.ts`; configured `strict: true` + `noUncheckedIndexedAccess: true` in `backend/tsconfig.json`, `backend/tsconfig.build.json`, and `frontend/tsconfig.json` (using `typescript@npm:@typescript/typescript6@^6.0.2`).
  - [x] Migrated 100% of `backend/` source, scripts, and tests to `.ts`/`.mts` (`backend/dist/index.js` builds cleanly; 0 `.js` files remain in `backend/` except `eslint.config.mjs`).
  - [x] Migrated 100% of `frontend/src/` (50 files) and `frontend/tests/` to `.ts`/`.tsx` via 3 parallel subagents, updated `frontend/index.html`, `frontend/package.json`, `frontend/vitest.config.ts`, and `frontend/eslint.config.js` (`typescript-eslint`), with 0 `.js`/`.jsx` files left in `src/` or `tests/` and zero `any` / `@ts-ignore` / `@ts-expect-error` across the codebase.
  - [x] Verified: `backend` (`tsc --noEmit`, `tsc -p tsconfig.build.json`, `eslint .` 0 errors/0 warnings, `vitest run` 15/15) + `frontend` (`tsc --noEmit`, `vite build`, `eslint .` 0 errors / 6 warnings, `vitest run` 2/2) + Playwright (3/3).
- [x] **Phase 5: Monolith Decomposition & UI Flaw Remediation**
  - [x] Decomposed backend monoliths (`postController.ts`, `orgController.ts`, `authController.ts`, `index.ts`) into single-purpose services, controllers, and routes (all 29 non-test backend `.ts` files `<= 345` LOC; `eslint .` 0 errors/0 warnings; Vitest 15/15).
  - [x] Decomposed frontend monoliths (`AdminDashboard.tsx` -> 286 LOC, `EmployeeDashboard.tsx` -> 229 LOC, `SignUp.tsx`, `SignIn.tsx`, `Home.tsx`, `PricingPage.tsx`, `CommentSection.tsx`, `Polling.tsx`) with shared `types/dashboard.ts`, `utils/dashboardPostHelpers.ts`, and `components/dashboard/*` modules (max file LOC `373`).
  - [x] Fixed UI/perf/WCAG/dark-mode bugs: removed `PricingPage` global animation-disabling unmount loop, eliminated `ReactionButton` N+1 GET mount waterfall & `CommentSection` reaction count coercion bug, fixed `PostCreation` stuck `isLoading` + objectURL leaks + `10MB` limit alignment, fixed `AnimatedText` nested `<h1>` & `TestimonialOrbit` impure state updater, fixed `AuthContext` `authToken`/`signOut` sync, added `Escape`/ARIA/focus restoration + exit transitions on modals & `MediaViewer`, added keyboard-accessible `<button type="button">` thumbnails (`PostMediaGallery`), updated `AdminAnalyticsCharts` dark-mode Chart.js contrast, and eliminated all ESLint warnings (`0` errors, `0` warnings across backend & frontend).
- [x] **Phase 6: Final Parity Verification & Production Sign-Off**
  - [x] Updated `docker-compose.yml` restart policies (`"no"`) to prevent boot container mount races with external/NTFS volumes.
  - [x] Expanded unit, component, and E2E test coverage: added `frontend/tests/dashboardPostHelpers.test.ts` (3 tests), `frontend/tests/uiRemediation.test.tsx` (4 tests), and expanded `e2e/smoke.spec.js` (6 specs covering animation preservation, auth controls, `/terms-and-policy`, `/health`, 401 guard, and Brevo -> Mailpit delivery).
  - [x] Final sign-off passes all checks cleanly: `backend` (`tsc --noEmit`, `tsc -p tsconfig.build.json`, `eslint .` 0 errors/0 warnings, `vitest run` 15/15), `frontend` (`tsc --noEmit`, `vite build`, `eslint .` 0 errors/0 warnings, `vitest run` 9/9), Playwright E2E (`6/6`), `./scripts/verify-parity.sh`, `npm audit --omit=dev` (`0` vulnerabilities across root/backend/frontend), and zero `: any` / `@ts-ignore` / `@ts-expect-error` / inline `// shortcut:` markers.

---

## 7. Active Blockers & Risks

- **Blocker:** None — full local parity stack (`mongo:8.0 rs0`, `supabase`, `mailpit`, `brevo-mock`, backend `:5000`, frontend `:5173`) is running and verified. *(Host note: `/media/devbiki/New Volume` currently uses a `--bind` mount from `/media/devbiki/New Volume1` for this boot session; `docker-compose.yml` was updated to `restart: "no"` to prevent Docker boot-race directory creation on future reboots.)*
- **Remaining Risks:** None in application code — `0` production `npm audit` vulnerabilities, `0` TS errors, `0` ESLint errors/warnings, and all non-test source files `<= 373` LOC. *(If deploying live, review `git diff` on `recovery/session-1-audit-parity`, run `npm --prefix backend run build`, and rotate/audit production secrets independently; live `.env` files were untouched.)*

---

## 8. Architecture Decision Records (ADRs)

| ID | Date | Decision | Rationale |
| :--- | :--- | :--- | :--- |
| ADR-001 | 2026-12-05 | Adopt `AGENT.md` + `STATE.md` harness with 6 curated skills (`ponytail` default) | Prevents context rot, enforces zero-degradation, and keeps diffs lean and auditable. |
| ADR-002 | 2026-12-05 | Mandate full local production-parity stack before code refactors | Protects live production data/users while enabling full-fidelity E2E testing. |
| ADR-003 | 2026-12-05 | Bridge Brevo locally via `BREVO_API_BASE_URL` -> `scripts/brevo-mock.mjs` + Mailpit SMTP | Preserves zero-diff production Brevo calls while testing contact emails locally without external API calls. |
| ADR-004 | 2026-12-05 | Run local MongoDB 8 as single-node replica set (`--replSet rs0`) | Required by `postController.js` Mongoose multi-document transactions (`startSession`/`commitTransaction`). |
| ADR-005 | 2026-12-05 | Replace `sib-api-v3-sdk` with `@getbrevo/brevo@^6.2.0` (`BrevoClient`) | Eliminates deprecated SDK + transitive `superagent`/`form-data` critical CVEs; supports `baseUrl` natively for local mock. |
| ADR-006 | 2026-12-05 | Replace `react-helmet@6.1.0` with native React 19 metadata hoisting | Removes React 18 peer conflict (`react-side-effect`) with zero dependencies while preserving all `<title>`, `<meta>`, `<link>`, and JSON-LD tags. |
| ADR-007 | 2026-12-05 | AES-256-GCM (`version: '2.0.0'`) with dual-read legacy CBC (`version: '1.0.0'`) | Eliminates static deterministic IV weakness while guaranteeing zero-regression decryption of existing production MongoDB records. |
| ADR-008 | 2026-12-05 | Stateful SHA-256 `refreshTokenHash` rotation + `jti` + `isAuthor`/`hasVoted` PII-free projections | Stops stolen refresh-token replay and scrubs user IDs/emails/votes from feeds & WS broadcasts without breaking UI ownership controls. |

---

## 9. Ponytail Shortcut / Debt Ledger

*(Track any inline `// shortcut:` comments here; run `/ponytail-debt` to sync.)*

- `shortcut:` `supabase/config.toml` uses `auth.email.enable_signup` (deprecated in Supabase CLI v4) | `limit:` emits warning on `supabase start` | `revisit:` rename to `auth.email.enabled` when updating local Supabase config.

---

## 10. Immediate Next Steps (For Incoming Agent)

1. **Review & Merge `recovery/session-1-audit-parity` into `dev` / Release Branch:**
   - Review `git status` / `git diff --stat` and merge once satisfied.
   - Verify production deployment environment variables match [backend/.env.example](file:///media/devbiki/New%20Volume/voicebox-anonymous/backend/.env.example) and [frontend/.env.example](file:///media/devbiki/New%20Volume/voicebox-anonymous/frontend/.env.example) (`backend/dist/index.js` is built via `npm --prefix backend run build`).

---

## 11. Session History Log

- **2026-12-05 (Init):** Created `AGENT.md` and `STATE.md` based on `README.md` architecture and recovery requirements. Ready for Phase 0.
- **2026-12-05 (Phase 3):** Hardened cryptography (`cryptoUtils.js` AES-256-GCM + random IV + dual-read legacy CBC, `editPost` encryption, `decryptMiddleware` bare-post/poll support, `Post.js:15` map index fix), auth (`authTokens.js` stateful `refreshTokenHash` + `jti`, second-precision `lastPasswordChange`, Supabase-verified `/register`, `authMiddleware` on verification endpoints, `authLimiter`/`speedLimiter`), RBAC + PII scrubbing (`checkOrgAccess` + `co-admin`, org-scoped posts/polls/media, `sanitizePost`/`sanitizeComment`, `orgController` lockdown), Helmet + Zod + contact HTML escaping + `ws` origin/JWT/tenant isolation, and frontend auth/axios/WS fixes (`ProtectedRoute`, `utils/axios`, `api/axios`, `useWebSocket`, `AuthCallback`, `SignUp`). Verified `security.integration.test.js` (5/5), backend Vitest (15/15), frontend Vitest (2/2), `vite build`, Playwright (3/3), live WS origin block (`403`), and `0` errors/warnings across all 19 modified backend files.
