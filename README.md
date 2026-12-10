# GASHA Vulnerability Scanner

GASHA is a web application for running web security checks and reviewing findings. It includes a React interface, scan API handlers for Vercel, and a PHP integration for running scans through OWASP ZAP.

> **Use only on systems you own or have explicit permission to assess.** Scanning third-party systems without authorization may be illegal and can disrupt service.

## What it does

- Checks web responses for common security issues, including missing or weak security headers and exposed server information.
- Runs scans through the hosted API flow and displays scan status and findings.
- Presents findings with severity, evidence, and remediation guidance.
- Saves scan history in the browser and provides report export tools.
- Includes a vulnerability learning lab, security news view, and optional Firebase sign-in and AI support.

GASHA is an aid to security review, not a replacement for a qualified penetration test. Findings can be incomplete or produce false positives; verify them independently.

## Technology

- React and Vite frontend (`gasha-frontend/`)
- Node.js serverless API routes (`api/`)
- Optional PHP API and OWASP ZAP integration (`Backend/backend/`)
- Firebase Authentication and Firebase AI Logic (optional)

## Requirements

- Node.js 18 or newer and npm
- Python 3.10 or newer, Git, Semgrep CLI, FastAPI, and Uvicorn for local code scanning
- Docker with the Compose plugin as an alternative way to run the Semgrep scanner
- PHP and Composer only if using the PHP/ZAP backend
- OWASP ZAP for the local PHP/ZAP scanning setup

## Run the frontend locally

From the repository root:

```bash
npm install --prefix gasha-frontend
cp gasha-frontend/.env.example gasha-frontend/.env
```

Fill in the Firebase values in `gasha-frontend/.env` if you want Firebase sign-in or AI support. You can leave them empty when you do not need those features. Restart Vite after changing environment values.

Start the development server:

```bash
npm run dev
```

Open the URL printed by Vite (normally `http://localhost:5173`). To create a production build:

```bash
npm run build
```

Running only the Vite development server does not start the scanner services. For the full local setup, run `./start.sh` from the repository root; it starts Semgrep, the frontend, and the PHP/ZAP services. The script starts Semgrep with Docker Compose when available, or uses the local Python environment as a fallback. For PHP/ZAP scans, configure OWASP ZAP and the PHP backend as described under `Backend/backend/`.

## Environment configuration

The frontend reads Firebase settings from `gasha-frontend/.env`:

```dotenv
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_APP_ID=
VITE_FIREBASE_APPCHECK_SITE_KEY=
VITE_FIREBASE_AI_MODEL=
```

Vite embeds `VITE_` values in the browser bundle, so do not put private server credentials or secrets in these variables. Restrict Firebase API keys in Firebase/Google Cloud settings. Keep local `.env` files out of commits; commit the placeholder `.env.example` instead.

## Deploy

The repository includes Vercel configuration for serving the frontend and `/api` serverless functions. Import the repository into Vercel, set the project environment variables there, and deploy. The PHP/ZAP service is a separate backend and is not started by the Vercel frontend deployment; configure a reachable backend if you intend to use that scan path.

## Repository layout

```text
.
├── api/                    # Serverless scan, news, and breach API handlers
├── Backend/backend/        # PHP API and OWASP ZAP service
├── gasha-frontend/         # React/Vite application
│   ├── public/             # Images and other static assets
│   └── src/                # UI, authentication, scan client, and reports
├── package.json            # Root convenience scripts
├── start.sh                # Local development startup helper
└── README.md
```

# Source code scanning with Semgrep

The Code Scanner dashboard page uses the Semgrep CLI in a small service. The `start.sh` helper starts it automatically. To start the scanner and frontend in separate terminals, use Docker Compose when the Compose plugin is installed:

```sh
docker compose up --build semgrep
npm run dev
```

If Docker Compose is unavailable, install the Semgrep CLI and the Python dependencies, then run the scanner API directly:

```sh
python3 -m pip install -r semgrep-service/requirements.txt
cd semgrep-service
SEMGREP_SEND_METRICS=off python3 -m uvicorn app:app --host 127.0.0.1 --port 8010
```

In a second terminal, run `npm run dev` from the repository root. The Vite development server proxies `/api/semgrep` to `http://127.0.0.1:8010`.

The local API health check is `http://127.0.0.1:8010/health`. If a scan returns an HTTP 502, check that this endpoint responds and inspect `/tmp/gasha-semgrep.log` when using the local Python fallback.

Open the dashboard, choose **Code Scanner**, then upload source files or enter a public GitHub repository URL. Repository scans use the default branch and support up to 100 source files and 1 MB of source; large repositories are limited to the first supported files that fit those caps. Private repositories and branch selection are not supported. The scanner applies Semgrep's `p/security-audit` ruleset and displays findings, severity totals, a severity pie chart, and a chart of the most common rules. Uploaded scans accept at most 100 files and 1 MB of source; files larger than 256 KB are skipped in the picker.

To use a Semgrep AppSec token, set `SEMGREP_APP_TOKEN` as a secret on the scanner service. For local Docker Compose, export it in the shell before starting the service. The scanner passes it only to the Semgrep CLI and enables `--pro` when present. Never put the token in a `VITE_` variable or frontend code. If a token was pasted into chat or committed, revoke it and create a replacement before configuring the service.

For deployments, run `semgrep-service` as a private service and set the server-side `SEMGREP_SERVICE_URL` to its host or `/api/semgrep` endpoint in the frontend's serverless environment. The `/api/semgrep` function proxies scan requests to that service. For a static frontend without the proxy, set `VITE_SEMGREP_API_URL` to the service host or endpoint and allow the frontend origin in `SEMGREP_CORS_ORIGINS`. Source files selected for scanning are uploaded to the service for the duration of the scan and deleted from its temporary workspace afterward.

The scanner container listens on the platform-provided `PORT` when set (default `8010` for local Docker Compose). After deployment, confirm `https://YOUR-SCANNER-HOST/health` returns `{"ok":true,"scanner":"semgrep"}` before trying a scan.

## Scan and support interface

The website scan view shows live scan progress with a falling green matrix background. The Code Scanner uses the same matrix style while Semgrep is running. Matrix animation is limited to active scan views. The AI assistant opens from the floating **Chat with AI** button; on phones, it collapses to a compact chat launcher.

## License

No license file is currently included. Add a `LICENSE` file before describing this project as open source under a specific license.
