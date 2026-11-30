import { useEffect } from 'react';
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';

/** Tapping a page notification opens its WHY screen (native only). */
export function useOpenPageFromNotification(): void {
  const router = useRouter();
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const sub = Notifications.addNotificationResponseReceivedListener((r) => {
      const pageId = (r.notification.request.content.data as { pageId?: string } | undefined)?.pageId;
      if (pageId) router.push({ pathname: '/page/[id]', params: { id: pageId } });
    });
    return () => sub.remove();
  }, [router]);
}
