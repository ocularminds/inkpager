import { startPanel, type PanelState } from '../../src/session';
import { downloadNano } from '@inkpager/core/firebase';
import { preview, render } from '../../src/view';

const root = document.getElementById('root')!;
let current: PanelState | null = null;
const panel = startPanel((s) => {
  current = s;
  // Keep a half-typed capture: patch only the live regions while the capture form (not sign-in) has focus.
  const drafting = (document.activeElement as HTMLElement | null)?.closest('form#capture') && root.querySelector('.ticker');
  if (drafting && s.email) {
    root.querySelector('.ticker')?.replaceWith(htmlNode(render(s), '.ticker'));
    root.querySelector('ul')?.replaceWith(htmlNode(render(s), 'ul'));
    return;
  }
  root.innerHTML = render(s);
});

function htmlNode(markup: string, selector: string): Element {
  const t = document.createElement('template');
  t.innerHTML = markup;
  return t.content.querySelector(selector)!;
}

root.addEventListener('submit', async (e) => {
  e.preventDefault();
  const form = e.target as HTMLFormElement;
  const data = new FormData(form);
  if (form.id === 'signin') {
    try { await panel.signIn(String(data.get('email')), String(data.get('password'))); }
    catch (err) { root.querySelector('#error')!.textContent = (err as { code?: string }).code ?? String(err); }
  }
  if (form.id === 'capture') {
    await panel.capture(String(data.get('text') ?? ''));
    form.reset();
    root.querySelector('#preview')!.innerHTML = '&nbsp;';
  }
});
root.addEventListener('input', (e) => {
  const el = e.target as HTMLTextAreaElement;
  if (el.name === 'text' && current) root.querySelector('#preview')!.innerHTML = preview(el.value, current.settings);
});
root.addEventListener('click', (e) => {
  const el = e.target as HTMLElement;
  if (el.dataset.ack) void panel.ack(el.dataset.ack);
  if (el.id === 'signout') void panel.signOut();
  if (el.id === 'nano') void getNano(el as HTMLButtonElement);
});

/** Chrome downloads Gemini Nano only inside a user gesture; reload so the panel registers as an on-device worker. */
async function getNano(button: HTMLButtonElement) {
  button.disabled = true;
  const ok = await downloadNano((f) => { button.textContent = `DOWNLOADING ${Math.round(f * 100)}%`; });
  if (ok) location.reload();
  else { button.disabled = false; button.textContent = 'GET ON-DEVICE MODEL'; }
}
