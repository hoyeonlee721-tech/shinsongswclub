import { FIREBASE_CONFIG, isFirebaseConfigured } from './config.js?v=2';

const FIREBASE_APP_CDN =
  'https://www.gstatic.com/firebasejs/11.1.0/firebase-app.js';
const FIREBASE_AUTH_CDN =
  'https://www.gstatic.com/firebasejs/11.1.0/firebase-auth.js';

let firebaseModulesPromise = null;
let authInstance = null;
let currentUser = null;

async function ensureAuthInitialized() {
  if (!isFirebaseConfigured()) {
    return null;
  }
  if (authInstance) {
    return authInstance;
  }

  if (!firebaseModulesPromise) {
    firebaseModulesPromise = Promise.all([
      import(FIREBASE_APP_CDN),
      import(FIREBASE_AUTH_CDN),
    ]);
  }

  const [appMod, authMod] = await firebaseModulesPromise;
  const app =
    appMod.getApps().length > 0
      ? appMod.getApp()
      : appMod.initializeApp(FIREBASE_CONFIG);

  authInstance = authMod.getAuth(app);
  return authInstance;
}

export async function initFirebaseAuth(onUserChanged) {
  if (!isFirebaseConfigured()) {
    onUserChanged?.(null, null);
    return { configured: false };
  }

  const [, authMod] = await (firebaseModulesPromise ||
    (firebaseModulesPromise = Promise.all([
      import(FIREBASE_APP_CDN),
      import(FIREBASE_AUTH_CDN),
    ])));
  const auth = await ensureAuthInitialized();

  authMod.onIdTokenChanged(auth, async (user) => {
    currentUser = user;
    if (user) {
      const idToken = await user.getIdToken();
      onUserChanged?.(user, idToken);
    } else {
      onUserChanged?.(null, null);
    }
  });

  return { configured: true };
}

export async function signInWithGoogle() {
  if (!isFirebaseConfigured()) {
    throw new Error('FIREBASE_NOT_CONFIGURED');
  }

  const auth = await ensureAuthInitialized();
  const [, authMod] = await firebaseModulesPromise;
  const provider = new authMod.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });

  const cred = await authMod.signInWithPopup(auth, provider);
  currentUser = cred.user;
  const idToken = await cred.user.getIdToken(true);
  return { user: cred.user, idToken };
}

export async function signOutGoogle() {
  if (!authInstance) return;
  const [, authMod] = await firebaseModulesPromise;
  await authMod.signOut(authInstance);
  currentUser = null;
}

export async function getCurrentIdToken(forceRefresh = false) {
  if (!currentUser) return null;
  return currentUser.getIdToken(forceRefresh);
}
