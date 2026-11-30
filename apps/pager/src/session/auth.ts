import { createUserWithEmailAndPassword, onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { web } from '../data/web';
import type { AuthPort } from './types';

/** Web: Firebase JS SDK email/password auth (D8). Native: auth.native.ts. */
export const auth: AuthPort = {
  onUser: (cb) => onAuthStateChanged(web().auth, (u) => cb(u ? { uid: u.uid, email: u.email } : null)),
  signIn: async (e, p) => { await signInWithEmailAndPassword(web().auth, e, p); },
  signUp: async (e, p) => { await createUserWithEmailAndPassword(web().auth, e, p); },
  signOut: () => signOut(web().auth),
};
