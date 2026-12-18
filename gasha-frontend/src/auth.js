import { initializeApp } from 'firebase/app';
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check';
import {
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  sendPasswordResetEmail,
  deleteUser,
  signOut,
  GoogleAuthProvider,
  FacebookAuthProvider,
} from 'firebase/auth';
import {
  initializeFirestore,
  doc,
  getDoc,
  setDoc,
  deleteDoc,
  serverTimestamp,
} from 'firebase/firestore';

const e = (typeof import.meta !== 'undefined' && import.meta.env) || {};
const cfg = {
  apiKey: e.VITE_FIREBASE_API_KEY,
  authDomain: e.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: e.VITE_FIREBASE_PROJECT_ID,
  appId: e.VITE_FIREBASE_APP_ID,
};

export const configured = Boolean(cfg.apiKey && cfg.authDomain && cfg.projectId && cfg.appId);
export const app = configured ? initializeApp(cfg) : null;
const appCheckSiteKey = e.VITE_FIREBASE_APPCHECK_SITE_KEY;
let initializedAppCheck = null;
if (app && e.DEV && typeof self !== 'undefined') {
  // Local development uses Firebase's debug token instead of browser
  // attestation. Register the token printed in the browser console under
  // Firebase Console → App Check → Apps → Manage debug tokens.
  self.FIREBASE_APPCHECK_DEBUG_TOKEN = true;
  initializedAppCheck = initializeAppCheck(app, {
    // Debug mode intercepts token generation; this placeholder is never used
    // for attestation. A real site key is still required in production.
    provider: new ReCaptchaEnterpriseProvider(appCheckSiteKey || 'local-development'),
    isTokenAutoRefreshEnabled: true,
  });
} else if (app && appCheckSiteKey) {
  initializedAppCheck = initializeAppCheck(app, {
    provider: new ReCaptchaEnterpriseProvider(appCheckSiteKey),
    isTokenAutoRefreshEnabled: true,
  });
}
export const appCheck = initializedAppCheck;
export const auth = app ? getAuth(app) : null;
export const db = app
  ? initializeFirestore(app, { experimentalAutoDetectLongPolling: true })
  : null;

const SYNTHETIC_DOMAIN = 'users.gasha.local';
const VALID_SEX = new Set(['male', 'female']);

const make = {
  google: () => new GoogleAuthProvider(),
  facebook: () => new FacebookAuthProvider(),
};

const subscribers = new Set();
let registerInProgress = false;
let latestAuthUser = null;
let authInitialized = !auth;

function createAuthError(code, message, rawCode = '') {
  const err = new Error(message || code);
  err.code = code;
  if (rawCode) err.rawCode = rawCode;
  return err;
}

function toSyntheticAuthEmail(usernameKey) {
  return `${usernameKey}@${SYNTHETIC_DOMAIN}`;
}

function isSyntheticAuthEmail(email = '') {
  return email.toLowerCase().endsWith(`@${SYNTHETIC_DOMAIN}`);
}

function mapFirebaseError(err) {
  const code = err?.code || '';
  switch (code) {
    case 'auth/invalid-email':
      return createAuthError('errInvalidEmail', 'Please enter a valid email address.', code);
    case 'auth/email-already-in-use':
      return createAuthError('errEmailInUse', 'An account with this email already exists.', code);
    case 'auth/weak-password':
      return createAuthError('errWeakPass', 'Password should be at least 8 characters long.', code);
    case 'auth/user-not-found':
      return createAuthError('errAccountNotFound', 'No account found with that email. Create an account to continue.', code);
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return createAuthError('errInvalidCred', 'Invalid username/email or password.', code);
    case 'auth/too-many-requests':
      return createAuthError('errTooMany', 'Too many attempts. Please wait a moment and try again.', code);
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return createAuthError('errPopupClosed', 'Sign-in window was closed before completing.', code);
    case 'auth/account-exists-with-different-credential':
      return createAuthError('errDiffCred', 'An account already exists with this email using a different sign-in method.', code);
    case 'auth/unauthorized-domain':
      return createAuthError('errDomain', 'This domain is not yet authorized in Firebase Authentication.', code);
    case 'auth/operation-not-allowed':
      return createAuthError('errOpNotAllowed', 'Enable Email/Password sign-in in Firebase Authentication Console.', code);
    case 'permission-denied':
    case 'firestore/permission-denied':
      return createAuthError(
        'errFirestoreDenied',
        'Firestore permission denied. Publish the users/usernames rules in Firebase Console → Firestore → Rules.',
        code
      );
    case 'not-found':
    case 'firestore/not-found':
    case 'unavailable':
    case 'firestore/unavailable':
    case 'failed-precondition':
    case 'firestore/failed-precondition':
      return createAuthError(
        'errFirestoreUnavailable',
        err?.message || 'Cloud Firestore database is unavailable or not yet created in Firebase Console.',
        code
      );
    default:
      if (err?.code && err.code.startsWith('err')) return err;
      return createAuthError('authFail', err?.message || 'Authentication failed. Please try again.', code);
  }
}

