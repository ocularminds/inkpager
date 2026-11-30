/**
 * InkPager Gmail feed (Google Apps Script, runs in YOUR Gmail account; no OAuth app verification needed).
 * Sends sender + subject + a short excerpt of new unread mail to InkPager, which triages it on-device
 * (or with the deterministic fallback); email never goes to a cloud model (ADR 0005).
 *
 * Setup: see setup.md next to this file. Script property INKPAGER_TOKEN = feed token from InkPager settings.
 */
const INKPAGER_URL = 'https://us-central1-decionis-inkpager.cloudfunctions.net/ingest';
const QUERY = 'is:unread newer_than:1d -category:promotions -category:social -label:inkpager/seen';
const EXCERPT = 300;

function pollInbox() {
  const token = PropertiesService.getScriptProperties().getProperty('INKPAGER_TOKEN');
  if (!token) throw new Error('Set script property INKPAGER_TOKEN');
  const label = GmailApp.getUserLabelByName('inkpager/seen') || GmailApp.createLabel('inkpager/seen');
  const threads = GmailApp.search(QUERY, 0, 20);
  if (!threads.length) return;

  const items = threads.map(function (t) {
    const m = t.getMessages()[t.getMessageCount() - 1];
    return {
      from: m.getFrom(),
      subject: m.getSubject() || '',
      snippet: m.getPlainBody().replace(/\s+/g, ' ').trim().slice(0, EXCERPT),
      threadId: t.getId(),
    };
  });
  const res = UrlFetchApp.fetch(INKPAGER_URL, {
    method: 'post',
    contentType: 'application/json',
    headers: { Authorization: 'Bearer ' + token },
    payload: JSON.stringify({ items: items }),
    muteHttpExceptions: true,
  });
  if (res.getResponseCode() !== 200) throw new Error('InkPager ingest ' + res.getResponseCode() + ': ' + res.getContentText());
  threads.forEach(function (t) { t.addLabel(label); });
}

/** Run once: polls every 5 minutes. */
function install() {
  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('pollInbox').timeBased().everyMinutes(5).create();
}
