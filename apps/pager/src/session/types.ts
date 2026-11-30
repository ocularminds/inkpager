/** Platform-neutral auth surface used by screens (web: Firebase JS SDK; native: React Native Firebase). */
export interface SessionUser { uid: string; email: string | null }

export interface AuthPort {
  onUser(cb: (u: SessionUser | null) => void): () => void;
  signIn(email: string, password: string): Promise<void>;
  signUp(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
}

export interface DeviceIdPort { get(): Promise<string> }