async function emitUser(u, profileOverride = null) {
  if (!u) {
    latestAuthUser = null;
    subscribers.forEach((cb) => cb(null));
    return;
  }
  let profile = profileOverride ? { ...profileOverride } : null;
  if (db) {
    try {
      const profileSnap = await getDoc(doc(db, 'users', u.uid));
      if (profileSnap.exists()) {
        profile = { ...(profile || {}), ...profileSnap.data() };
      }
    } catch (err) {
      console.warn('[GASHA] Could not load Firestore user profile:', err?.code || err?.message);
    }
  }
  const resolved = profile
    ? Object.assign(Object.create(Object.getPrototypeOf(u)), u, {
        username: profile.username || '',
        fullName: profile.fullName || u.displayName || '',
        sex: profile.sex || '',
      })
    : u;
  latestAuthUser = resolved;
  subscribers.forEach((cb) => cb(resolved));
}

if (auth) {
  onAuthStateChanged(auth, async (u) => {
    if (registerInProgress) return;
    // Publish Firebase's resolved auth state immediately. Profile hydration
    // can take a network round trip, so it must not delay the initial page.
    authInitialized = true;
    latestAuthUser = u || null;
    subscribers.forEach((cb) => cb(latestAuthUser));
    await emitUser(u);
  });
}

async function resolveAccountByUsername(username) {
  if (!db) throw createAuthError('authSetup', 'Firebase is not configured.');
  const usernameKey = username.trim().toLowerCase();
  const snap = await getDoc(doc(db, 'usernames', usernameKey));
  if (!snap.exists()) {
    throw createAuthError('errUsernameNotFound', 'No account found with that username.');
  }
  const data = snap.data() || {};
  const authEmail = data.authEmail || data.email;
  if (!authEmail) {
    throw createAuthError('errUsernameNotFound', 'No account found with that username.');
  }
  return {
    authEmail,
    recoveryEmail: data.email && !isSyntheticAuthEmail(data.email) ? data.email : null,
  };
}

export const watch = (cb) => {
  subscribers.add(cb);
  // Do not report a logged-out state until Firebase has restored persisted
  // credentials; otherwise protected routes briefly render the login screen.
  if (authInitialized) cb(latestAuthUser);
  return () => {
    subscribers.delete(cb);
  };
};

