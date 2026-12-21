import type { FirebaseApp } from 'firebase/app';
import type { Auth } from 'firebase/auth';
import type { Firestore } from 'firebase/firestore';

export interface FirebaseServices {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
}

function readEnv(key: string): string {
  try {
    const meta = import.meta as unknown as { env?: Record<string, string | undefined> };
    const value = meta?.env?.[key];
    return typeof value === 'string' ? value.trim() : '';
  } catch {
    return '';
  }
}

const firebaseConfig = {
  apiKey: readEnv('VITE_FIREBASE_API_KEY'),
  authDomain: readEnv('VITE_FIREBASE_AUTH_DOMAIN'),
  projectId: readEnv('VITE_FIREBASE_PROJECT_ID'),
  storageBucket: readEnv('VITE_FIREBASE_STORAGE_BUCKET'),
  messagingSenderId: readEnv('VITE_FIREBASE_MESSAGING_SENDER_ID'),
  appId: readEnv('VITE_FIREBASE_APP_ID'),
};

const databaseId = readEnv('VITE_FIREBASE_DATABASE_ID') || '(default)';

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.authDomain &&
    firebaseConfig.projectId &&
    firebaseConfig.appId
);

let cachedServices: FirebaseServices | null = null;
let initPromise: Promise<FirebaseServices | null> | null = null;
let lastInitError: string | null = null;

export function getFirebaseInitError(): string | null {
  return lastInitError;
}

/**
 * Lazily loads the Firebase SDK only when environment variables are configured.
 * This keeps the initial page load lightweight and prevents Firebase initialization
 * errors from ever blocking or blanking the main website.
 */
export async function getFirebaseServices(): Promise<FirebaseServices | null> {
  if (!isFirebaseConfigured) return null;
  if (cachedServices) return cachedServices;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    try {
      const [{ initializeApp, getApps, getApp }, { getAuth }, { getFirestore }] = await Promise.all([
        import('firebase/app'),
        import('firebase/auth'),
        import('firebase/firestore'),
      ]);

      const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
      const auth = getAuth(app);
      const db =
        databaseId && databaseId !== '(default)'
          ? getFirestore(app, databaseId)
          : getFirestore(app);

      lastInitError = null;
      cachedServices = { app, auth, db };
      return cachedServices;
    } catch (err) {
      lastInitError =
        err instanceof Error
          ? err.message
          : 'Firebase could not initialize in this browser environment.';
      console.error('[Firebase Init]', err);
      initPromise = null;
      return null;
    }
  })();

  return initPromise;
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  uid: string | null;
  emailVerified: boolean;
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): FirestoreErrorInfo {
  const user = cachedServices?.auth.currentUser ?? null;
  const info: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    uid: user?.uid ?? null,
    emailVerified: Boolean(user?.emailVerified),
  };
  console.error('[Firestore]', info);
  return info;
}

export function getAuthErrorMessage(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code)
      : '';

  switch (code) {
    case 'auth/invalid-email':
      return 'Please enter a valid email address (for example, name@gmail.com).';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password. Please double-check your details and try again.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in or resetting your password.';
    case 'auth/weak-password':
      return 'Password is too weak. Use at least 8 characters including letters and numbers.';
    case 'auth/user-disabled':
      return 'This account has been disabled by the administrator.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a few minutes before trying again.';
    case 'auth/network-request-failed':
      return 'Network error. Please check your internet connection and try again.';
    case 'auth/unauthorized-domain':
      return 'This domain is not authorized in Firebase Console. Add your domain under Authentication → Settings → Authorized domains.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not enabled yet. Enable it in Firebase Console → Authentication → Sign-in method.';
    case 'auth/missing-password':
      return 'Please enter your password.';
    default:
      return error instanceof Error
        ? error.message
        : 'Authentication request failed. Please try again.';
  }
}
