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

The frontend's scan requests use the `/api` routes in the repository root. Running only the Vite development server does not start the PHP/ZAP service. For local PHP/ZAP scans, configure OWASP ZAP and the PHP backend separately; see `Backend/backend/` and `start.sh` for the current development setup.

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

## License

No license file is currently included. Add a `LICENSE` file before describing this project as open source under a specific license.