export const signIn = async (k) => {
  if (!auth || !make[k]) {
    throw createAuthError('authSetup', 'Sign-in is not configured.');
  }
  try {
    const res = await signInWithPopup(auth, make[k]());
    if (db && res?.user) {
      try {
        await setDoc(
          doc(db, 'users', res.user.uid),
          {
            uid: res.user.uid,
            fullName: res.user.displayName || '',
            email: (res.user.email || '').toLowerCase(),
            provider: k,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      } catch (fsErr) {
        console.error('[GASHA Firestore] Failed saving social user profile:', fsErr);
      }
    }
    return res;
  } catch (err) {
    throw mapFirebaseError(err);
  }
};

export const registerAccount = async ({
  fullName = '',
  username = '',
  sex = '',
  email = '',
  password = '',
}) => {
  if (!auth || !db) {
    throw createAuthError('authSetup', 'Firebase Authentication and Firestore are not configured.');
  }

  const cleanName = fullName.trim();
  const cleanUsername = username.trim();
  const usernameKey = cleanUsername.toLowerCase();
  const cleanSex = sex.trim().toLowerCase();
  const cleanEmail = email.trim().toLowerCase();

  if (!/^[a-zA-Z0-9_.-]{3,24}$/.test(cleanUsername)) {
    throw createAuthError('errBadUsername', 'Username must be 3-24 characters (letters, numbers, ., _, -).');
  }
  if (!VALID_SEX.has(cleanSex)) {
    throw createAuthError('errMissingSex', 'Please select your sex.');
  }
  if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw createAuthError('errInvalidEmail', 'Please enter a valid email address.');
  }
  if (password.length < 8) {
    throw createAuthError('errWeakPass', 'Password must be at least 8 characters long.');
  }

  // Check username uniqueness before creating the Firebase Auth user when readable.
  try {
    const existing = await getDoc(doc(db, 'usernames', usernameKey));
    if (existing.exists()) {
      throw createAuthError('errUsernameTaken', 'That username is already taken.');
    }
  } catch (preErr) {
    if (preErr?.code === 'errUsernameTaken') throw preErr;
  }

  const authEmail = cleanEmail || toSyntheticAuthEmail(usernameKey);

  // Hold auth state broadcast until both Auth and Firestore writes succeed,
  // so Firestore errors stay visible in AuthForm instead of redirecting prematurely.
  registerInProgress = true;
  let cred = null;

  try {
    try {
      cred = await createUserWithEmailAndPassword(auth, authEmail, password);
    } catch (err) {
      if (!cleanEmail && err?.code === 'auth/email-already-in-use') {
        throw createAuthError('errUsernameTaken', 'That username is already taken.');
      }
      throw mapFirebaseError(err);
    }

    const displayName = cleanName || cleanUsername;
    try {
      await updateProfile(cred.user, { displayName });
    } catch (profileErr) {}

    // Ensure the fresh Firebase Auth ID token is ready for Firestore security rules.
    try {
      await cred.user.getIdToken(true);
    } catch (tokenErr) {}

    const usernameDoc = {
      uid: cred.user.uid,
      username: cleanUsername,
      authEmail,
      email: cleanEmail || null,
      createdAt: serverTimestamp(),
    };

    const userDoc = {
      uid: cred.user.uid,
      fullName: cleanName,
      username: cleanUsername,
      sex: cleanSex,
      email: cleanEmail || null,
      authEmail,
      hasRealEmail: Boolean(cleanEmail),
      provider: 'password',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    let wroteUsername = false;
    await setDoc(doc(db, 'usernames', usernameKey), usernameDoc);
    wroteUsername = true;
    try {
      await setDoc(doc(db, 'users', cred.user.uid), userDoc);
    } catch (userDocErr) {
      if (wroteUsername) {
        try {
          await deleteDoc(doc(db, 'usernames', usernameKey));
        } catch (cleanupErr) {}
      }
      throw userDocErr;
    }

    registerInProgress = false;
    await emitUser(cred.user, {
      username: cleanUsername,
      fullName: cleanName,
      sex: cleanSex,
    });
    return { user: cred.user };
  } catch (fsErr) {
    console.error('[GASHA Firestore] Account save failed:', fsErr);
    if (cred?.user) {
      try {
        await deleteUser(cred.user);
      } catch (rollbackErr) {
        console.warn('[GASHA] Rollback deleteUser failed:', rollbackErr);
      }
    }
    registerInProgress = false;
    await emitUser(auth.currentUser);
    throw mapFirebaseError(fsErr);
  }
};

export const loginWithCredentials = async ({ identifier = '', password = '' }) => {
  if (!auth || !db) {
    throw createAuthError('authSetup', 'Firebase Authentication and Firestore are not configured.');
  }

  const raw = identifier.trim();
  if (!raw || !password) {
    throw createAuthError('errMissingFields', 'Please enter your username or email and password.');
  }

  const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw);
  let targetAuthEmail = isEmail ? raw.toLowerCase() : null;

  if (!isEmail) {
    try {
      const resolved = await resolveAccountByUsername(raw);
      targetAuthEmail = resolved.authEmail;
    } catch (err) {
      throw mapFirebaseError(err);
    }
  }

  try {
    const cred = await signInWithEmailAndPassword(auth, targetAuthEmail, password);
    return { user: cred.user };
  } catch (err) {
    throw mapFirebaseError(err);
  }
};

export const resetPassword = async (identifier = '') => {
  if (!auth || !db) {
    throw createAuthError('authSetup', 'Firebase Authentication and Firestore are not configured.');
  }

  const raw = identifier.trim();
  if (!raw) {
    throw createAuthError('errInvalidEmail', 'Please enter your email address or username.');
  }

  const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw);
  let targetEmail = isEmail ? raw.toLowerCase() : null;

  if (!isEmail) {
    try {
      const resolved = await resolveAccountByUsername(raw);
      if (!resolved.recoveryEmail) {
        throw createAuthError(
          'errNoRecoveryEmail',
          'This username was registered without an email address, so reset links cannot be sent.'
        );
      }
      targetEmail = resolved.recoveryEmail;
    } catch (err) {
      throw mapFirebaseError(err);
    }
  }

  try {
    await sendPasswordResetEmail(auth, targetEmail);
    return targetEmail;
  } catch (err) {
    throw mapFirebaseError(err);
  }
};

export const logOut = () => (auth ? signOut(auth) : Promise.resolve());
