import { useCallback, useEffect, useState } from 'react';
import { AppState, Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { mirror, type MirrorConfig } from '@inkpager/mirror';
import { Button, ButtonRow, InkText, PagedList } from '@inkpager/ink';
import { useSession } from '../src/state/session';
import { Shell } from '../src/views/shell';
import { usePageKeys } from '../src/eink/keys';

/**
 * Android notification mirror: forward chosen apps' notifications from this phone to InkPager.
 * Privacy: only allow-listed apps are forwarded; email/messages are triaged on-device or by rules (ADR 0005).
 */
export default function MirrorScreen() {
  const router = useRouter();
  const keys = usePageKeys();
  const { deviceId } = useSession();
  const [access, setAccess] = useState(mirror.hasAccess());
  const [cfg, setCfg] = useState<MirrorConfig>(mirror.getConfig());
  const refresh = useCallback(() => { setAccess(mirror.hasAccess()); setCfg(mirror.getConfig()); }, []);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => s === 'active' && refresh()); // back from system settings
    return () => sub.remove();
  }, [refresh]);
  const save = (next: Partial<MirrorConfig>) => {
    const c = { ...cfg, ...next };
    mirror.configure(c.enabled, c.allowlist, deviceId);
    setCfg(mirror.getConfig());
  };
  const toggle = (pkg: string) => save({ allowlist: cfg.allowlist.includes(pkg) ? cfg.allowlist.filter((p) => p !== pkg) : [...cfg.allowlist, pkg] });

  return (
    <Shell>
      <View style={{ gap: 8 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <InkText bold>MIRROR (this phone)</InkText>
          <Button small label="BACK" onPress={() => router.back()} />
        </View>
        {!mirror.supported ? <InkText>Only available on Android (iOS cannot read other apps' notifications).</InkText> : (
          <>
            <InkText>Notification access: {access ? 'GRANTED' : 'NOT GRANTED'}</InkText>
            <ButtonRow>
              {!access ? <Button label="GRANT ACCESS" onPress={() => mirror.openAccessSettings()} /> : null}
              <Button label={cfg.enabled ? 'MIRROR ON' : 'MIRROR OFF'} selected={cfg.enabled} disabled={!access} onPress={() => save({ enabled: !cfg.enabled })} />
            </ButtonRow>
            <InkText bold>FORWARD THESE APPS ({cfg.allowlist.length})</InkText>
            <PagedList keys={keys} items={cfg.seen} perPage={8} keyOf={(a) => a.pkg} empty="No apps seen yet: notifications appear here once access is granted."
              render={(a) => (
                <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: cfg.allowlist.includes(a.pkg) }} onPress={() => toggle(a.pkg)}
                  style={{ flexDirection: 'row', gap: 8, paddingVertical: 6 }}>
                  <InkText>{cfg.allowlist.includes(a.pkg) ? '■' : '▢'}</InkText>
                  <View style={{ flex: 1 }}><InkText line>{a.label}</InkText></View>
                </Pressable>
              )} />
            <InkText>Only listed apps are forwarded. Other apps are only remembered by name so you can pick them.</InkText>
          </>
        )}
      </View>
    </Shell>
  );
}
