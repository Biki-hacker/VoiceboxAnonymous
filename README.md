<div align="center">

# 🛡️ VoiceBox Anonymous

**Enterprise-Grade Anonymous Workplace Feedback, Suggestion Box, Whistleblowing & Live Polling Platform**

[![TypeScript](https://img.shields.io/badge/TypeScript-6.0_Strict-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-19.3-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-6.4-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![Node.js](https://img.shields.io/badge/Node.js-22_LTS-339933?style=for-the-badge&logo=node.js&logoColor=white)](https://nodejs.org/)
[![Express](https://img.shields.io/badge/Express-5.3-000000?style=for-the-badge&logo=express&logoColor=white)](https://expressjs.com/)
[![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose_8-47A248?style=for-the-badge&logo=mongodb&logoColor=white)](https://www.mongodb.com/)
[![Supabase](https://img.shields.io/badge/Supabase-Auth_&_Storage-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)](https://supabase.com/)
[![WebSocket](https://img.shields.io/badge/WebSocket-ws_8-010101?style=for-the-badge&logo=socketdotio&logoColor=white)](https://github.com/websockets/ws)
[![Security](https://img.shields.io/badge/Security-AES--256--GCM_AEAD-red?style=for-the-badge&logo=shield)](https://nodejs.org/api/crypto.html)

<p align="center">
  <a href="#-key-features">Key Features</a> •
  <a href="#-system-architecture">Architecture</a> •
  <a href="#-repository-structure">Repository Structure</a> •
  <a href="#-getting-started">Getting Started</a> •
  <a href="#-local-production-parity-stack">Local Parity</a> •
  <a href="#-testing--quality-gates">Testing</a> •
  <a href="#-security--privacy-architecture">Security</a>
</p>

</div>

---

## 📖 Executive Overview

**VoiceBox Anonymous** is a privacy-first workplace communication platform for organizations, enterprises, and educational institutions. It provides a secure, strictly anonymous channel for employee feedback, complaints, whistleblowing, suggestions, and real-time pulse polls.

By combining **AES-256-GCM authenticated encryption** (with legacy CBC dual-read migration support), **PII-free API/WebSocket projections**, and **multi-tenant organization isolation**, VoiceBox Anonymous ensures employee identities are never leaked in public feeds, comments, reactions, or real-time WebSocket broadcasts—while enforcing strict role-based verification and moderation controls.

---

## ⚡ Key Features

### 🔒 Privacy, Cryptography & Access Control
- **AES-256-GCM AEAD Payload Encryption (`v2.0.0`)**: Post contents, edits, comments, and poll options are encrypted with random 12-byte IVs, authenticated encryption tags, and cached PBKDF2-HMAC-SHA512 keys (with seamless dual-read support for legacy `v1.0.0` CBC records).
- **PII-Free Feeds & Broadcasts**: Feed responses and WebSocket payloads sanitize author IDs, reactor user lists, and voter lists, returning safe `isAuthor` / `hasVoted` booleans instead of raw user identifiers or emails.
- **Stateful Token Rotation**: Short-lived access JWTs (`Bearer`) paired with HTTP-only, `SameSite=Strict` refresh tokens backed by SHA-256 `refreshTokenHash` persistence, `jti` replay detection, and explicit `/api/auth/logout` revocation.
- **Strict TypeScript Contracts**: End-to-end strict TypeScript (`"strict": true`, `"noUncheckedIndexedAccess": true`) shared across backend and frontend via [shared/contracts.d.ts](./shared/contracts.d.ts).

### 🏢 Multi-Tenant Organization Management
- **Whitelist Pools & Verification**: Admins configure organizations with allow-listed employee emails (up to 25) and delegated co-admin emails (up to 5), plus customizable verification parameters.
- **Role-Based Access Control (RBAC)**: Strict tenant-scoped authorization across `admin`, `co-admin`, and `employee` roles, protecting organization search and management routes from mass assignment or cross-tenant access.
- **Co-Admin Delegation**: Primary admins can delegate moderation, post pinning, and live poll management to verified co-admins.

### 💬 Rich Anonymous Communication & Live Polling
- **Categorized Submissions**: **Feedback**, **Complaint**, **Suggestion**, and **Public** discussions with region/department tags, search, and pin-first sorting.
- **Direct Media Attachments**: Up to 10MB image/video uploads to Supabase Storage with progress tracking, URL validation, cleanup on post deletion, and keyboard-accessible gallery/lightbox viewing.
- **Threaded Comments & Emoji Reactions**: Encrypted comments with moderator pinning and per-user deduplicated emoji reactions (`like`, `love`, `laugh`, `angry`).
- **Live Polls & Analytics**: Single-vote organizational polls synchronized in real time via WebSockets alongside interactive Chart.js bar/pie analytics tuned for both light and dark themes.

### 🎨 Accessible & Theme-Aware UI
- **Light & Dark Themes**: Persisted theme toggle across pages, modals, and Chart.js visualizations.
- **WCAG-Minded Controls**: Keyboard-navigable buttons, focus rings, Headless UI / Framer Motion dialogs with `Escape` handling and focus restoration, and native React 19 document metadata hoisting.

---

## 🏗️ System Architecture

```mermaid
flowchart TD
    subgraph Client ["Client Browser (Frontend)"]
        UI["React 19 + TypeScript SPA (Vite + Tailwind CSS)"]
        State["AuthContext & Axios Refresh Lock"]
        WSC["useWebSocket Hook (Auto-Reconnect)"]
    end

    subgraph Cloud ["External / Parity Services"]
        SupaAuth["Supabase Auth (Email & OAuth)"]
        SupaStorage["Supabase Storage (media bucket)"]
        Brevo["Brevo Transactional Email API (@getbrevo/brevo v6)"]
    end

    subgraph Backend ["Backend Service (Node 22 + Express 5 + TypeScript)"]
        API["Modular Controllers (auth, verification, org, postCrud, comment, reaction, poll, contact)"]
        WSS["Tenant-Scoped WebSocket Server (ws 8 + Origin & JWT Auth)"]
        Crypto["Crypto Engine (AES-256-GCM / PBKDF2 + Legacy CBC Read)"]
        MW["Security Layer (Helmet CSP, CORS, Rate Limiters, Zod Validation, Decrypt MW)"]
    end

    subgraph Database ["Database Layer"]
        Mongo[("MongoDB 8 / Atlas (Mongoose 8)")]
    end

    UI -->|"Auth / OAuth"| SupaAuth
    UI -->|"Media Upload"| SupaStorage
    UI -->|"HTTPS REST + Cookies"| MW
    MW --> API
    API -->|"Encrypt / Decrypt"| Crypto
    Crypto -->|"Mongoose ODM"| Mongo
    API -->|"Contact Form Mail"| Brevo
    API -->|"PII-Free Tenant Events"| WSS
    WSS -.->|"Real-Time Updates"| WSC
    WSC --> UI
```

---

## 📂 Repository Structure

```text
voicebox-anonymous/
├── backend/                          # Strict TypeScript REST API & WebSocket server
│   ├── controllers/                  # Focused controllers + barrel re-export
│   │   ├── authController.ts         # Session registration, login, refresh, logout & /me
│   │   ├── verificationController.ts # Employee & domain email verification flows
│   │   ├── orgController.ts          # Organization CRUD, email pools & co-admin access
│   │   ├── postCrudController.ts     # Post creation, edits, pins, stats & deletions
│   │   ├── commentController.ts      # Threaded comments & comment pinning
│   │   ├── reactionController.ts     # Post & comment reaction toggles/counts
│   │   ├── pollController.ts         # Live poll creation, voting, stopping & deletion
│   │   └── postController.ts         # Compatibility barrel exporting post/comment/reaction/poll handlers
│   ├── services/                     # Shared backend domain services
│   │   ├── orgAccessService.ts       # Tenant RBAC checks & Supabase media cleanup
│   │   ├── orgMembershipService.ts   # Email whitelist normalization & membership helpers
│   │   ├── postSanitizer.ts          # PII scrubbing, decryption helpers & media validation
│   │   └── wsServer.ts               # WebSocket upgrade auth (Origin + JWT) & tenant broadcasts
│   ├── middleware/                   # auth.ts, decryptMiddleware.ts, errorHandler.ts, logger.ts, validation.ts (Zod)
│   ├── models/                       # Organization.ts, Post.ts, User.ts
│   ├── routes/                       # authRoutes.ts, contactRoutes.ts, orgRoutes.ts, postRoutes.ts
│   ├── utils/                        # authTokens.ts (SHA-256 refresh tokens), cryptoUtils.ts (AES-256-GCM)
│   ├── scripts/seedLocal.ts          # Idempotent local parity MongoDB seeder
│   ├── tests/                        # Vitest unit & security integration suite (cryptoUtils, app.smoke, security.integration)
│   ├── types/express.d.ts            # Express Request augmentation
│   ├── .env.example                  # Backend environment template
│   ├── tsconfig.json / tsconfig.build.json
│   ├── eslint.config.mjs / vitest.config.mts
│   ├── index.ts                      # Express bootstrap & server entrypoint (builds to dist/index.js)
│   └── package.json
│
├── frontend/                         # Strict TypeScript React 19 SPA (Vite 6)
│   ├── src/
│   │   ├── api/                      # auth.ts, axios.ts
│   │   ├── components/
│   │   │   ├── auth/                 # RoleInstructions.tsx, RoleSelector.tsx, SocialAuthButtons.tsx
│   │   │   ├── common/               # CommentCard.tsx, CommentEditModal.tsx, CommentSection.tsx, CustomSelect.tsx, Footer.tsx, Modal.tsx, ReactionButton.tsx, StarBorder.tsx, ThemeToggle.tsx
│   │   │   ├── dashboard/            # DashboardPostCard.tsx, DashboardPrimitives.tsx, PostFiltersBar.tsx, PostMediaGallery.tsx + admin/ & employee/ modules
│   │   │   ├── home/                 # AboutSection, AnimatedText, ContactSection, FeatureCard, FeaturesSection, HeroSection, HomeNavbar, ShieldLogo, SparklesBackground, TestimonialOrbit
│   │   │   ├── polling/              # PollCard.tsx, CreatePollModal.tsx, StopPollModal.tsx
│   │   │   ├── pricing/              # PricingHeader.tsx, PricingCard.tsx
│   │   │   └── ...                   # ContactModal, DeletionConfirmation, MediaViewer, Polling, PostCreation, PostEditModal, ProtectedRoute, SEO, Sidebar
│   │   ├── context/AuthContext.tsx   # Session, authToken sync & Supabase signOut
│   │   ├── data/pricingPlans.ts      # Subscription tier catalog
│   │   ├── hooks/                    # useAdminDashboard.ts, useEmployeeDashboard.ts, useTheme.ts, useWebSocket.ts
│   │   ├── pages/                    # AdminDashboard, EmployeeDashboard, EmployeeVerification, AuthCallback, ForgotPassword, UpdatePassword, Home, PricingPage, SignIn, SignUp, Subscriptions, TermsPolicy
│   │   ├── types/                    # dashboard.ts, models.ts (re-exporting shared contracts)
│   │   ├── utils/                    # auth.ts, axios.ts, dashboardPostHelpers.ts, jwt.ts, reactions.ts, uploadMedia.ts
│   │   ├── App.tsx / main.tsx / supabaseClient.ts
│   ├── tests/                        # Vitest component & reducer suite (smoke, dashboardPostHelpers, uiRemediation)
│   ├── .env.example                  # Frontend environment template
│   ├── eslint.config.js / tsconfig.json / vitest.config.ts / vite.config.js
│   └── package.json
│
├── shared/
│   └── contracts.d.ts                # Shared backend <-> frontend DTOs & WebSocket event contracts
├── e2e/
│   └── smoke.spec.js                 # Playwright end-to-end & parity suite
├── scripts/
│   ├── brevo-mock.mjs                # Local Brevo v3 mock relaying to Mailpit SMTP (:1025)
│   └── verify-parity.sh              # End-to-end local stack health verification
├── supabase/                         # Local Supabase CLI config & SQL storage migration
├── docker-compose.yml                # Local MongoDB 8 (rs0) + Mailpit containers
├── playwright.config.js              # Playwright runner config
└── package.json                      # Root private config & Playwright E2E scripts
```

---

## 🚀 Getting Started (Cloud / Standard Setup)

### Prerequisites
- **Node.js**: `v22 LTS` (or `v20.19+`) & `npm v10+`
- **MongoDB**: MongoDB 8+ replica set (`rs0`) or [MongoDB Atlas](https://www.mongodb.com/atlas) URI
- **Supabase**: Project with Email/OAuth Auth and a `media` Storage bucket (`10MiB` limit)
- **Brevo**: API Key from [Brevo](https://www.brevo.com/) for transactional contact emails (optional in dev)

### 1. Environment Configuration
Copy the `.env.example` templates and supply your credentials (never commit `.env*` secret files):

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

Required backend variables (see [backend/.env.example](./backend/.env.example)):
- `PORT`, `NODE_ENV`, `MONGO_URI`
- `JWT_SECRET`, `REFRESH_TOKEN_SECRET`, `ENCRYPTION_KEY`, `ENCRYPTION_SALT`
- `SUPABASE_URL`, `SUPABASE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- `BREVO_API_KEY`, `YOUR_RECEIVING_EMAIL`, `BREVO_SENDER_EMAIL` (`BREVO_API_BASE_URL` optional override)
- `FRONTEND_URL` (plus optional `ALLOWED_ORIGINS` comma-separated allowlist for CORS & WebSockets)

Required frontend variables (see [frontend/.env.example](./frontend/.env.example)):
- `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`
- `VITE_API_URL`, `VITE_API_BASE_URL`, `VITE_WS_URL`

### 2. Install & Build

```bash
npm install
npm --prefix backend install
npm --prefix frontend install

# Compile backend TypeScript -> backend/dist/index.js
npm --prefix backend run build

# Typecheck & bundle frontend -> frontend/dist/
npm --prefix frontend run build
```

### 3. Run Locally / Production Start

```bash
# Development (TS hot reload + Vite)
npm --prefix backend run dev
npm --prefix frontend run dev

# Production backend execution (after `npm --prefix backend run build`)
npm --prefix backend run start
```

---

## 🧪 Local Production-Parity Stack

You can mirror the full production topology locally without touching live data:

- **MongoDB 8 (`--replSet rs0` on `:27017`) + Mailpit (`:1025` SMTP / `:8025` UI)** via [docker-compose.yml](./docker-compose.yml)
- **Local Supabase (Auth, Postgres, Storage `media` bucket)** via [supabase/config.toml](./supabase/config.toml)
- **Brevo Mock (`:4025/v3`)** forwarding contact emails to Mailpit via [scripts/brevo-mock.mjs](./scripts/brevo-mock.mjs)

```bash
# 1. Start MongoDB rs0, Mailpit, and local Supabase
docker compose up -d
supabase start

# 2. Populate backend/.env.parity and frontend/.env.parity using keys from `supabase status`
# 3. Seed local MongoDB parity organization, users, post, and live poll
npm --prefix backend run seed:parity

# 4. Run Brevo mock, parity backend (:5000), and parity frontend (:5173)
node scripts/brevo-mock.mjs
npm --prefix backend run dev:parity
npm --prefix frontend run dev:parity -- --port 5173 --strictPort

# 5. Verify all local services are healthy
./scripts/verify-parity.sh
```

---

## ✅ Testing & Quality Gates

```bash
# Backend: TypeScript check, build, ESLint, and Vitest (crypto + smoke + security integration)
npm --prefix backend run typecheck
npm --prefix backend run build
npm --prefix backend run lint
npm --prefix backend test

# Frontend: TypeScript check, Vite build, ESLint, and Vitest component/helper tests
npm --prefix frontend run typecheck
npm --prefix frontend run build
npm --prefix frontend run lint
npm --prefix frontend test

# Playwright E2E suite (run against local parity servers)
npx playwright test

# Production dependency vulnerability checks
npm audit --omit=dev
npm --prefix backend audit --omit=dev
npm --prefix frontend audit --omit=dev
```

---

## 🔐 Security & Privacy Architecture

| Security Layer | Implementation Detail | Purpose |
| :--- | :--- | :--- |
| **Payload Encryption** | AES-256-GCM (`v2.0.0`, random 12-byte IV + AEAD auth tag) with PBKDF2-SHA512 & legacy `v1.0.0` CBC dual-read | Protects posts, edits, comments, and poll options at rest while supporting existing records. |
| **PII Scrubbing** | `postSanitizer` strips author IDs, emails, reactor arrays, and voter maps (`isAuthor` / `hasVoted` booleans only) | Prevents user correlation or accidental exposure in feeds and WebSocket events. |
| **Session Hardening** | Access JWT (`Bearer`) + HTTP-only `SameSite=Strict` refresh cookie with SHA-256 `refreshTokenHash`, `jti`, reuse detection & `/logout` revocation | Mitigates token replay and XSS cookie theft across sessions. |
| **WebSocket Security** | Origin allowlist enforcement, JWT auth handshake, and org-tenant room isolation (`wsServer.ts`) | Prevents cross-site WebSocket hijacking and cross-tenant data broadcasts. |
| **HTTP Hardening & Throttling** | Helmet v8 (CSP + `X-Frame-Options: DENY`), strict CORS origin allowlist, `express-rate-limit` & `express-slow-down` | Protects auth, API, and contact routes from brute force, spam, framing, and XSS. |
| **Input & Query Validation** | Zod v4 request schemas (`validation.ts`), safe media URL allowlisting, ObjectId checks & Mongoose injection sanitization | Rejects malformed payloads, unsafe URLs, and NoSQL operator injection. |

---

## 📚 Subsystem Documentation

For detailed endpoint tables, component internals, and local setup context:

- 💻 **[Frontend Documentation](./frontend/README.md)**
- ⚙️ **[Backend Documentation](./backend/README.md)**

---

## 🛠️ Tech Stack Summary

```text
Language:   TypeScript 6 (strict mode across backend & frontend)
Frontend:   React 19.3, Vite 6.4, Tailwind CSS 3.4, Framer Motion 12, Headless UI 2, Heroicons 2, React Icons 5, Chart.js 4, Axios
Backend:    Node.js 22 LTS, Express 5.3, Mongoose 8, WebSocket (ws 8), Helmet 8, Zod 4, JWT, BcryptJS, @getbrevo/brevo 6
Storage:    MongoDB 8 / Atlas (Document Store), Supabase Storage (Media Attachments)
Auth:       Supabase Auth (Email & OAuth) + Custom JWT & Refresh Token Engine
Testing:    Vitest 5, Supertest 7, Testing Library, Playwright
```

---

## 🤝 Contributing

Contributions, bug reports, and feature requests are welcome!

1. Fork the Project
2. Create your Feature Branch (`git checkout -b feature/AmazingFeature`)
3. Run `typecheck`, `lint`, `build`, and `test` for both `backend/` and `frontend/`
4. Commit your Changes (`git commit -m 'feat: add some amazing feature'`)
5. Push to the Branch (`git push origin feature/AmazingFeature`)
6. Open a Pull Request

---

## 📄 License & Author

Distributed under the **ISC License**.

Created and maintained with ❤️ by **[Souvik Dhara](https://github.com/Biki-hacker)**.

---

<div align="center">
  <sub>Built for transparent, fearless, and empowered workplaces.</sub>
</div>
