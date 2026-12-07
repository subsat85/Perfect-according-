// Reusable UI components: header, rings, sheets/dialogs, toast, charts.
import { icon } from './icons.js';
import { esc, L } from './fmt.js';

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export function header({ title, sub = '', back = null, action = '' }) {
  return `<header class="topbar">
    ${back ? `<a class="icon-btn back" href="${back}" aria-label="رجوع">${icon('back')}</a>` : '<span class="topbar-spacer"></span>'}
    <div class="topbar-title"><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}</div>
    ${action || '<span class="topbar-spacer"></span>'}
  </header>`;
}

/** Circular progress ring. Update later with setRing(id, progress). */
export function ring({ id, size = 260, stroke = 14, progress = 0, grad = 'ocean', track = 'rgba(7,59,92,.08)' }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const gid = `rg-${id}`;
  const stops = grad === 'peach'
    ? '<stop offset="0" stop-color="#F6D4BD"/><stop offset="1" stop-color="#E9A27E"/>'
    : grad === 'mint'
      ? '<stop offset="0" stop-color="#BFE5D8"/><stop offset="1" stop-color="#258F78"/>'
      : '<stop offset="0" stop-color="#8CC8D9"/><stop offset=".5" stop-color="#237DA7"/><stop offset="1" stop-color="#258F78"/>';
  return `<svg class="ring" id="${id}" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" data-c="${c}" aria-hidden="true">
    <defs><linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="1">${stops}</linearGradient></defs>
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${track}" stroke-width="${stroke}"/>
    <circle class="ring-fg" cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="url(#${gid})" stroke-width="${stroke}" stroke-linecap="round"
      stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - clamp01(progress))}" transform="rotate(-90 ${size / 2} ${size / 2})"/>
  </svg>`;
}
const clamp01 = (x) => Math.max(0, Math.min(1, x || 0));
export function setRing(id, progress) {
  const svg = document.getElementById(id);
  if (!svg) return;
  const c = Number(svg.dataset.c);
  svg.querySelector('.ring-fg').setAttribute('stroke-dashoffset', String(c * (1 - clamp01(progress))));
}

export function setText(sel, text, root = document) {
  const el = typeof sel === 'string' ? root.querySelector(sel) : sel;
  if (el && el.textContent !== text) el.textContent = text;
}

export function stat({ label, value, icon: ic, tone = '', sub = '', id = '' }) {
  return `<div class="stat ${tone}">
    ${ic ? `<span class="stat-ic">${icon(ic)}</span>` : ''}
    <div class="stat-body"><span class="stat-label">${label}</span><strong class="stat-value" ${id ? `id="${id}"` : ''}>${value}</strong>${sub ? `<span class="stat-sub">${sub}</span>` : ''}</div>
  </div>`;
}

export function empty({ title, text, art = 'deep', action = '' }) {
  return `<div class="empty card">
    <div class="empty-art art-${art}"></div>
    <h3>${title}</h3><p>${text}</p>${action}
  </div>`;
}

export function segmented(name, options, value) {
  return `<div class="seg" role="tablist" data-seg="${name}">${options.map((o) => `<button type="button" role="tab" aria-selected="${o.id === value}" class="${o.id === value ? 'on' : ''}" data-val="${o.id}">${o.label}</button>`).join('')}</div>`;
}

