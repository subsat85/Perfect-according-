// App shell: hash router, bottom navigation, and a display loop that only
// re-reads timestamps (it never accumulates time itself).
import * as S from './store.js';
import { L } from './fmt.js';
import { icon } from './icons.js';
import { toast } from './ui.js';
import * as Q from './screens-quit.js';
import * as D from './screens-dive.js';
import * as M from './screens-more.js';

const ROUTES = [
  ['welcome', M.welcome], ['setup', M.setup],
  ['home', Q.home, 'home'], ['attempt', Q.attempt, 'home'],
  ['history', Q.history, 'history'],
  ['challenges', Q.challenges, 'challenges'], ['urge', Q.urge, 'challenges'], ['gathering', Q.gathering, 'challenges'],
  ['stats', M.stats, 'stats'],
  ['more', M.more, 'more'], ['achievements', M.achievements, 'more'],
  ['settings/smoking', M.smokingSettings, 'more'], ['settings/data', M.dataSettings, 'more'],
  ['dive', D.dive, 'home'], ['dive/new', D.diveForm, 'home'], ['dive/edit/:id', D.diveForm, 'home'],
];

const NAV = [
  ['home', 'home', 'الرئيسية'],
  ['history', 'attempts', 'المحاولات'],
  ['challenges', 'challenges', 'التحديات'],
  ['stats', 'stats', 'الإحصائيات'],
  ['more', 'more', 'المزيد'],
];

const view = document.getElementById('view');
const nav = document.getElementById('nav');
let current = null; // {screen, path}

function match(path) {
  for (const [pattern, fn, tab] of ROUTES) {
    const pp = pattern.split('/'), xs = path.split('/');
    if (pp.length !== xs.length) continue;
    const params = {};
    if (pp.every((p, i) => (p.startsWith(':') ? ((params[p.slice(1)] = decodeURIComponent(xs[i])), true) : p === xs[i]))) return { fn, tab, params };
  }
  return null;
}

export function go(hash) {
  if (location.hash === hash) render();
  else location.hash = hash;
}

function render({ keepScroll = false } = {}) {
  const st = S.get();
  let path = (location.hash || '#/home').replace(/^#\/?/, '') || 'home';
  if (!st.onboarded && path !== 'welcome') { history.replaceState(null, '', '#/welcome'); path = 'welcome'; }
  else if (st.onboarded && !st.setupDone && path !== 'setup' && path !== 'welcome') { history.replaceState(null, '', '#/setup'); path = 'setup'; }
  let m = match(path);
  if (!m) { history.replaceState(null, '', '#/home'); path = 'home'; m = match(path); }

  const y = window.scrollY;
  current?.screen?.unmount?.();
  const screen = m.fn({ params: m.params, go, refresh: () => render({ keepScroll: true }) });
  view.innerHTML = L(screen.html); // final guard: English numerals only
  view.dataset.screen = path.split('/')[0];
  const chrome = screen.chrome !== false;
  document.body.classList.toggle('no-chrome', !chrome);
  nav.hidden = !chrome;
  nav.querySelectorAll('a').forEach((a) => a.classList.toggle('on', a.dataset.tab === m.tab));
  nav.querySelectorAll('a').forEach((a) => (a.dataset.tab === m.tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  current = { screen, path };
  screen.mount?.(view);
  screen.tick?.(Date.now());
  if (keepScroll) window.scrollTo(0, y);
  else window.scrollTo(0, 0);
}

function buildNav() {
  nav.innerHTML = NAV.map(([tab, ic, label]) => `<a href="#/${tab}" data-tab="${tab}">${icon(ic)}<span>${label}</span></a>`).join('');
}

// ---------- display loop ----------
// Aligned to wall-clock second boundaries; each tick recomputes from stored
// timestamps, so throttled/suspended timers cannot drift the values.
let tickHandle = null;
function loop() {
  clearTimeout(tickHandle);
  if (document.hidden) return;
  current?.screen?.tick?.(Date.now());
  tickHandle = setTimeout(loop, 1000 - (Date.now() % 1000) + 5);
}

document.addEventListener('visibilitychange', () => { if (!document.hidden) { render({ keepScroll: true }); loop(); } });
window.addEventListener('pageshow', (e) => { if (e.persisted) { render({ keepScroll: true }); loop(); } });
window.addEventListener('focus', () => current?.screen?.tick?.(Date.now()));
window.addEventListener('hashchange', () => render());
S.on((e) => {
  if (e.type === 'external') render({ keepScroll: true });
  if (e.type === 'save-error') toast('تعذّر الحفظ: مساحة التخزين ممتلئة', 'bad');
});

// ---------- boot ----------
S.load();
buildNav();
render();
loop();
if (S.get().__recovered) toast('تعذّرت قراءة البيانات المحفوظة، وتم الاحتفاظ بنسخة منها', 'bad');

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
window.__breathe = { S, go, render };
