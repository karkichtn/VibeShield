# VibeShield

> **Build with AI. Scan before you ship.**

VibeShield is a full-stack, AI-powered application security auditing platform built for developers shipping modern and AI-assisted applications. Users submit a public GitHub repository URL, scan its bounded source code deterministically with **Semgrep CLI** using VibeShield's own original rules, and receive structured **Gemini AI** explanations and remediation guidance backed by redacted evidence only.

---

## 1. Product Overview

- **Target users:** Solo builders, indie hackers, startup teams, and developers reviewing public repositories before deployment.
- **Core workflow:** Validate public GitHub URL → fetch source/config blobs via GitHub REST API → scan in an isolated temporary directory with Semgrep → redact detected secrets & compute deterministic 0–100 score → persist report behind a random 256-bit access token → optionally generate structured Gemini remediation guidance → export a PDF audit report.
- **Demo mode:** Includes a clearly labeled fictional sample report (`/scans/demo`) so visitors can explore the dashboard, filtering, charts, AI remediation layout, and PDF export without scanning a real repository.

## 2. Problem Statement

AI coding workflows dramatically accelerate feature delivery, but generated prototypes frequently ship with exposed API keys, unsafe `eval()` / `Function()` calls, unescaped HTML sinks (`innerHTML`, `dangerouslySetInnerHTML`), shell-interpolated `child_process` calls, and disabled TLS verification. Developers need a fast, transparent pre-ship security check that separates deterministic rule detection from AI explanation instead of letting an LLM hallucinate security audits.

## 3. Startup Inspiration — Isomorph

VibeShield is inspired by **[Isomorph](https://isomorph.ai/)**, an Indian enterprise AI governance startup tackling the security, governance, and compliance challenges introduced by AI-generated ("vibe-coded") internal applications and agents.

- **Company reference:** https://isomorph.ai/
- **Independence notice:** VibeShield is an original, independent implementation. It does not copy Isomorph's branding, UI, code, or proprietary product.

## 4. Funding Reference (December 3, 2026)

On **December 3, 2026**, *The Economic Times Entrepreneur* reported that Isomorph emerged from stealth after raising **$3.5 million in a seed funding round led by RTP Global** (with participation from TechU Ventures and angel investors) to scale enterprise governance for AI-built apps across Bengaluru, San Francisco, and the US market.

- **Article reference:** https://entrepreneur.economictimes.indiatimes.com/news/funding/isomorph-raises-3-5-million-in-seed-funding-round-led-by-rtp-global/136407601

## 5. Open-Source References & Verified Licenses

| Project | URL | Verified License | Role in VibeShield |
| :--- | :--- | :--- | :--- |
| **Semgrep** (`semgrep/semgrep`) | https://github.com/semgrep/semgrep | **LGPL 2.1** (GNU Lesser General Public License v2.1) | **Integrated** — invoked as the core static-analysis CLI engine (`shell: false`) against VibeShield's own local rules. |
| **OWASP GenAI LLM Top 10** (`GenAI-Security-Project/GenAI-LLM-Top10`) | https://github.com/GenAI-Security-Project/GenAI-LLM-Top10 | **CC BY-SA 4.0** (Creative Commons Attribution-ShareAlike 4.0) | **Research Reference** — informs prompt-injection separation, strict JSON schema validation, and sensitive-data minimization around Gemini API calls. |

> **Important licensing note on Semgrep rules:** While the `semgrep/semgrep` engine is licensed under **LGPL 2.1**, Semgrep's maintained rule registry (`semgrep/semgrep-rules`) uses a separate license (**Semgrep Rules License v1.0**) that restricts competing commercial SaaS usage. VibeShield therefore authors **original rules exclusively** in `server/rules/vibeshield.yml` and does not bundle `semgrep-rules`.

## 6. Features

- **Landing page** with repository URL submission, feature overview, 4-step workflow, open-source references, and interactive demo preview.
- **Security Dashboard** with overview KPIs (Total Scans, Critical Findings, High-Risk Findings, Average Score), live engine readiness telemetry, Recharts vulnerability distribution chart, recent scans table, and Quick Scan modal.
- **Scan Results Page** displaying repository metadata, branch, scan date, files scanned, radial score gauge (`/100`), severity counters, severity filter chips, search filter, expandable findings cards with redacted evidence, Gemini AI remediation panel, and PDF export.
- **Scan History Page** listing only reports unlocked by the browser's locally stored 256-bit access tokens (never exposes a public list of all users' scans) with delete support.
- **About & Methodology Page** detailing startup inspiration, open-source licenses, security guardrails, and scoring formula.
- **PDF Audit Export** generated via `jsPDF` + `jspdf-autotable`, containing repository info, score, severity distribution, findings table, AI guidance (when generated), demo watermark (for demo report), and disclaimer.
- **Honest Health & Fallback States:** If Semgrep CLI is missing, scans return HTTP `503 SEMGREP_UNAVAILABLE` rather than faking results. If `GEMINI_API_KEY` is missing or quota is exceeded, deterministic scanner explanations remain available with a clear fallback banner.

