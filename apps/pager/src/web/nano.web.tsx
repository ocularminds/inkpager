import { useEffect, useState } from 'react';
import { downloadNano, nanoStatus, type NanoStatus } from '@inkpager/core/firebase';
import { Button, InkText } from '@inkpager/ink';

/**
 * Offers Chrome's Gemini Nano download when the hardware supports it but the model isn't installed yet.
 * Chrome downloads only after a user gesture; afterwards the app reloads so this device registers as an
 * on-device AI worker and claims triage before any cloud fallback.
 */
export function NanoDownload() {
  const [status, setStatus] = useState<NanoStatus | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  useEffect(() => { void nanoStatus().then(setStatus); }, []);
  if (status !== 'downloadable' && status !== 'downloading') return null;
  if (progress !== null) return <InkText>DOWNLOADING GEMINI NANO {Math.round(progress * 100)}%</InkText>;
  const start = async () => {
    setProgress(0);
    if (await downloadNano(setProgress)) { globalThis.location?.reload(); return; }
    setProgress(null);
    setStatus(await nanoStatus());
  };
  return <Button label="GET ON-DEVICE MODEL" onPress={() => void start()} />;
}
