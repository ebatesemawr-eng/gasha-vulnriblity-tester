<div align="center">
  <img src="gasha-frontend/public/logo.webp" alt="GASHA logo" width="112" height="112" />
  <h1>GASHA</h1>
  <p><strong>Web Security Assessment &amp; Vulnerability Monitoring</strong></p>
  <p>Scan authorized web applications, review actionable findings, and track security activity.</p>
</div>

---

GASHA is a web security assessment platform built with React, Vite, Node.js serverless functions, and Firebase. It provides a workspace for running scans, reviewing findings, exporting reports, and monitoring account activity.

> **Authorized use only:** Scan systems you own or have explicit permission to assess. Unauthorized security testing may be illegal and can disrupt services.

## Features

- Run quick security checks or full vulnerability scans against an authorized target.
- Analyze source files or public GitHub repositories with the optional Semgrep code scanner.
- Review scan status, severity summaries, evidence, affected URLs, and remediation guidance.
- Save signed-in users’ scan history to Firestore and review account activity in the administrator dashboard.
- Export scan reports as HTML or PDF.
- Use the vulnerability learning lab, security news feed, and optional AI security assistant.
- Switch between light and dark appearance, and English and Amharic.

GASHA supports security review; it is not a substitute for a qualified penetration test. Findings may be incomplete or produce false positives, so verify them independently.

## Technology

| Area | Technology |
| --- | --- |
| Frontend | React, Vite, JavaScript, CSS |
| API | Node.js serverless functions for Vercel |
| Identity and data | Firebase Authentication and Cloud Firestore |
| AI assistance | Firebase AI Logic (optional) |
| Source scanning | Semgrep CLI service (optional) |
| Optional scanning backend | PHP and OWASP ZAP integration in `Backend/backend/` |

## Requirements

- Node.js 20.19+ or 22.12+, with npm
- Python 3.10+, Semgrep CLI, FastAPI, and Uvicorn for local code scanning, or Docker Compose
- Vercel CLI for local Vercel functions
- PHP, Composer, and OWASP ZAP only if you use the optional PHP/ZAP backend

## Run locally

From the repository root, install dependencies and create local environment files:

```bash
npm install
npm install --prefix gasha-frontend
cp .env.example .env
cp gasha-frontend/.env.example gasha-frontend/.env
```

Add the Firebase client settings to `gasha-frontend/.env` if you want sign-in or AI features. Add server-only Firebase Admin credentials to the repository-root `.env` if you need local admin data or Firestore scan-history sync. Restart the development server after changing environment values.

Start the frontend:

```bash
npm run dev
```

Open the URL printed by Vite, normally `http://localhost:5173`. The root Vite setup serves the local `/api/admin` and `/api/scan/history` handlers. For the remaining Vercel API functions, run `vercel dev` from the repository root with the Vercel CLI installed.

Create a production frontend build with:

```bash
npm run build
```

Vite does not start the optional PHP/ZAP backend. Configure and run that service separately if you use it.

## Firebase configuration

### Frontend settings

Set these values in `gasha-frontend/.env`:

```dotenv
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_APP_ID=
VITE_FIREBASE_APPCHECK_SITE_KEY=
VITE_FIREBASE_AI_MODEL=
```

Vite includes `VITE_` values in the browser bundle. Do not place service-account credentials, private keys, or other server secrets in frontend variables. Restrict Firebase API keys in Firebase/Google Cloud settings.

### Server credentials and administrator access

The admin and scan-history APIs use Firebase Admin credentials. For local development, configure one of these options in the repository-root `.env`:

```dotenv
FIREBASE_SERVICE_ACCOUNT_JSON_FILE=/absolute/path/to/service-account.json
```

Alternatively, provide the service-account JSON in `FIREBASE_SERVICE_ACCOUNT_JSON`. Keep the service-account file and value private. For Vercel, configure `FIREBASE_SERVICE_ACCOUNT_JSON` as a server environment variable; do not prefix it with `VITE_`.

Administrator access requires both an allowlisted sign-in email and the Firebase custom claim `admin: true`. After creating the Firebase user, grant and verify the claim with:

```bash
FIREBASE_SERVICE_ACCOUNT_FILE=/absolute/path/to/service-account.json node scripts/set-admin-claim.js
```

The script only grants claims to its approved administrator list. Publish `firestore.rules` to the Firebase project to enforce the matching user and administrator access rules.

### Scan history

Signed-in scan history is stored under `users/{uid}/scans`. Existing history saved only in a browser is synced when that same account next opens the app in that browser. History on another device cannot be read by the administrator dashboard until that account opens the app there and syncs it.

## Deploy to Vercel

The repository-root Vercel configuration builds `gasha-frontend/` and serves the serverless functions from the root `api/` directory. Use the repository root as the Vercel Root Directory, configure the required frontend Firebase variables and server-only `FIREBASE_SERVICE_ACCOUNT_JSON`, then deploy.

If you set the Vercel Root Directory to `gasha-frontend/`, use the matching API handlers in `gasha-frontend/api/` and configure that project’s environment variables there. Redeploy after changing Vercel environment variables.

The PHP/ZAP service is separate from Vercel. Configure a reachable backend if you use that integration.

## Source code scanning with Semgrep

The dashboard's **Code Scanner** page scans selected source files or a public GitHub repository using the Semgrep service. Start the service and frontend from the repository root with `./start.sh`; this starts Semgrep with Docker Compose when available, or uses an installed Semgrep CLI and Python environment. To run the service separately with Docker Compose:

```bash
docker compose up --build semgrep
npm run dev
```

Without Docker Compose, install Semgrep and the service dependencies, then run the API in one terminal:

```bash
python3 -m pip install -r semgrep-service/requirements.txt
cd semgrep-service
SEMGREP_SEND_METRICS=off python3 -m uvicorn app:app --host 127.0.0.1 --port 8010
```

Run `npm run dev` from the repository root in another terminal. The Vite server proxies `/api/semgrep` to `http://127.0.0.1:8010`. Check `http://127.0.0.1:8010/health` if scans cannot reach the service.

Scans accept up to 100 supported source files and 1 MB of source. Individual files larger than 256 KB are skipped. Repository scans use the public repository's default branch; private repositories and branch selection are not supported. The Semgrep service applies the `p/security-audit` ruleset. Selected source is sent to the scanner for the duration of the scan and removed from its temporary workspace afterward.

For deployments, run `semgrep-service` as a private service and configure the server-side `SEMGREP_SERVICE_URL` for the API proxy. If connecting a static frontend directly to the service, set `VITE_SEMGREP_API_URL` and allow the frontend origin in `SEMGREP_CORS_ORIGINS`. Store any `SEMGREP_APP_TOKEN` as a service secret; never place it in a `VITE_` variable or frontend code.

## Scan and support interface

Website and code scans show live progress while the scan is running. The AI assistant opens from the floating icon-only **Message** button.

## Repository layout

```text
.
├── api/                    # Vercel API handlers
├── Backend/backend/        # Optional PHP and OWASP ZAP integration
├── docs/                   # Project guides and PDFs
├── gasha-frontend/
│   ├── public/             # GASHA logo and static assets
│   └── src/                # React UI, auth, scanning, and reports
├── semgrep-service/        # Optional Semgrep API service
├── scripts/                # Firebase administrator setup utilities
├── start.sh                # Local development startup helper
├── docker-compose.yml      # Optional Semgrep service container
├── firestore.rules         # Firestore access rules
├── package.json            # Root development and build scripts
├── vercel.json             # Vercel build and routing configuration
└── README.md
```
