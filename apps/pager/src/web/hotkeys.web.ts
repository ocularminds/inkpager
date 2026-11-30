import { useEffect } from 'react';
import { useRouter } from 'expo-router';

const ROUTES: Record<string, '/capture' | '/agenda' | '/tasks' | '/stored' | '/log' | '/'> = {
  c: '/capture', a: '/agenda', t: '/tasks', s: '/stored', l: '/log', h: '/',
};

/** Desktop pager shortcuts: c capture · a agenda · t tasks · s stored · l log · h home. Ignored while typing. */
export function useHotkeys(): void {
  const router = useRouter();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if ((e.target as HTMLElement | null)?.closest?.('input,textarea,[contenteditable]')) return;
      const route = ROUTES[e.key.toLowerCase()];
      if (route) { e.preventDefault(); router.push(route); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [router]);
}