## 7. Application Architecture

```text
vibeshield/
├── client/                  # React 19 + Vite + React Router + Recharts + Lucide + jsPDF
│   ├── src/
│   │   ├── components/      # Reusable UI cards, gauges, charts, finding cards, scan form
│   │   ├── layouts/         # MarketingLayout and DashboardLayout (sidebar + status indicator)
│   │   ├── pages/           # Landing, Dashboard, ScanResults, ScanHistory, About
│   │   ├── hooks/           # useScanHistory
│   │   ├── services/        # API client, local tokenStorage, demoReport, pdfExport
│   │   ├── styles/          # Custom CSS design tokens & responsive stylesheets
│   │   └── utils/           # Client URL validation and formatting helpers
│   └── .env.example
├── server/                  # Node.js 22+ + Express 5 + Mongoose + Semgrep CLI + @google/genai
│   ├── src/
│   │   ├── config/          # Env loader & MongoDB connection manager
│   │   ├── controllers/     # healthController, scanController
│   │   ├── middleware/      # Helmet/CORS, rate limiters, request validators, errorHandler
│   │   ├── models/          # Scan Mongoose schema (stores hashed access tokens, no repo files)
│   │   ├── routes/          # /api/health, /api/scans
│   │   ├── services/        # githubService, semgrepService, geminiService
│   │   └── utils/           # urlValidator, redactor, scoring, logger, AppError
│   ├── rules/
│   │   └── vibeshield.yml   # Original local Semgrep detection rules
│   ├── tests/               # node:test unit & API integration tests
│   ├── Dockerfile           # Node 22 + isolated Python venv Semgrep CE image
│   └── .env.example
├── package.json
├── README.md
└── .gitignore
```

```text
User Browser ──(HTTPS/JSON)──> Express API ──(GitHub REST API)──> Public Repo Blobs
     │                              │                                   │
     │                              ▼                                   ▼
     │                     Isolated Temp Dir ──(spawn, shell:false)──> Semgrep CLI
     │                              │                                   │
     │                              ▼                                   ▼
     │                  Placeholder Filter + Redactor + Score     Temp Dir Deleted
     │                              │
     │                              ▼
     │                    MongoDB (hashed token)
     │                              │
     └──────(on demand)──> POST /analyze ──(redacted excerpts only)──> Gemini (@google/genai)
```

## 8. Technology Stack

- **Frontend:** React 19, Vite 7, JavaScript (ESM), React Router 7, Recharts 3, Lucide React, jsPDF 4 + jspdf-autotable 5, custom CSS design system.
- **Backend:** Node.js 22+, Express 5, Mongoose 9, Helmet, CORS, express-rate-limit, dotenv.
- **Scanner:** Semgrep Community Edition CLI (`child_process.spawn` with `shell: false`).
- **Database:** MongoDB Atlas (or local `mongod` for development).
- **AI:** Google Gemini via the official `@google/genai` SDK using `responseMimeType: "application/json"` and `responseJsonSchema`.

## 9. AI Integration Details

- All Gemini calls run strictly on the backend (`server/src/services/geminiService.js`). `GEMINI_API_KEY` is never exposed to frontend code.
- Only **sanitized finding metadata and redacted code excerpts** are transmitted — never raw secrets or full repository contents.
- System instructions explicitly require Gemini to treat repository excerpts as untrusted data and explain only the supplied `findingId` entries.
- Responses are validated against the exact set of scanner-produced finding IDs; any invented/unknown ID is stripped, string lengths are clamped, and illustrative code examples pass through the redactor again.
- Results are cached on the MongoDB `Scan` document; re-analysis is explicit via `{ force: true }`.
- Scans with zero findings skip the Gemini call and return an honest deterministic reminder.

