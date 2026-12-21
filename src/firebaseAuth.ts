import type { User } from 'firebase/auth';
import {
  OperationType,
  getAuthErrorMessage,
  getFirebaseInitError,
  getFirebaseServices,
  handleFirestoreError,
  isFirebaseConfigured,
} from './firebase';
import type { InquiryStatus } from './types';

export interface FirebaseUserProfile {
  uid: string;
  displayName: string;
  email: string;
  phone: string;
  company: string;
  role: 'customer';
  emailVerified: boolean;
  isAdmin: boolean;
}

export interface FirestoreInquiry {
  id: string;
  name: string;
  email: string;
  service: string;
  timeline: string;
  message: string;
  status: InquiryStatus;
  ownerId: string;
  createdAt: string;
}

export interface AuthStateSnapshot {
  configured: boolean;
  ready: boolean;
  user: User | null;
  profile: FirebaseUserProfile | null;
  error?: string;
}

export interface AuthActionResult {
  ok: boolean;
  code?: 'unverified' | 'not-configured' | 'error';
  message: string;
}

async function loadFirebaseRuntime() {
  if (!isFirebaseConfigured) return null;
  const services = await getFirebaseServices();
  if (!services) return null;

  const [authMod, fsMod] = await Promise.all([
    import('firebase/auth'),
    import('firebase/firestore'),
  ]);

  return { ...services, authMod, fsMod };
}

function getActionCodeSettings() {
  const baseUrl = `${window.location.origin}${window.location.pathname}`;
  return {
    url: baseUrl,
    handleCodeInApp: false,
  };
}

