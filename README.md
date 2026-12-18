# VibeShield

> **Build with AI. Scan before you ship.**

VibeShield is a full-stack, AI-powered application security auditing and **AI App Governance Control Plane** inspired by **[Isomorph](https://isomorph.ai/)**. It combines deterministic **Semgrep CE** static analysis, live **OSV.dev** dependency CVE checks, redacted **Gemini AI** remediation, and live runtime governance controls — including a private app review queue, Shadow AI log discovery & streaming ingest, an AES-256-GCM Secrets Vault, an AI reverse proxy with spend budgets, a row-scoped `node:sqlite` data proxy, auth-gated static app hosting, uptime monitoring with Gemini incident triage, HMAC-verified GitHub webhooks, and an OIDC SSO adapter.

### Live Deployment
- **Frontend (Vercel):** https://vibe-shield-theta.vercel.app
- **Backend API (Render Docker):** https://vibeshield-api.onrender.com
- **Health Check:** https://vibeshield-api.onrender.com/api/health
- **Demo Report (no login required):** https://vibe-shield-theta.vercel.app/scans/demo

*(Note: Render Free sleeps after ~15 minutes of inactivity; the first request after idle takes ~50 seconds to wake up.)*

---

## 1. Product Overview

- **Target users:** Solo builders, indie hackers, startup teams, and security reviewers governing AI-generated ("vibe-coded") apps before and after release.
- **Core audit workflow:** Submit a public GitHub URL → validate strictly → stream branch tarball (2 GitHub API requests/scan) → scan prioritized files with Semgrep CE (`shell: false`, isolated temp dir) + check `package.json` / `package-lock.json` / `requirements.txt` against `api.osv.dev` → redact secrets & score 0–100 → evaluate workspace Release Policy Gate → sync into App Registry → optionally generate schema-validated Gemini remediation guidance → export PDF audit report.
- **Control & Runtime Plane:** Authenticated workspace (`admin`, `reviewer`, `builder`) with instant offboarding session revocation, immutable audit logging, Shadow AI discovery, encrypted vaulting, live AI/data proxying, uptime monitoring, and CI/PR tooling.
- **Demo mode:** Clearly labeled fictional sample report (`/scans/demo`) and sample Shadow AI / Vendor Portal templates so visitors can explore safely without scanning a real repository or connecting external corporate logs.

## 2. Problem Statement

AI coding workflows dramatically accelerate delivery, but generated apps frequently ship with exposed API keys, unsafe `eval()` / `Function()` calls, DOM XSS sinks (`innerHTML`, `dangerouslySetInnerHTML`), shell-interpolated `child_process` calls, disabled TLS checks, vulnerable dependencies, and shadow deployments outside IT visibility. VibeShield separates **deterministic rule/policy enforcement** from **AI explanation**, never letting an LLM invent scanner findings or access raw credentials.

## 3. Startup Inspiration — Isomorph

VibeShield is inspired by **[Isomorph](https://isomorph.ai/)**, an Indian enterprise AI governance startup tackling security, governance, and compliance for AI-generated internal apps and agents.

- **Company reference:** https://isomorph.ai/
- **Independence notice:** VibeShield is an original, independent implementation. It does not copy Isomorph's branding, logo, copy, code, or proprietary product.

## 4. Funding Reference (December 3, 2026)

On **December 3, 2026**, *The Economic Times Entrepreneur* reported that Isomorph emerged from stealth after raising **$3.5 million in a seed funding round led by RTP Global** (with participation from TechU Ventures and angel investors) to scale enterprise governance for AI-built apps across Bengaluru, San Francisco, and the US market.

- **Article reference:** https://entrepreneur.economictimes.indiatimes.com/news/funding/isomorph-raises-3-5-million-in-seed-funding-round-led-by-rtp-global/136407601

## 5. Open-Source References & Verified Licenses

| Project | URL | Verified License | Role in VibeShield |
| :--- | :--- | :--- | :--- |
| **Semgrep** (`semgrep/semgrep`) | https://github.com/semgrep/semgrep | **LGPL 2.1** | **Integrated** — core static-analysis CLI engine (`spawn`, `shell: false`) executed against VibeShield's own local rules. |
| **OSV** (`api.osv.dev`) | https://osv.dev/ | **Apache 2.0** (OSV ecosystem) | **Integrated** — live dependency vulnerability lookup (`package.json`, `package-lock.json`, `requirements.txt`) with fixed versions and upgrade commands. |
| **OWASP GenAI LLM Top 10** (`GenAI-Security-Project/GenAI-LLM-Top10`) | https://github.com/GenAI-Security-Project/GenAI-LLM-Top10 | **CC BY-SA 4.0** | **Research Reference** — guides prompt-injection separation, strict JSON schema validation, and sensitive-data minimization around Gemini calls. |

> **Licensing note on Semgrep rules:** While `semgrep/semgrep` is **LGPL 2.1**, Semgrep's maintained registry (`semgrep/semgrep-rules`) uses the **Semgrep Rules License v1.0** restricting competing SaaS usage. VibeShield authors **14 original rules exclusively** in `server/rules/vibeshield.yml` and does not bundle `semgrep-rules`.

---

## 6. Screenshots

### Interactive 3D Hero & Scroll Experience (Landing Page)

| Floating Perimeter (`scroll 0%`) | Locked Emerald Perimeter (`scroll 95%`) |
| :---: | :---: |
| ![VibeShield Hero Initial](docs/screenshots-wide/hero_0.png) | ![VibeShield Hero Locked](docs/screenshots-wide/hero_95.png) |

| Auto-Playing Security Walkthrough | Stacked White Controls Deck |
| :---: | :---: |
| ![VibeShield Walkthrough](docs/screenshots-wide/walkthrough.png) | ![VibeShield Controls Deck](docs/screenshots-wide/controls_white.png) |

| Light App + Terminal Showcase | Dual-Action CTA Band |
| :---: | :---: |
| ![VibeShield Use Case Terminal](docs/screenshots-wide/usecase_terminal.png) | ![VibeShield Bottom CTA Band](docs/screenshots-wide/light_band.png) |

---

### Control Plane & Live Runtime Enforcement

| Control Plane Overview (3D Globe) | App Registry & Review Queue |
| :---: | :---: |
| ![Control Plane Dashboard](docs/screenshots-control-plane/dashboard_cp.png) | ![Apps and Review Queue](docs/screenshots-runtime/apps_runtime.png) |

| Auth-Gated Hosted App Sandbox (`/live/:slug`) | Shadow AI Discovery & Streaming Ingest |
| :---: | :---: |
| ![Live Hosted App Gate](docs/screenshots-runtime/live_app.png) | ![Shadow AI Streaming Ingest](docs/screenshots-runtime/shadow_runtime.png) |

| AES-256-GCM Secrets Vault | AI Gateway, Budgets & Reverse Proxy |
| :---: | :---: |
| ![Secrets Vault](docs/screenshots-control-plane/vault.png) | ![AI Gateway and Proxy](docs/screenshots-runtime/ai_gateway_runtime.png) |

| Data Access & Live SQLite RLS Proxy | Uptime Monitors, Incidents & Webhooks |
| :---: | :---: |
| ![Data Access and RLS Proxy](docs/screenshots-runtime/data_proxy_runtime.png) | ![Monitors and Incidents](docs/screenshots-runtime/monitors.png) |

| Editable Release Gate & 14 Semgrep Rules | Identity, RBAC, OIDC SSO & Audit Trail |
| :---: | :---: |
| ![Policies and Rules](docs/screenshots-control-plane/policies_cp.png) | ![Team RBAC and Audit Trail](docs/screenshots-runtime/team_sso.png) |

---

## 7. Features

### Static Auditing & Remediation
- **Public GitHub tarball scanner:** Streams branch archives using only **2 GitHub REST API calls** per scan (`codeload.github.com` / `api.github.com` SSRF allowlist, 15 MB compressed / 45 MB decompressed zip-bomb limits, 60 files / 128 KB per file / 1 MB cap, zero code execution).
- **14 custom Semgrep CE rules** (`server/rules/vibeshield.yml`) covering AWS keys, private keys, API tokens, passwords, `eval()`, `Function()`, Python `eval`/`exec`, `child_process` shell execution, disabled TLS checks, `innerHTML`, and `dangerouslySetInnerHTML`.
- **OSV.dev dependency CVE scanner** checking `package.json`, `package-lock.json`, and `requirements.txt` for CVEs, fixed versions, and exact `npm install` / `pip install` upgrade commands.
- **Deterministic score (`0–100`):** Starts at `100`, subtracts Critical (`-25`), High (`-15`), Medium (`-8`), Low (`-3`). Never claims zero matches equals "100% secure".
- **Grounded Gemini AI briefing:** Backend-only `@google/genai` with `responseJsonSchema`, strictly locked to scanner-produced finding IDs, receiving redacted excerpts only.
- **Interactive 3D threat console & PDF audit export** (`jsPDF` + `jspdf-autotable`) with severity filtering, search, cards/table toggle, and labeled demo mode.

### Control Plane & Live Runtime Enforcement
1. **Identity, RBAC, Offboarding & Audit Log (`/team`):** `scrypt` password hashing, CSPRNG sessions stored as SHA-256 hashes (TTL expiry), `admin` / `reviewer` / `builder` roles, instant offboarding session revocation (`401` immediately), first-user Admin bootstrap, and append-only `AuditEvent` trail.
2. **Editable Release Policy Gate (`/policies`):** Admins configure `blockOnCritical`, `blockOnHighCves`, `minScoreThreshold`, `requireReviewerApproval`, `defaultAppVisibility`, and `autoArchiveDays` — evaluated automatically on every scan and app onboarding.
3. **App Registry, Review Queue & Patch PRs (`/apps`):** Private-by-default inventory (`Pending Review`, `Approved`, `Blocked`, `Archived`), reviewer approve/block/archive actions, stale-app bulk archival, **GitHub Actions CI gate `.yml` export**, and **auto-patch dependency PR diff generator** (opens real GitHub PRs when `GITHUB_TOKEN` has repo write scope).
4. **Private Auth-Gated Static App Hosting (`/live/:slug`):** Publishes static HTML bundles (including a labeled sample Vendor Portal) inside `<iframe sandbox="allow-scripts">` behind active workspace authentication, role checks, and instant block/archive revocation (`401`/`200`/`403`).
5. **Shadow AI Discovery & Streaming Ingest (`/shadow-ai`):** Local CSV/JSON/text proxy & DNS log parser flagging Replit, Lovable, Bolt, v0, ngrok, LocalTunnel, Supabase, Firebase, Streamlit, Vercel/Netlify/Render previews, and direct LLM APIs — plus `POST /api/shadow/ingest` authenticated by `vs_ing_…` tokens for live streaming updates and one-click onboarding into the Review Queue.
6. **Encrypted Secrets Vault (`/vault`):** **AES-256-GCM** encryption at rest using `VAULT_MASTER_KEY`. Write-only API returns masked fingerprints only (`••••4821`); exports `.env.template` containing key names only.
7. **Live AI Reverse Proxy & Budgets (`/ai-gateway`):** Issues SHA-256-hashed `vs_app_…` keys so external apps route prompts through `POST /api/proxy/llm/chat`. Injects Vault/env Gemini credentials server-side, blocks disallowed models (`403`), enforces monthly workspace & per-app spend caps (`429`), and logs tokens/cost/latency in `AiUsageLog`.
8. **Data Access & Live SQLite RLS Proxy (`/data-access`):** Author IT-approved tables, columns, and row-scope (`tenant_id`) rules, export enforceable **Postgres RLS SQL**, and test live parameterized queries against an embedded **`node:sqlite` sandbox DB** (`orders`, `invoices`, `customers`) enforcing `403 COLUMN_DENIED` and mandatory row scoping.
9. **Uptime Monitors, Incidents & GitHub Webhooks (`/monitors`):** SSRF-safe HTTP health poller (blocks `169.254.169.254` and private RFC1918 IPs), auto-opens incidents on failure, runs Gemini root-cause triage, auto-resolves on recovery, and verifies `POST /api/webhooks/github` via HMAC-SHA256 (`X-Hub-Signature-256`).
10. **Standard OIDC / OAuth SSO Adapter (`/team`):** Authorization Code endpoints (`/api/auth/sso/status`, `/start`, `/callback`) ready for Okta, Entra ID, Google Workspace, or Keycloak.

---

## 8. Application Architecture

```text
vibeshield/
├── client/                       # React 19 + Vite 7 + R3F/Three.js + Recharts + jsPDF
│   ├── src/
│   │   ├── components/
│   │   │   ├── runtime/          # AiProxyPanel, DataProxyTester, ShadowIngestPanel, SsoStatusCard
│   │   │   └── three/            # IsoCubeHero, CyberGlobeScene, ThreatMapScene, ArchitectureScene
│   │   ├── context/              # AuthContext (session + OIDC callback handling)
│   │   ├── layouts/              # MarketingLayout, DashboardLayout (grouped Control Plane nav)
│   │   ├── pages/                # Landing, Dashboard, AppsReview, LiveApp, ShadowAi, Monitors,
│   │   │                         # Policies, Vault, AiGateway, DataAccess, TeamAudit,
│   │   │                         # ScanHistory, ScanResults, About
│   │   ├── services/             # api.js, tokenStorage, demoReport, pdfExport
│   │   └── styles/               # Fluid full-width obsidian/emerald/terracotta design system
│   └── vercel.json               # SPA rewrites + security headers
├── server/                       # Node.js 24 LTS + Express 5 + Mongoose 9 + node:sqlite + Semgrep
│   ├── src/
│   │   ├── config/               # env.js, db.js
│   │   ├── controllers/          # healthController, scanController, authController,
│   │   │                         # governanceController, runtimeController
│   │   ├── middleware/           # auth (RBAC), rateLimiter, validateRequest, errorHandler
│   │   ├── models/               # Scan, User, Session, AuditEvent, PolicyConfig, GovernedApp,
│   │   │                         # VaultSecret, ShadowDiagnostic, AiUsageLog, DataSourcePolicy,
│   │   │                         # AppApiKey, HostedAppBundle, AppMonitor, Incident,
│   │   │                         # IngestToken, WebhookEvent
│   │   ├── routes/               # healthRoutes, scanRoutes, authRoutes, governanceRoutes, runtimeRoutes
│   │   ├── services/             # github, semgrep, gemini, dependency (OSV), policy, shadowAi,
│   │   │                         # aiGateway, llmProxy, dataProxy (SQLite), hostedApp, monitor,
│   │   │                         # patchPr, audit
│   │   └── utils/                # urlValidator, redactor, scoring, cryptoBox, webhookVerify, logger
│   ├── rules/vibeshield.yml      # 14 original Semgrep CE rules
│   ├── tests/                    # 38 node:test unit, security & API tests
│   └── Dockerfile                # Node 24 Slim + isolated Semgrep CE venv (non-root)
├── docs/                         # Captured UI screenshots across design iterations
├── render.yaml                   # Render Docker service blueprint
└── README.md
```

---

## 9. Technology Stack

- **Frontend:** React 19, Vite 7, React Router 7, Three.js / React Three Fiber / `@react-three/drei`, Recharts 3, Lucide React, jsPDF 4 + jspdf-autotable 5, custom fluid CSS design system (`Host Grotesk`, `Inter`, `JetBrains Mono`).
- **Backend:** Node.js 24 LTS (22.13+ compatible), Express 5, Mongoose 9, built-in `node:sqlite`, `node:crypto`, `node:zlib`, Helmet, CORS, express-rate-limit, dotenv.
- **Scanner & Advisories:** Semgrep CE CLI (`child_process.spawn`, `shell: false`) + OSV.dev batch API.
- **Database:** MongoDB Atlas (production) / local `mongod` (dev) + embedded sample SQLite sandbox for Data Proxy demos.
- **AI:** Google Gemini via `@google/genai` (`gemini-3.5-flash-lite`) with strict JSON schema output.

---

## 10. Local Setup & Environment

Prerequisites: **Node.js 22.13+ (24 LTS recommended)**, **MongoDB**, and **Semgrep CLI** (`brew install semgrep` or Docker via `server/Dockerfile`).

```bash
git clone https://github.com/karkichtn/VibeShield.git
cd VibeShield
npm run install:all
cp server/.env.example server/.env
cp client/.env.example client/.env
```

### Environment Variables (`server/.env`)
```env
PORT=5001
MONGODB_URI=mongodb://127.0.0.1:27017/vibeshield
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-3.5-flash-lite
VAULT_MASTER_KEY=generate_a_32_byte_random_hex_key_here
CLIENT_ORIGIN=http://localhost:5173
SEMGREP_PATH=semgrep
NODE_ENV=development

# Optional integrations
GITHUB_TOKEN=
GITHUB_WEBHOOK_SECRET=
OIDC_ISSUER=
OIDC_CLIENT_ID=
OIDC_CLIENT_SECRET=
OIDC_REDIRECT_URI=http://localhost:5001/api/auth/sso/callback
OIDC_POST_LOGIN_URL=http://localhost:5175/team
```

### Frontend (`client/.env`)
```env
VITE_API_URL=http://localhost:5001/api
```

### Run & Test
```bash
# Terminal 1 — Backend API
cd server && npm run dev

# Terminal 2 — Frontend Vite Dev Server
cd client && npm run dev

# Run backend unit, security & API tests (38/38 passing)
cd server && npm test

# Build frontend for production
cd client && npm run build
```

---

## 11. Key API Endpoints

| Group | Method & Path | Purpose |
| :--- | :--- | :--- |
| Health | `GET /api/health` | Instant readiness status (MongoDB, cached Semgrep, Gemini, Vault) |
| Scans | `POST /api/scans`, `GET /api/scans/history`, `GET / DELETE /api/scans/:token`, `POST /api/scans/:token/analyze` | Public GitHub Semgrep + OSV scans, token-isolated history, Gemini analysis |
| Auth & RBAC | `GET /api/auth/bootstrap`, `POST /register`, `/login`, `/logout`, `GET /me`, `/members`, `PATCH /members/:id/role`, `POST /members/:id/revoke`, `GET /audit` | Workspace auth, roles, instant session revocation, immutable audit trail |
| SSO | `GET /api/auth/sso/status`, `/start`, `/callback` | Standard OIDC / OAuth2 Authorization Code flow |
| Policies & Apps | `GET / PATCH /api/policies`, `GET / POST /api/apps`, `PATCH /api/apps/:id`, `POST /api/apps/:id/review`, `POST /api/apps/archive-stale`, `GET /api/apps/:id/export-ci`, `POST /api/apps/:id/patch-pr` | Release gates, review queue, CI gate YAML, dependency patch PRs |
| Hosted Apps | `GET / POST /api/hosted-apps`, `GET /api/hosted-apps/:slug/render` | Auth-gated static HTML sandbox runtime |
| Vault | `GET / POST /api/vault`, `POST /api/vault/:id/rotate`, `DELETE /api/vault/:id`, `GET /api/vault/env-template` | AES-256-GCM write-only secret storage & key-name template |
| Shadow AI | `GET /api/shadow/sample`, `GET /api/shadow`, `POST /api/shadow/analyze`, `POST /api/shadow/:diagId/onboard`, `POST /api/shadow/ingest` | Log upload analyzer & live streaming ingest (`vs_ing_…`) |
| AI Gateway | `GET /api/ai-gateway`, `GET / POST / DELETE /api/ai-gateway/keys`, `POST /api/proxy/llm/chat` | Per-app `vs_app_…` keys, model allowlist, budgets, Vault injection |
| Data Proxy | `GET /api/datasources`, `POST / DELETE /api/datasources`, `GET /api/datasources/:id/rls-sql`, `POST /api/data-proxy/:sourceId/query` | RLS SQL export & live parameterized `node:sqlite` proxy |
| Monitors & Webhooks | `GET / POST /api/monitors`, `POST /api/monitors/:id/check`, `POST /api/incidents/:id/triage`, `/resolve`, `POST /api/webhooks/github` | Uptime polling, Gemini incident triage, HMAC-SHA256 webhooks |

---

## 12. Deployment (MongoDB Atlas + Render + Vercel)

1. **MongoDB Atlas:** Create an M0 cluster, create a database user, allow Render network access, and copy the `mongodb+srv://...` URI (URL-encode special characters like `#` → `%23`).
2. **Render (Backend Docker):** Use [`render.yaml`](render.yaml) & [`server/Dockerfile`](server/Dockerfile) with Root Directory `server`. Set `NODE_ENV=production`, `PORT=10000`, `SEMGREP_PATH=semgrep`, `GEMINI_MODEL=gemini-3.5-flash-lite`, `MONGODB_URI`, `GEMINI_API_KEY`, `VAULT_MASTER_KEY`, and `CLIENT_ORIGIN` (no trailing slash). Health Check Path: `/api/health` (cached Semgrep check responds in milliseconds).
3. **Vercel (Frontend Vite):** Import `client` as a single project (uses [`client/vercel.json`](client/vercel.json)) and set `VITE_API_URL=https://<render-service>.onrender.com/api`.
4. **Bootstrap Admin:** Open `/team` on your live Vercel URL and register the very first account — it is automatically assigned **Admin**.

---

## 13. Limitations (Honest Scope)

- Scans **public** GitHub repositories only (private repo OAuth not yet implemented).
- Scan cap: **60 files / 128 KB per file / 1 MB total**; static analysis produces false positives and is not a substitute for manual security review or penetration testing.
- **Not simulated:** VibeShield does **not** provision VMs/VPCs inside customer AWS/GCP/Azure accounts, does **not** run arbitrary untrusted backend containers locally, and does **not** run screen-driving agents over legacy ERPs without APIs.
- The live Data Proxy runs against an **embedded sample SQLite sandbox** (`orders`, `invoices`, `customers`) for safe demonstration; Postgres RLS SQL export applies the same rules to your production database.
- Auto-opening GitHub PRs, verifying GitHub webhooks, and corporate SSO require setting `GITHUB_TOKEN`, `GITHUB_WEBHOOK_SECRET`, and `OIDC_*` in `server/.env` / Render.
- On Render Free (512 MB RAM / 0.1 CPU), services sleep when idle and large repo Semgrep scans may hit free-tier memory limits.

## 14. Future Improvements

- GitHub App / OAuth integration for private repositories and inline PR check annotations.
- Live external PostgreSQL / MySQL connection pooling inside the Data Proxy.
- Containerized cloud deployment runners (AWS ECS / Cloud Run / Kubernetes) with KMS-backed secret injection.
- Automated SARIF export alongside PDF reports.
- Background job queue (BullMQ / Queues) with real-time WebSocket scan progress.
