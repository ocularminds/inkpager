import { signInWithEmailAndPassword, onAuthStateChanged, signOut } from 'firebase/auth';
import {
  DEFAULT_AI_CONFIG, TransportEngine, defaultSettings, fleetHasOnDevice, startOfLocalDay, visiblePages,
  type Contact, type Device, type Entry, type Page, type Rule, type Settings,
} from '@inkpager/core';
import { initInkPager, nanoStatus, WebTransport, type NanoStatus } from '@inkpager/core/firebase';
import { ackPage, captureEntry, merge, queries, startAiWorker, watch, watchSettings } from '@inkpager/core/store';
import { QUEUE_KEY, drain, enqueue } from './queue';
import { initExtensionAppCheck } from './appcheck';

export interface PanelState {
  email: string | null;
  onDevice: boolean | null;
  /** Chrome's Gemini Nano state; 'downloadable' offers the download in the panel. */
  nano: NanoStatus | null;
  ai: '' | 'AI…' | 'AI!';
  settings: Settings;
  pages: Page[];
  queued: number;
}

const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
const EMU = { host: '127.0.0.1', firestorePort: 8080, authPort: 9099 };
const fb = __USE_EMULATORS__
  ? initInkPager({ apiKey: 'demo-key', projectId: 'demo-inkpager', appId: '1:0:web:0', authDomain: 'localhost' }, { emulators: EMU })
  : initInkPager(__FIREBASE_CONFIG__);
if (!__USE_EMULATORS__) initExtensionAppCheck(fb.app, fb.auth, __EXT_APP_ID__, __FIREBASE_CONFIG__.projectId);
const transport = new WebTransport(fb.ai);

async function deviceId(): Promise<string> {
  const v = (await chrome.storage.local.get('inkpager.deviceId'))['inkpager.deviceId'];
  if (typeof v === 'string') return v;
  const id = `ext-${crypto.randomUUID()}`;
  await chrome.storage.local.set({ 'inkpager.deviceId': id });
  return id;
}

/**
 * Side-panel session: live pages/entries, device registration, the on-device-first AI worker (Gemini Nano via
 * Firebase AI Logic hybrid; cloud only for own captures), and draining the capture queue.
 */
export function startPanel(onChange: (s: PanelState) => void) {
  const state: PanelState = { email: null, onDevice: null, nano: null, ai: '', settings: defaultSettings(tz), pages: [], queued: 0 };
  const emit = () => onChange({ ...state, pages: visiblePages(state.pages, Date.now()) });
  let entries: Entry[] = []; let contacts: Contact[] = []; let rules: Rule[] = []; let devices: Device[] = [];
  let stops: Array<() => void> = [];

  const stopAuth = onAuthStateChanged(fb.auth, async (user) => {
    stops.forEach((s) => s()); stops = [];
    state.email = user?.email ?? null;
    console.info('[inkpager] auth', user ? 'signed in' : 'signed out');
    emit(); // render the signed-in shell immediately; data streams in below
    if (!user) return;
    const uid = user.uid;
    const id = await deviceId();
    state.nano = await nanoStatus();
    state.onDevice = state.nano === 'available';
    console.info('[inkpager] device', id, 'on-device AI', state.onDevice);
    // Fire-and-forget (offline-safe): never block the UI on a server round-trip.
    void merge(fb.db, uid, 'devices', id, {
      label: 'Chrome extension', roles: ['capture'], platform: 'extension', aiWorker: true,
      capabilities: { onDeviceAi: state.onDevice, eink: false, background: false }, buzzAt: null,
      lastSeen: Date.now(), updatedAt: Date.now(), createdAt: Date.now(), rev: 0,
    }).catch((e) => console.warn('[inkpager] device registration', e));
    const engine = new TransportEngine(transport, (task) => ({ model: DEFAULT_AI_CONFIG.models[task], mode: DEFAULT_AI_CONFIG.modes[task] }));
    const save = async () => {
      for (const item of await drain(chrome.storage.local)) {
        captureEntry(fb.db, uid, { text: item.text, deviceId: id, settings: state.settings, contacts, now: item.at });
      }
    };
    const onStorage = (changes: Record<string, chrome.storage.StorageChange>) => { if (changes[QUEUE_KEY]) void save(); };
    chrome.storage.onChanged.addListener(onStorage);
    stops = [
      watchSettings(fb.db, uid, tz, (s) => { state.settings = s; emit(); }),
      watch(fb.db, uid, 'pages', queries.activePages(fb.db), (l) => { state.pages = l.items; console.info('[inkpager] pages', l.items.length, l.fromCache ? 'cache' : 'server'); emit(); }),
      watch(fb.db, uid, 'entries', queries.openEntries(fb.db), (l) => { entries = l.items; }),
      watch(fb.db, uid, 'contacts', queries.all(), (l) => { contacts = l.items; }),
      watch(fb.db, uid, 'rules', queries.all(), (l) => { rules = l.items; }),
      watch(fb.db, uid, 'devices', queries.all(), (l) => { devices = l.items; }),
      startAiWorker({
        db: fb.db, uid, deviceId: id, engine, onDevice: state.onDevice,
        fleetOnDevice: () => fleetHasOnDevice(devices.filter((d) => d.id !== id), Date.now()),
        context: () => ({
          settings: state.settings, contacts, rules, feedback: [],
          agenda: entries.filter((e) => e.start !== undefined && startOfLocalDay(e.start, state.settings.tz) === startOfLocalDay(Date.now(), state.settings.tz)),
        }),
        onEvent: (e) => { state.ai = e.kind === 'claimed' ? 'AI…' : e.kind === 'failed' ? 'AI!' : ''; emit(); },
      }),
      () => chrome.storage.onChanged.removeListener(onStorage),
    ];
    void save();
    emit();
  });

  return {
    signIn: (email: string, password: string) => signInWithEmailAndPassword(fb.auth, email, password),
    signOut: () => signOut(fb.auth),
    capture: (text: string) => enqueue(chrome.storage.local, text),
    ack: (pageId: string) => {
      const uid = fb.auth.currentUser?.uid;
      return uid ? deviceId().then((id) => ackPage(fb.db, uid, pageId, id)) : Promise.resolve();
    },
    stop: () => { stopAuth(); stops.forEach((s) => s()); },
  };
}
