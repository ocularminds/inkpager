import { startPanel, type PanelState } from '../../src/session';
import { preview, render } from '../../src/view';

const root = document.getElementById('root')!;
let current: PanelState | null = null;
const panel = startPanel((s) => {
  const typing = (document.activeElement as HTMLElement | null)?.closest('form');
  current = s;
  if (typing && s.email) { // keep the user's draft: refresh only non-form regions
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
});