// ---------- toast ----------
let toastTimer = null;
export function toast(msg, tone = '') {
  let el = $('#toast');
  if (!el) { el = document.createElement('div'); el.id = 'toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
  el.className = `toast show ${tone}`;
  el.innerHTML = L(msg);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}

// ---------- bottom sheets & dialogs ----------
/**
 * Open a bottom sheet. `render(close)` returns inner HTML; `mount(el, close)`
 * binds events. Returns a promise resolved with the close() value.
 */
export function sheet({ html, mount, className = '' }) {
  return new Promise((resolve) => {
    const wrap = document.createElement('div');
    wrap.className = 'sheet-wrap';
    wrap.innerHTML = `<div class="sheet-backdrop"></div><div class="sheet ${className}" role="dialog" aria-modal="true"><div class="sheet-grip"></div>${L(html)}</div>`;
    document.body.appendChild(wrap);
    const prevFocus = document.activeElement;
    let done = false;
    const close = (v) => {
      if (done) return; done = true;
      wrap.classList.remove('open');
      document.removeEventListener('keydown', onKey);
      setTimeout(() => wrap.remove(), 260);
      prevFocus?.focus?.();
      resolve(v);
    };
    const onKey = (e) => { if (e.key === 'Escape') close(undefined); };
    document.addEventListener('keydown', onKey);
    wrap.querySelector('.sheet-backdrop').addEventListener('click', () => close(undefined));
    wrap.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => close(b.dataset.close === '' ? undefined : b.dataset.close)));
    mount?.(wrap.querySelector('.sheet'), close);
    requestAnimationFrame(() => { wrap.classList.add('open'); wrap.querySelector('.sheet [autofocus], .sheet button')?.focus({ preventScroll: true }); });
  });
}

export function confirmDialog({ title, text = '', body = '', ok = 'تأكيد', cancel = 'إلغاء', tone = 'primary', icon: ic = 'info' }) {
  return sheet({
    className: 'dialog',
    html: `<div class="dialog-ic ${tone}">${icon(ic)}</div>
      <h2>${title}</h2>${text ? `<p class="muted">${text}</p>` : ''}${body}
      <div class="sheet-actions">
        <button class="btn ${tone === 'danger' ? 'btn-danger' : 'btn-primary'}" data-close="ok">${ok}</button>
        <button class="btn btn-ghost" data-close="">${cancel}</button>
      </div>`,
  }).then((v) => v === 'ok');
}

// ---------- charts ----------
// Single-series charts (one hue each), thin marks, recessive grid, tap/hover
// tooltip. Time runs right → left to follow the RTL reading direction.

function niceMax(v) {
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
}

/**
 * items: [{label, value, tip}] oldest first. fmtY(v) for axis.
 */
export function barChart({ items, fmtY = (v) => String(v), color = '#237DA7', height = 170, labelEvery = 1, ariaLabel = '', minMax = 0 }) {
  const W = 340, H = height, padT = 10, padB = 24, padL = 6, padR = 34;
  const max = niceMax(Math.max(minMax, ...items.map((i) => i.value)));
  const n = items.length;
  const plotW = W - padL - padR, plotH = H - padT - padB;
  const slot = plotW / Math.max(1, n);
  const bw = Math.max(3, Math.min(26, slot * 0.62));
  const grid = [0, 0.5, 1].map((f) => {
    const y = padT + plotH * (1 - f);
    return `<line x1="${padL}" x2="${W - padR}" y1="${y}" y2="${y}" class="grid"/><text x="${W - padR + 4}" y="${y + 3.5}" class="ax" text-anchor="start">${esc(fmtY(max * f))}</text>`;
  }).join('');
  const bars = items.map((it, i) => {
    // RTL: oldest on the right
    const cx = W - padR - slot * (i + 0.5);
    const h = it.value > 0 ? Math.max(2, plotH * (it.value / max)) : 0;
    const y = padT + plotH - h;
    const r = Math.min(4, bw / 2, h);
    const path = h > 0 ? `<path d="M${cx - bw / 2},${padT + plotH} V${y + r} Q${cx - bw / 2},${y} ${cx - bw / 2 + r},${y} H${cx + bw / 2 - r} Q${cx + bw / 2},${y} ${cx + bw / 2},${y + r} V${padT + plotH} Z" fill="${color}"/>` : '';
    const lab = (i % labelEvery === 0 || i === n - 1) ? `<text x="${cx}" y="${H - 6}" class="ax" text-anchor="middle">${esc(it.label)}</text>` : '';
    return `<g class="bar">${path}<rect class="hit" x="${cx - slot / 2}" y="${padT}" width="${slot}" height="${plotH}" data-tip="${esc(it.tip)}"/>${lab}</g>`;
  }).join('');
  return `<div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(ariaLabel)}">${grid}<line x1="${padL}" x2="${W - padR}" y1="${padT + plotH}" y2="${padT + plotH}" class="base"/>${bars}</svg><div class="chart-tip" hidden></div></div>`;
}

