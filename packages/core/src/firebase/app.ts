import { initializeApp, getApps, type FirebaseApp, type FirebaseOptions } from 'firebase/app';
import { getAuth, connectAuthEmulator, type Auth } from 'firebase/auth';
import {
  initializeFirestore, connectFirestoreEmulator, persistentLocalCache, persistentMultipleTabManager,
  memoryLocalCache, type Firestore,
} from 'firebase/firestore';
import { getAI, AgentPlatformBackend, GoogleAIBackend, type AI } from 'firebase/ai';
import { DEFAULT_AI_CONFIG, type AiConfig } from '../ai/engine.js';
import type { Db } from '../store/kit.js';
import { webDb } from './kit.js';

export interface InkPagerFirebase {
  app: FirebaseApp;
  auth: Auth;
  firestore: Firestore;
  db: Db;
  ai: AI;
  aiConfig: AiConfig;
}

export interface InitOptions {
  emulators?: { host: string; firestorePort: number; authPort: number };
  /** 'memory' for environments without IndexedDB (e.g. MV3 service worker). */
  cache?: 'persistent' | 'memory';
  aiConfig?: AiConfig;
  /** Runs right after the app is created, before any service is used (App Check must init first). */
  onApp?: (app: FirebaseApp) => void;
}

export function initInkPager(config: FirebaseOptions, opts: InitOptions = {}): InkPagerFirebase {
  const existing = getApps()[0];
  const app = existing ?? initializeApp(config);
  if (!existing) opts.onApp?.(app);
  const db = initializeFirestore(app, {
    ignoreUndefinedProperties: true,
    localCache: opts.cache === 'memory'
      ? memoryLocalCache()
      : persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  });
  const auth = getAuth(app);
  if (opts.emulators && !existing) {
    const { host, firestorePort, authPort } = opts.emulators;
    connectFirestoreEmulator(db, host, firestorePort);
    connectAuthEmulator(auth, `http://${host}:${authPort}`, { disableWarnings: true });
  }
  const aiConfig = opts.aiConfig ?? DEFAULT_AI_CONFIG;
  // All inference goes through Firebase AI Logic (hybrid: on-device first). Cloud fallback backend is
  // the free-tier Gemini Developer API by default; 'agent' selects Agent Platform (Blaze).
  const backend = aiConfig.backend === 'agent' ? new AgentPlatformBackend(aiConfig.location) : new GoogleAIBackend();
  const ai = getAI(app, { backend, useLimitedUseAppCheckTokens: true });
  return { app, auth, firestore: db, db: webDb(db), ai, aiConfig };
}