## 10. Security Scanning Methodology

### URL Validation & Ingestion Guardrails
- Accepts only `https://github.com/<owner>/<repo>` (strips optional trailing `/` and `.git`).
- Rejects `http://`, localhost, IP addresses, credentials in URLs, custom ports, query strings, fragments, and reserved GitHub paths.
- Verifies `private === false` via official GitHub REST API, then downloads the branch archive (`GET /repos/{owner}/{repo}/tarball/{ref}`) — **only 2 GitHub REST API requests per scan** instead of one request per file, preventing unauthenticated rate-limit exhaustion.
- Redirects during archive download are strictly constrained to `https://codeload.github.com` and `https://api.github.com` (SSRF guard), with a **15 MB compressed / 45 MB decompressed** safety ceiling against zip bombs.
- Parses the archive safely in pure Node.js (`node:zlib`), skipping symlinks, hardlinks, special files, binary content, `node_modules`, `vendor`, `.git`, `dist`, `build`, lockfiles, and minified bundles.
- MVP limits: **60 prioritized files max**, **128 KB per file**, **1 MB total source content**.
- Path-traversal check guarantees every written file resolves strictly inside the temporary directory.
- Temporary directories are always removed inside `finally`.

### Detection Rules (`server/rules/vibeshield.yml`)
- Hardcoded AWS access key IDs & secret access key assignments (`Critical`)
- Exposed private cryptographic keys (`Critical`)
- Unsafe `child_process` shell execution (`exec`, `execSync`, `shell: true`) (`Critical`)
- Hardcoded third-party API keys & service tokens (`High`)
- Hardcoded passwords, JWT/session/client secrets, and auth tokens (`High`)
- Unsafe `eval()` / Python `eval()` & `exec()` (`High`)
- Dynamic `Function()` constructor (`High`)
- Disabled TLS verification (`rejectUnauthorized: false`, `NODE_TLS_REJECT_UNAUTHORIZED=0`, Python `verify=False`, `ssl._create_unverified_context`) (`High`)
- Unsafe DOM injection sinks (`innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`) (`Medium`)
- React `dangerouslySetInnerHTML` (`Medium`)

### Deterministic Security Score
Starts at **100**, subtracts:
- Critical: `-25`
- High: `-15`
- Medium: `-8`
- Low: `-3`

Clamped to **[0, 100]**. Zero rule matches displays **"No Rule Matches"**, never "100% secure".

## 11. Installation Instructions

Prerequisites:
- Node.js 22+
- MongoDB (local `mongod` or a MongoDB Atlas cluster URI)
- Semgrep CLI (for live scans): `brew install semgrep` or `pipx install semgrep` (or run backend via `server/Dockerfile`)

```bash
# From the vibeshield/ directory:
npm run install:all
```

Or separately:

```bash
cd server && npm install
cd ../client && npm install
```

## 12. Environment Setup

Copy the example environment files and populate your values:

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

**Backend (`server/.env`):**
```env
PORT=5001
MONGODB_URI=mongodb://127.0.0.1:27017/vibeshield
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-3.5-flash-lite
GITHUB_TOKEN=optional_github_pat_for_higher_rate_limits
CLIENT_ORIGIN=http://localhost:5173
SEMGREP_PATH=semgrep
NODE_ENV=development
```

**Frontend (`client/.env`):**
```env
VITE_API_URL=http://localhost:5001/api
```

### Run Locally

```bash
# Terminal 1 — Backend API
cd vibeshield/server && npm run dev

# Terminal 2 — Frontend Vite Dev Server
cd vibeshield/client && npm run dev

# Run backend unit & API tests
cd vibeshield/server && npm test

# Build frontend for production
cd vibeshield/client && npm run build
```

### API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Service readiness (MongoDB, Semgrep CLI, Gemini key status) |
| `POST` | `/api/scans` | Validate repo URL, fetch blobs, run Semgrep, store sanitized report |
| `GET` | `/api/scans/history` | Fetch reports matching `X-VibeShield-Tokens` header (max 50) |
| `GET` | `/api/scans/:accessToken` | Fetch a single saved report by its 64-hex access token |
| `POST` | `/api/scans/:accessToken/analyze` | Run (or return cached) Gemini AI structured analysis |
| `DELETE` | `/api/scans/:accessToken` | Delete a saved report by its access token |

