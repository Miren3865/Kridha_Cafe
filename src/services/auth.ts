import { auth, db } from '../firebase';
import { 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword,
  signOut,
  User as FirebaseUser
} from 'firebase/auth';
import { doc, getDocFromServer, getDocFromCache, setDoc } from 'firebase/firestore';
import { UserRole, ApiResponse } from '../types';

export interface AppUser {
  uid: string;
  email: string;
  name: string;
  role: UserRole;
  requiresPasswordChange?: boolean;
}

/** What users/{uid} says about a staff member. */
export interface StaffRecord {
  name: string;
  role: UserRole;
  status?: 'active' | 'inactive';
  requiresPasswordChange?: boolean;
}

/** The same record over a plain request: works also while the database's live connection is stuck. */
const askStaffRecord = async (user: FirebaseUser): Promise<StaffRecord | null> => {
  const path = `projects/${db.app.options.projectId}/databases/(default)/documents/users/${user.uid}`;
  const res = await fetch(`https://firestore.googleapis.com/v1/${path}`, {
    cache: 'no-store',
    headers: { Authorization: `Bearer ${await user.getIdToken()}` },
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`users: ${res.status}`);
  const fields: Record<string, { stringValue?: string; booleanValue?: boolean }> = (await res.json()).fields ?? {};
  return Object.fromEntries(Object.entries(fields).map(([key, v]) => [key, v.stringValue ?? v.booleanValue])) as unknown as StaffRecord;
};

/**
 * The record of the person logged in, null if there is none. Throws only when neither the live connection
 * (given 4 seconds), nor a plain request, nor this device's own copy has an answer.
 */
export const readStaffRecord = async (user: FirebaseUser): Promise<StaffRecord | null> => {
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await Promise.race([
      getDocFromServer(ref),
      new Promise<never>((_, fail) => setTimeout(() => fail(new Error('users: no answer')), 4000)),
    ]);
    return snap.exists() ? (snap.data() as StaffRecord) : null;
  } catch {
    try {
      return await askStaffRecord(user);
    } catch (err) {
      const saved = await getDocFromCache(ref).catch(() => null);
      if (saved?.exists()) return saved.data() as StaffRecord;
      throw err;
    }
  }
};

const getFriendlyErrorMessage = (code: string) => {
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/user-not-found':
    case 'auth/wrong-password':
      return 'Invalid email or password. Please try again.';
    case 'auth/too-many-requests':
      return 'Too many failed attempts. Please try again later.';
    case 'auth/user-disabled':
      return 'Your account has been disabled. Contact admin.';
    default:
      return 'An unexpected error occurred during login.';
  }
};

export const loginUser = async (email: string, password: string): Promise<ApiResponse<AppUser>> => {
  try {
    const userCredential = await signInWithEmailAndPassword(auth, email, password);
    const user = userCredential.user;
    
    // Fetch role from Firestore
    const data = await readStaffRecord(user);
    if (data) {
      if (data.status === 'inactive') {
        await signOut(auth);
        throw {
          message: 'Your account has been disabled. Contact admin.',
          status: 403,
          toast: true
        };
      }

      if ((data.role as string) === 'cook') {
        await signOut(auth);
        throw {
          message: 'Cook / Kitchen login is disabled. Please contact admin.',
          status: 403,
          toast: true
        };
      }

      const appUser: AppUser = {
        uid: user.uid,
        email: user.email!,
        name: data.name,
        role: data.role,
        requiresPasswordChange: data.requiresPasswordChange ?? false,
      };

      return {
        message: 'Login successful',
        status: 200,
        toast: true,
        data: appUser
      };
    } else {
      throw {
        message: 'User record not found in database.',
        status: 404,
        toast: true
      };
    }
  } catch (error: any) {
    // If it's already an ApiResponse structure, just rethrow
    if (error.status) throw error;
    
    // Format Firebase errors
    throw {
      message: getFriendlyErrorMessage(error.code),
      status: 401,
      toast: true
    };
  }
};

/** How long a staff login lasts. The TV stays logged in until someone logs it out. */
const LOGIN_DAYS = 7;

/**
 * Has this device's login run out? Both times come from Firebase's own token, so a wrong clock on the
 * device changes nothing. The token is renewed every hour, so a screen left open notices within the hour.
 * Offline it cannot tell and says no; the next check does.
 */
export const isLoginOver = async (role: UserRole): Promise<boolean> => {
  if (role === 'tv' || !auth.currentUser) return false;
  try {
    const { authTime, issuedAtTime } = await auth.currentUser.getIdTokenResult();
    return Date.parse(issuedAtTime) - Date.parse(authTime) >= LOGIN_DAYS * 24 * 60 * 60 * 1000;
  } catch {
    return false;
  }
};

export const logoutUser = async () => {
  await signOut(auth);
};

export const createDemoUsers = async () => {
  const demoUsers = [
    { email: 'admin@cafe.com', password: 'password123', name: 'Admin User', role: 'admin' as UserRole },
    { email: 'waiter@cafe.com', password: 'password123', name: 'Rahul Waiter', role: 'waiter' as UserRole },
    { email: 'other@cafe.com', password: 'password123', name: 'Other Staff', role: 'others' as UserRole },
  ];

  for (const u of demoUsers) {
    try {
      let uid = '';
      try {
        const userCred = await createUserWithEmailAndPassword(auth, u.email, u.password);
        uid = userCred.user.uid;
      } catch (authError: any) {
        if (authError.code === 'auth/email-already-in-use') {
          const loginCred = await signInWithEmailAndPassword(auth, u.email, u.password);
          uid = loginCred.user.uid;
        } else {
          throw authError;
        }
      }
      
      await setDoc(doc(db, 'users', uid), {
        name: u.name,
        role: u.role,
        email: u.email
      });
      console.log(`Created/Updated user: ${u.email}`);
    } catch (e: any) {
      console.error(`Error processing user ${u.email}:`, e);
      throw e;
    }
  }
};
