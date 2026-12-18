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

## Run the app locally

From the repository root:

```bash
npm install
npm install --prefix gasha-frontend
cp .env.example .env
cp gasha-frontend/.env.example gasha-frontend/.env
```

Fill in the Firebase values in `gasha-frontend/.env` if you want Firebase sign-in or AI support. You can leave them empty when you do not need those features. Restart Vite after changing environment values.

Start the development server from the repository root:

```bash
npm run dev
```

Open the URL printed by Vite (normally `http://localhost:5173`). The Vite development server also routes `/api/admin` to the existing admin handler. To load real admin data, provide valid Firebase Admin credentials in the root `.env` as described below. The other Vercel API routes still require `vercel dev` to run locally.

To create a production build:

```bash
npm run build
```

The frontend's scan requests use the `/api` routes in the repository root. Running Vite alone does not start those routes or the PHP/ZAP service. For local API functions, run `vercel dev` with the Vercel CLI installed. For local PHP/ZAP scans, configure OWASP ZAP and the PHP backend separately; see `Backend/backend/` and `start.sh` for the current development setup.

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

The admin API also needs Firebase Admin credentials, which must stay on the server. For local Vite development, set `FIREBASE_SERVICE_ACCOUNT_JSON_FILE` in the repository-root `.env` to the path of a valid service-account JSON file, or set `FIREBASE_SERVICE_ACCOUNT_JSON` to the service-account JSON value. The file referenced by the current local environment must exist. For Vercel, add `FIREBASE_SERVICE_ACCOUNT_JSON` as a server environment variable in the project settings; do not use a `VITE_` prefix. Redeploy after changing Vercel environment variables.

The allowlisted email only controls whether the admin page is shown. The signed-in Firebase user must also have the `admin: true` custom claim for API access. After ensuring the user exists in Firebase Authentication, grant the claim with `FIREBASE_SERVICE_ACCOUNT_FILE=/absolute/path/to/service-account.json node scripts/set-admin-claim.js` from the repository root. The script only grants claims to its approved email list.

Completed scans are saved to `users/{uid}/scans` through the authenticated `/api/scan/history` function, so the admin dashboard can count scans from every account. Existing browser-only scan history is uploaded when that same account next opens the app; history stored only in a different device's browser cannot be read by the admin page until that account opens the app there.

## Deploy

The repository includes Vercel configuration for serving the frontend and `/api` serverless functions. The selected Vercel Root Directory must include the `/api/admin` function: the repository root has `api/admin.js`, and a project rooted at `gasha-frontend` has `gasha-frontend/api/admin.js`. Set `FIREBASE_SERVICE_ACCOUNT_JSON` in that Vercel project's server environment before deploying. The PHP/ZAP service is a separate backend and is not started by the Vercel frontend deployment; configure a reachable backend if you intend to use that scan path.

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