## 13. Screenshots

Real captures from the running VibeShield application (with `OWASP/NodeGoat` real scan + Gemini AI analysis):

### Landing Page
![VibeShield Landing Page](docs/screenshots/landing.png)

### Security Dashboard (Live Engine Status)
![VibeShield Security Dashboard](docs/screenshots/dashboard.png)

### Scan Results & Gemini AI Security Briefing (`OWASP/NodeGoat`)
![VibeShield Scan Results](docs/screenshots/scan-results.png)

### Scan History (Browser-Linked Token Isolation)
![VibeShield Scan History](docs/screenshots/history.png)

## 14. Deployment Instructions (Vercel + Render + MongoDB Atlas)

### 1. Database — MongoDB Atlas
1. Create a free M0 cluster on [MongoDB Atlas](https://www.mongodb.com/atlas).
2. Create a database user with read/write access limited to the `vibeshield` database.
3. Configure Network Access (restrict appropriately or allow Render's outbound IPs).
4. Copy the `mongodb+srv://...` connection string for `MONGODB_URI`.

### 2. Backend — Render (Docker Blueprint)
VibeShield includes both [`server/Dockerfile`](server/Dockerfile) (Node.js 22 Slim + Semgrep CE in an isolated Python virtualenv running as a non-root user) and [`render.yaml`](render.yaml) (Render Blueprint with `/api/health` health check).

1. Push the repository to GitHub (confirming `server/.env` is excluded).
2. In Render, choose **New → Blueprint** and select this repository (or manually create a **Web Service** using **Docker** with Root Directory `server`).
3. Set the required secret environment variables in Render (`sync: false` in `render.yaml`):
   - `MONGODB_URI` = your MongoDB Atlas SRV string
   - `GEMINI_API_KEY` = your Google AI Studio Gemini API key
   - `GITHUB_TOKEN` = optional fine-grained public-repo read token (raises GitHub rate limit from 60 to 5,000 req/hr)
   - `CLIENT_ORIGIN` = your deployed Vercel URL (e.g. `https://vibeshield.vercel.app`, no trailing slash required — normalized automatically)
4. Deploy and confirm `https://<your-render-service>.onrender.com/api/health` reports:
   - `"database": { "connected": true }`
   - `"semgrep": { "available": true }`
   - `"ai": { "configured": true }`

### 3. Frontend — Vercel
VibeShield includes [`client/vercel.json`](client/vercel.json) with React Router SPA rewrites and security response headers (`nosniff`, `DENY`, `Referrer-Policy`, `Permissions-Policy`).

1. Import the repository into Vercel with **Root Directory** set to `client`.
2. Add the environment variable:
   - `VITE_API_URL` = `https://<your-render-service>.onrender.com/api`
3. Deploy. Copy the live Vercel URL back into Render's `CLIENT_ORIGIN` variable and trigger a Render redeploy/restart so CORS permits the frontend origin.

### Local Docker Check
```bash
cd vibeshield/server
docker build -t vibeshield-api .
docker run -p 5001:5001 --env-file .env vibeshield-api
```

## 15. Limitations

- Scans **public** GitHub repositories only (no private OAuth repo access yet).
- MVP scan cap: 60 files / 128 KB per file / 1 MB total source content.
- Static analysis produces false positives and cannot detect runtime vulnerabilities, broken business logic, IAM misconfigurations, or vulnerable third-party dependencies (SCA).
- Not a substitute for manual security review or penetration testing.
- Browser-local access tokens mean clearing `localStorage` disconnects your browser from past scan history (though direct saved report URLs still work until deleted).

## 16. Future Improvements

- GitHub App / OAuth integration for private repositories and PR check annotations.
- Dependency vulnerability auditing (OSV / npm audit / pip-audit) and SBOM export.
- Asynchronous scan job queue with WebSocket/SSE live progress updates.
- Authenticated team workspaces with RBAC and CI/CD webhook triggers.
- Custom rule policy management and false-positive suppression baselines.
- Automated SARIF export alongside PDF reports.
