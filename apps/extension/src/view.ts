import { parseCapture, type Settings } from '@inkpager/core';
import type { PanelState } from './session';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** 1-bit pager panel markup (no framework; the extension stays small). */
export function render(s: PanelState): string {
  if (!s.email) {
    return `<header class="status"><b>INKPAGER</b><span>SIGN IN</span></header>
      <form id="signin"><input name="email" type="email" placeholder="email" aria-label="Email" required />
      <input name="password" type="password" placeholder="password" aria-label="Password" required />
      <button type="submit">SIGN IN</button><p id="error" class="inv"></p></form>`;
  }
  const where = s.ai || (s.onDevice === null ? '' : s.onDevice ? 'NANO' : 'CLOUD');
  const top = s.pages[0];
  return `<header class="status"><b>INKPAGER</b><span>${where}</span></header>
    <section class="ticker ${top?.priority === 5 ? 'inv' : ''}">${top ? `▶${top.priority} ${esc(top.headline)}` : 'NO NEW MSGS'}</section>
    <form id="capture"><textarea name="text" rows="3" aria-label="Capture" placeholder="Remind me to call Alex Tue 2pm"></textarea>
    <div id="preview" class="line">&nbsp;</div><button type="submit">SAVE</button></form>
    <h2>STORED (${s.pages.length})</h2>
    <ul>${s.pages.slice(0, 8).map((p) => `<li><span>${p.priority} ${esc(p.headline)}</span><button data-ack="${esc(p.id)}">ACK</button></li>`).join('') || '<li>NO STORED MSGS</li>'}</ul>
    <footer>${s.nano === 'downloadable' || s.nano === 'downloading' ? '<button id="nano">GET ON-DEVICE MODEL</button>' : ''}<button id="signout">SIGN OUT</button></footer>`;
}

/** Live deterministic preview while typing (same parser as the apps). */
export function preview(text: string, settings: Settings): string {
  if (!text.trim()) return '&nbsp;';
  const d = parseCapture(text, { now: Date.now(), settings });
  return esc(`${d.kind.toUpperCase()} P${d.priority} · ${d.headline}`);
}
