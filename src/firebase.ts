// Firebase (Google sign-in + Firestore) is used when the VITE_FIREBASE_* settings exist.
// Without them Lifolio keeps everything on this device, as before.
import { initializeApp } from "firebase/app";
import { browserPopupRedirectResolver, GoogleAuthProvider, indexedDBLocalPersistence, initializeAuth, type Auth } from "firebase/auth";
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, type Firestore } from "firebase/firestore";

const env = import.meta.env;
function onSite() {
  if (typeof location === "undefined" || env.VITE_FIREBASE_AUTH_ON_SITE === "0") return false;
  return location.protocol === "https:" && !/^(localhost|127\.|\[::1\])/.test(location.hostname);
}
const config = {
  apiKey: env.VITE_FIREBASE_API_KEY as string | undefined,
  // sign-in runs through this site's own /__/auth (vercel.json forwards it), which iPhone home-screen apps need
  authDomain: (onSite() ? location.host : env.VITE_FIREBASE_AUTH_DOMAIN) as string | undefined,
  projectId: env.VITE_FIREBASE_PROJECT_ID as string | undefined,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined,
  appId: env.VITE_FIREBASE_APP_ID as string | undefined,
};
export const hasFirebase = !!(config.apiKey && config.projectId && config.appId);

let auth: Auth | undefined, fs: Firestore | undefined;
if (hasFirebase) {
  const app = initializeApp(config);
  auth = initializeAuth(app, { persistence: indexedDBLocalPersistence, popupRedirectResolver: browserPopupRedirectResolver });
  fs = initializeFirestore(app, { ignoreUndefinedProperties: true, localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
}
export { auth, fs };
export const google = new GoogleAuthProvider();
