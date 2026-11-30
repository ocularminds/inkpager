import { createUserWithEmailAndPassword, getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut } from '@react-native-firebase/auth';
import type { AuthPort } from './types';

/** iOS/Android: native Firebase Auth, shared with native modules (AI Logic uses the same app). */
export const auth: AuthPort = {
  onUser: (cb) => onAuthStateChanged(getAuth(), (u) => cb(u ? { uid: u.uid, email: u.email } : null)),
  signIn: async (e, p) => { await signInWithEmailAndPassword(getAuth(), e, p); },
  signUp: async (e, p) => { await createUserWithEmailAndPassword(getAuth(), e, p); },
  signOut: () => signOut(getAuth()),
};