/**
 * points: [{x: timestamp, y, tip, label}] sorted by x. Single series line + dots.
 */
export function lineChart({ points, fmtY = (v) => String(v), color = '#237DA7', height = 170, invert = false, ariaLabel = '', xLabel = (p) => p.label }) {
  const W = 340, H = height, padT = 14, padB = 24, padL = 10, padR = 34;
  const plotW = W - padL - padR, plotH = H - padT - padB;
  const ys = points.map((p) => p.y);
  const max = niceMax(Math.max(...ys, 0));
  const n = points.length;
  // evenly spaced by record order keeps sparse logs readable; RTL: first record on the right
  const inset = 12;
  const xAt = (i) => (n === 1 ? padL + plotW / 2 : W - padR - inset - ((plotW - 2 * inset) * i) / (n - 1));
  const yAt = (v) => invert ? padT + plotH * (v / max) : padT + plotH * (1 - v / max);
  const grid = [0, 0.5, 1].map((f) => {
    const v = max * f; const y = yAt(v);
    return `<line x1="${padL}" x2="${W - padR}" y1="${y}" y2="${y}" class="grid"/><text x="${W - padR + 4}" y="${y + 3.5}" class="ax" text-anchor="start">${esc(fmtY(v))}</text>`;
  }).join('');
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${xAt(i).toFixed(1)},${yAt(p.y).toFixed(1)}`).join(' ');
  const area = n > 1 ? `<path d="${d} L${xAt(n - 1)},${invert ? padT : padT + plotH} L${xAt(0)},${invert ? padT : padT + plotH} Z" fill="${color}" opacity=".08"/>` : '';
  const step = Math.max(1, Math.ceil(n / 5));
  const dots = points.map((p, i) => {
    const x = xAt(i), y = yAt(p.y);
    const lab = (i % step === 0 || i === n - 1) ? `<text x="${x}" y="${H - 6}" class="ax" text-anchor="middle">${esc(xLabel(p))}</text>` : '';
    return `<g><circle cx="${x}" cy="${y}" r="4" fill="${color}" stroke="#fff" stroke-width="2"/>${lab}<rect class="hit" x="${x - Math.max(12, plotW / n / 2)}" y="${padT - 6}" width="${Math.max(24, plotW / n)}" height="${plotH + 12}" data-tip="${esc(p.tip)}"/></g>`;
  }).join('');
  return `<div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(ariaLabel)}">${grid}${area}<path d="${d}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>${dots}</svg><div class="chart-tip" hidden></div></div>`;
}

/** Delegated tooltip handling for every chart inside root. */
export function bindCharts(root) {
  root.querySelectorAll('.chart').forEach((ch) => {
    const tip = ch.querySelector('.chart-tip');
    const show = (e) => {
      const t = e.target.closest('.hit');
      if (!t) return;
      ch.querySelectorAll('.hit.on').forEach((h) => h.classList.remove('on'));
      t.classList.add('on');
      tip.textContent = t.dataset.tip;
      tip.hidden = false;
      const cr = ch.getBoundingClientRect(), tr = t.getBoundingClientRect();
      const x = tr.left + tr.width / 2 - cr.left;
      tip.style.left = `${Math.max(60, Math.min(cr.width - 60, x))}px`;
    };
    ch.addEventListener('pointerover', show);
    ch.addEventListener('click', show);
    ch.addEventListener('pointerleave', () => { tip.hidden = true; ch.querySelectorAll('.hit.on').forEach((h) => h.classList.remove('on')); });
  });
}

export function download(name, content, type = 'application/json') {
  const blob = content instanceof Blob ? content : new Blob([content], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
