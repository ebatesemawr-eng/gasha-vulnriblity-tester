const fs = require('node:fs');
const { cert, initializeApp } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');

const APPROVED_ADMINS = new Set([
  'ebatesemawr@gmail.com',
  'kekegkoo@gmail.com',
  'gamtagamuse@gmail.com',
]);

async function main() {
  const credentialPath = process.env.FIREBASE_SERVICE_ACCOUNT_FILE
    || process.env.FIREBASE_SERVICE_ACCOUNT_JSON_FILE;
  if (!credentialPath) {
    throw new Error('Set FIREBASE_SERVICE_ACCOUNT_FILE to the service-account JSON file path.');
  }

  const requested = process.argv.slice(2).length
    ? process.argv.slice(2).map((email) => email.trim().toLowerCase())
    : [...APPROVED_ADMINS];
  const emails = [...new Set(requested)];
  const rejected = emails.filter((email) => !APPROVED_ADMINS.has(email));
  if (rejected.length) {
    throw new Error(`Refusing non-approved administrator email(s): ${rejected.join(', ')}`);
  }

  const serviceAccount = JSON.parse(fs.readFileSync(credentialPath, 'utf8'));
  initializeApp({ credential: cert(serviceAccount) });
  const auth = getAuth();

  let failed = false;
  for (const email of emails) {
    try {
      const user = await auth.getUserByEmail(email);
      if (user.customClaims?.admin !== true) {
        await auth.setCustomUserClaims(user.uid, { ...user.customClaims, admin: true });
      }
      const verified = await auth.getUser(user.uid);
      if (verified.customClaims?.admin !== true) {
        throw new Error('Claim verification failed.');
      }
      console.log(`Admin claim verified: ${email}`);
    } catch (error) {
      failed = true;
      console.error(`Could not grant admin claim to ${email}: ${error.code || error.message}`);
    }
  }

  if (failed) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
