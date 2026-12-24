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
| Optional scanning backend | PHP and OWASP ZAP integration in `Backend/backend/` |
| Project PDF generator | PHP and FPDF in `docs/` (documentation only) |

## Requirements

- Node.js 20.19+ or 22.12+, with npm
- Vercel CLI for local Vercel functions
- PHP and Composer only if you regenerate the project PDFs or use the optional PHP/ZAP backend
- OWASP ZAP only if you use the optional PHP/ZAP backend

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

### Regenerate the project PDFs

The documentation-only PDF generator is separate from the website build and deployment. To regenerate the two PDFs in `docs/`, run:

PHP must have the `iconv`, `gd`, and `zlib` extensions enabled.

```bash
cd docs
composer install
php create_pdfs.php
```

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

## Scan and support interface

Website scans show live progress while the scan is running. The AI assistant opens from the floating icon-only **Message** button.

### Verify a domain before scanning

Sign in, enter the exact hostname you plan to scan, and create a challenge. Verify it with the displayed TXT record or a text file served at the displayed URL path by the target website. For website-file verification, place the file in the target site's public web root and deploy it before checking the proof. Setup challenges expire after five hours. Verified hostnames stay valid for 30 days while their proof remains available; select an active hostname in the verified-sites list to fill the scan target. The list shows its expiry date. Verify `example.com` and `www.example.com` separately if you plan to scan both. Local, private, and IP-address targets are blocked.

The main Node.js API verifies Firebase ID tokens and checks the user's saved domain ownership proof. If you run the optional PHP/OWASP ZAP backend, set `FIREBASE_WEB_API_KEY` in that backend's environment; local use can read `VITE_FIREBASE_API_KEY` from `gasha-frontend/.env`. The PHP API also requires the signed-in user's selected DNS TXT or website-file proof for scan, status, result, and stop requests.

## Repository layout

```text
.
├── api/                    # Vercel API handlers
├── Backend/backend/        # Optional PHP and OWASP ZAP integration
├── docs/                   # PHP PDF generator, project guides, and PDFs
├── gasha-frontend/
│   ├── public/             # GASHA logo and static assets
│   └── src/                # React UI, auth, scanning, and reports
├── scripts/                # Firebase administrator setup utilities
├── start.sh                # Local development startup helper
├── firestore.rules         # Firestore access rules
├── package.json            # Root development and build scripts
├── vercel.json             # Vercel build and routing configuration
└── README.md
```
