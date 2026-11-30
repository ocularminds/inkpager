import { useEffect, useState } from 'react';

const floorMin = (ms: number) => ms - (ms % 60_000);

/** Current time at minute resolution: at most one repaint per minute (e-ink friendly). */
export function useMinute(): number {
  const [now, setNow] = useState(() => floorMin(Date.now()));
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      setNow(floorMin(Date.now()));
      timer = setTimeout(tick, 60_000 - (Date.now() % 60_000) + 50);
    };
    timer = setTimeout(tick, 60_000 - (Date.now() % 60_000) + 50);
    return () => clearTimeout(timer);
  }, []);
  return now;
}
