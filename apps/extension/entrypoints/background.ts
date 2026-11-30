import { refreshBadge } from '../src/background';
import { enqueue } from '../src/queue';

/** MV3 service worker: capture entry points (context menu, hotkey) and the badge. All AI runs in the side panel. */
export default defineBackground(() => {
  chrome.runtime.onInstalled.addListener(() => {
    chrome.contextMenus.create({ id: 'capture', title: 'Capture to InkPager', contexts: ['selection'] });
    chrome.alarms.create('badge', { periodInMinutes: 1 });
    void chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
  });

  const capture = async (text: string, windowId?: number) => {
    await enqueue(chrome.storage.local, text);
    if (windowId !== undefined) await chrome.sidePanel.open({ windowId }); // user gesture: allowed
  };

  chrome.contextMenus.onClicked.addListener((info, tab) => {
    if (info.menuItemId === 'capture' && info.selectionText) void capture(info.selectionText, tab?.windowId);
  });

  chrome.commands.onCommand.addListener(async (command, tab) => {
    if (command !== 'capture' || !tab?.id) return;
    const [res] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: () => String(getSelection() ?? '') });
    if (res?.result) await capture(String(res.result), tab.windowId);
  });

  chrome.alarms.onAlarm.addListener((a) => { if (a.name === 'badge') void refreshBadge().catch(() => {}); });
  void refreshBadge().catch(() => {});
});