function formatTimestamp(ts: unknown): string {
  if (
    ts &&
    typeof ts === 'object' &&
    'toDate' in ts &&
    typeof (ts as { toDate: () => Date }).toDate === 'function'
  ) {
    return (ts as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof ts === 'string') return ts;
  return new Date().toISOString();
}

export async function loadUserProfile(user: User): Promise<FirebaseUserProfile | null> {
  const rt = await loadFirebaseRuntime();
  if (!rt || !user.emailVerified) return null;

  const { db, fsMod } = rt;

  let isAdmin = false;
  try {
    const adminSnap = await fsMod.getDoc(fsMod.doc(db, 'admins', user.uid));
    isAdmin = adminSnap.exists();
  } catch {
    isAdmin = false;
  }

  let profile: FirebaseUserProfile = {
    uid: user.uid,
    displayName: user.displayName || user.email?.split('@')[0] || 'Client',
    email: user.email || '',
    phone: '',
    company: '',
    role: 'customer',
    emailVerified: user.emailVerified,
    isAdmin,
  };

  try {
    const userRef = fsMod.doc(db, 'users', user.uid);
    const snap = await fsMod.getDoc(userRef);
    if (snap.exists()) {
      const data = snap.data();
      profile = {
        uid: user.uid,
        displayName: String(data.displayName || profile.displayName),
        email: String(data.email || profile.email),
        phone: String(data.phone || ''),
        company: String(data.company || ''),
        role: 'customer',
        emailVerified: true,
        isAdmin,
      };
      if (data.emailVerified !== true) {
        await fsMod
          .updateDoc(userRef, {
            emailVerified: true,
            updatedAt: fsMod.serverTimestamp(),
          })
          .catch((err) => handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`));
      }
    } else {
      await fsMod
        .setDoc(userRef, {
          uid: user.uid,
          displayName: profile.displayName.slice(0, 100),
          email: profile.email.slice(0, 160),
          phone: '',
          company: '',
          role: 'customer',
          emailVerified: true,
          createdAt: fsMod.serverTimestamp(),
          updatedAt: fsMod.serverTimestamp(),
        })
        .catch((err) => handleFirestoreError(err, OperationType.CREATE, `users/${user.uid}`));
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `users/${user.uid}`);
  }

  return profile;
}

export function subscribeAuthState(listener: (snapshot: AuthStateSnapshot) => void): () => void {
  if (!isFirebaseConfigured) {
    listener({ configured: false, ready: true, user: null, profile: null });
    return () => {};
  }

  let cancelled = false;
  let unsub: (() => void) | null = null;

  void (async () => {
    try {
      const rt = await loadFirebaseRuntime();
      if (cancelled) return;
      if (!rt) {
        listener({
          configured: true,
          ready: true,
          user: null,
          profile: null,
          error:
            getFirebaseInitError() ||
            'Could not initialize Firebase authentication. Please verify your environment variables and browser storage settings.',
        });
        return;
      }

      unsub = rt.authMod.onAuthStateChanged(rt.auth, async (user) => {
        if (cancelled) return;
        if (!user) {
          listener({ configured: true, ready: true, user: null, profile: null });
          return;
        }

        try {
          await rt.authMod.reload(user);
        } catch {
          // Proceed with cached user state if reload temporarily fails
        }

        // Never keep unverified accounts signed into protected dashboards
        if (!user.emailVerified) {
          await rt.authMod.signOut(rt.auth).catch(() => {});
          if (!cancelled) {
            listener({ configured: true, ready: true, user: null, profile: null });
          }
          return;
        }

        const profile = await loadUserProfile(user);
        if (!cancelled) {
          listener({ configured: true, ready: true, user, profile });
        }
      });
    } catch (err) {
      if (!cancelled) {
        listener({
          configured: true,
          ready: true,
          user: null,
          profile: null,
          error: getAuthErrorMessage(err),
        });
      }
    }
  })();

  return () => {
    cancelled = true;
    unsub?.();
  };
}

export async function registerWithEmail(input: {
  displayName: string;
  email: string;
  password: string;
}): Promise<AuthActionResult> {
  const rt = await loadFirebaseRuntime();
  if (!rt) {
    return {
      ok: false,
      code: 'not-configured',
      message: isFirebaseConfigured
        ? getFirebaseInitError() || 'Firebase failed to initialize. Check your configuration.'
        : 'Firebase is not configured yet. Add your free Spark plan VITE_FIREBASE_* environment variables first.',
    };
  }

  const name = input.displayName.trim();
  const email = input.email.trim().toLowerCase();
  const password = input.password;

  if (name.length < 2 || name.length > 100) {
    return { ok: false, code: 'error', message: 'Please enter your full name (2–100 characters).' };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return {
      ok: false,
      code: 'error',
      message: 'Please enter a valid email address (such as your Gmail address).',
    };
  }
  if (password.length < 8) {
    return { ok: false, code: 'error', message: 'Password must be at least 8 characters long.' };
  }

  try {
    const cred = await rt.authMod.createUserWithEmailAndPassword(rt.auth, email, password);
    await rt.authMod.updateProfile(cred.user, { displayName: name });

    // Create strict customer profile (ordinary users can never become admin).
    await rt.fsMod.setDoc(rt.fsMod.doc(rt.db, 'users', cred.user.uid), {
      uid: cred.user.uid,
      displayName: name,
      email,
      phone: '',
      company: '',
      role: 'customer',
      emailVerified: false,
      createdAt: rt.fsMod.serverTimestamp(),
      updatedAt: rt.fsMod.serverTimestamp(),
    });

    // Send real Firebase verification email and only report success once resolved.
    await rt.authMod.sendEmailVerification(cred.user, getActionCodeSettings());

    // Immediately sign out so unverified account is NOT activated yet.
    await rt.authMod.signOut(rt.auth);

    return {
      ok: true,
      message: `Account created and Firebase confirmed a verification email was sent to ${email}. Open your inbox (or Spam folder), click the link, then sign in.`,
    };
  } catch (err) {
    if (rt.auth.currentUser) {
      await rt.authMod.signOut(rt.auth).catch(() => {});
    }
    return { ok: false, code: 'error', message: getAuthErrorMessage(err) };
  }
}

export async function loginWithEmail(email: string, password: string): Promise<AuthActionResult> {
  const rt = await loadFirebaseRuntime();
  if (!rt) {
    return {
      ok: false,
      code: 'not-configured',
      message: isFirebaseConfigured
        ? getFirebaseInitError() || 'Firebase failed to initialize. Check your configuration.'
        : 'Firebase is not configured yet. Add your free Spark plan VITE_FIREBASE_* environment variables first.',
    };
  }

  const trimmedEmail = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
    return { ok: false, code: 'error', message: 'Please enter a valid email address.' };
  }
  if (!password) {
    return { ok: false, code: 'error', message: 'Please enter your password.' };
  }

  try {
    const cred = await rt.authMod.signInWithEmailAndPassword(rt.auth, trimmedEmail, password);
    await rt.authMod.reload(cred.user);

    if (!cred.user.emailVerified) {
      await rt.authMod.signOut(rt.auth);
      return {
        ok: false,
        code: 'unverified',
        message:
          'Your email is not verified yet. Open the link Firebase sent to your Gmail inbox (check Spam too), or use Resend Verification Email below.',
      };
    }

    return {
      ok: true,
      message: 'Email verified. Signed in successfully.',
    };
  } catch (err) {
    return { ok: false, code: 'error', message: getAuthErrorMessage(err) };
  }
}

export async function resendVerificationEmail(
  email: string,
  password: string
): Promise<AuthActionResult> {
  const rt = await loadFirebaseRuntime();
  if (!rt) {
    return {
      ok: false,
      code: 'not-configured',
      message: 'Firebase is not configured yet.',
    };
  }

  const trimmedEmail = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail) || !password) {
    return {
      ok: false,
      code: 'error',
      message:
        'Enter your registered email and password first so Firebase can resend the verification link.',
    };
  }

  try {
    const cred = await rt.authMod.signInWithEmailAndPassword(rt.auth, trimmedEmail, password);
    await rt.authMod.reload(cred.user);

    if (cred.user.emailVerified) {
      return {
        ok: true,
        message: 'Your email is already verified! You are now signed in.',
      };
    }

    await rt.authMod.sendEmailVerification(cred.user, getActionCodeSettings());
    await rt.authMod.signOut(rt.auth);

    return {
      ok: true,
      message: `Firebase confirmed a new verification email was sent to ${trimmedEmail}. Check your inbox and Spam folder.`,
    };
  } catch (err) {
    if (rt.auth.currentUser && !rt.auth.currentUser.emailVerified) {
      await rt.authMod.signOut(rt.auth).catch(() => {});
    }
    return { ok: false, code: 'error', message: getAuthErrorMessage(err) };
  }
}

export async function sendResetEmail(email: string): Promise<AuthActionResult> {
  const rt = await loadFirebaseRuntime();
  if (!rt) {
    return {
      ok: false,
      code: 'not-configured',
      message: 'Firebase is not configured yet.',
    };
  }

  const trimmedEmail = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
    return { ok: false, code: 'error', message: 'Please enter a valid email address.' };
  }

  try {
    await rt.authMod.sendPasswordResetEmail(rt.auth, trimmedEmail, getActionCodeSettings());
    return {
      ok: true,
      message: `Firebase confirmed a password reset email request for ${trimmedEmail}. If that account exists, check your inbox and Spam folder.`,
    };
  } catch (err) {
    return { ok: false, code: 'error', message: getAuthErrorMessage(err) };
  }
}

export async function logoutUser(): Promise<void> {
  const rt = await loadFirebaseRuntime();
  if (!rt) return;
  await rt.authMod.signOut(rt.auth);
}

export async function updateCustomerAccountProfile(input: {
  displayName: string;
  phone: string;
  company: string;
}): Promise<AuthActionResult> {
  const rt = await loadFirebaseRuntime();
  const user = rt?.auth.currentUser;
  if (!rt || !user || !user.emailVerified) {
    return { ok: false, code: 'error', message: 'Sign in with a verified email first.' };
  }

  const displayName = input.displayName.trim().slice(0, 100);
  if (displayName.length < 2) {
    return { ok: false, code: 'error', message: 'Name must be at least 2 characters.' };
  }

  try {
    await rt.authMod.updateProfile(user, { displayName });
    await rt.fsMod.updateDoc(rt.fsMod.doc(rt.db, 'users', user.uid), {
      displayName,
      phone: input.phone.trim().slice(0, 40),
      company: input.company.trim().slice(0, 120),
      emailVerified: true,
      updatedAt: rt.fsMod.serverTimestamp(),
    });
    return { ok: true, message: 'Profile saved to Firestore.' };
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
    return { ok: false, code: 'error', message: 'Could not update profile in Firestore.' };
  }
}

/* ============================================================================
   Firestore Contact Form Inquiries (Public Create, Protected Read/Manage)
   ============================================================================ */
export async function submitInquiryToFirestore(input: {
  name: string;
  email: string;
  service: string;
  timeline: string;
  message: string;
}): Promise<{ saved: boolean; error?: string }> {
  const rt = await loadFirebaseRuntime();
  if (!rt) return { saved: false };

  try {
    const uid = rt.auth.currentUser?.uid ?? '';
    await rt.fsMod.addDoc(rt.fsMod.collection(rt.db, 'contactInquiries'), {
      name: input.name.trim().slice(0, 100),
      email: input.email.trim().toLowerCase().slice(0, 160),
      service: input.service.trim().slice(0, 100),
      timeline: (input.timeline.trim() || 'Flexible').slice(0, 80),
      message: input.message.trim().slice(0, 3000),
      status: 'New',
      ownerId: uid,
      createdAt: rt.fsMod.serverTimestamp(),
      updatedAt: rt.fsMod.serverTimestamp(),
    });
    return { saved: true };
  } catch (err) {
    const info = handleFirestoreError(err, OperationType.CREATE, 'contactInquiries');
    return { saved: false, error: info.error };
  }
}

export async function fetchMyInquiries(): Promise<FirestoreInquiry[]> {
  const rt = await loadFirebaseRuntime();
  const user = rt?.auth.currentUser;
  if (!rt || !user || !user.emailVerified) return [];

  try {
    const q = rt.fsMod.query(
      rt.fsMod.collection(rt.db, 'contactInquiries'),
      rt.fsMod.where('ownerId', '==', user.uid),
      rt.fsMod.limit(50)
    );
    const snap = await rt.fsMod.getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          name: String(data.name || ''),
          email: String(data.email || ''),
          service: String(data.service || ''),
          timeline: String(data.timeline || ''),
          message: String(data.message || ''),
          status: (data.status as InquiryStatus) || 'New',
          ownerId: String(data.ownerId || ''),
          createdAt: formatTimestamp(data.createdAt),
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'contactInquiries');
    return [];
  }
}

export async function fetchAdminInquiries(): Promise<FirestoreInquiry[]> {
  const rt = await loadFirebaseRuntime();
  const user = rt?.auth.currentUser;
  if (!rt || !user || !user.emailVerified) return [];

  try {
    const q = rt.fsMod.query(
      rt.fsMod.collection(rt.db, 'contactInquiries'),
      rt.fsMod.orderBy('createdAt', 'desc'),
      rt.fsMod.limit(100)
    );
    const snap = await rt.fsMod.getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        name: String(data.name || ''),
        email: String(data.email || ''),
        service: String(data.service || ''),
        timeline: String(data.timeline || ''),
        message: String(data.message || ''),
        status: (data.status as InquiryStatus) || 'New',
        ownerId: String(data.ownerId || ''),
        createdAt: formatTimestamp(data.createdAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'contactInquiries');
    return [];
  }
}

export async function updateAdminInquiryStatus(
  id: string,
  status: InquiryStatus
): Promise<boolean> {
  const rt = await loadFirebaseRuntime();
  if (!rt) return false;
  try {
    await rt.fsMod.updateDoc(rt.fsMod.doc(rt.db, 'contactInquiries', id), {
      status,
      updatedAt: rt.fsMod.serverTimestamp(),
    });
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `contactInquiries/${id}`);
    return false;
  }
}

export async function deleteAdminInquiry(id: string): Promise<boolean> {
  const rt = await loadFirebaseRuntime();
  if (!rt) return false;
  try {
    await rt.fsMod.deleteDoc(rt.fsMod.doc(rt.db, 'contactInquiries', id));
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `contactInquiries/${id}`);
    return false;
  }
}

export async function fetchAdminUsers(): Promise<FirebaseUserProfile[]> {
  const rt = await loadFirebaseRuntime();
  const user = rt?.auth.currentUser;
  if (!rt || !user || !user.emailVerified) return [];

  try {
    const q = rt.fsMod.query(rt.fsMod.collection(rt.db, 'users'), rt.fsMod.limit(100));
    const snap = await rt.fsMod.getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: d.id,
        displayName: String(data.displayName || ''),
        email: String(data.email || ''),
        phone: String(data.phone || ''),
        company: String(data.company || ''),
        role: 'customer',
        emailVerified: Boolean(data.emailVerified),
        isAdmin: false,
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'users');
    return [];
  }
}
