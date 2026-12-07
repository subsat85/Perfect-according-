// Formatting. Every number the user sees goes through here and is rendered
// with English (Latin) digits, including Arabic date strings.
import { latinDigits, DAY, HOUR, MIN, SEC } from './core.js';

const LOCALE = 'ar-u-nu-latn';
const nf0 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const nf1 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });
const nf2 = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const L = latinDigits;
export const pad = (n) => String(Math.floor(n)).padStart(2, '0');
export const int = (n) => nf0.format(Math.floor(n + 1e-9));
export const num1 = (n) => nf1.format(n);
export const money = (n) => nf2.format(n);

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/** "12.34 JOD" — wrapped LTR so the currency stays after the value. */
export function moneyHTML(amount, currency) {
  return `<bdi class="num" dir="ltr">${money(amount)} <small>${esc(currency)}</small></bdi>`;
}

/** Money map {JOD: x, USD: y} -> HTML, current currency first. */
export function moneyMapHTML(map, mainCurrency) {
  const keys = Object.keys(map);
  if (!keys.length) return moneyHTML(0, mainCurrency);
  keys.sort((a, b) => (a === mainCurrency ? -1 : b === mainCurrency ? 1 : 0));
  return keys.map((k) => moneyHTML(map[k], k)).join('<span class="sep"> + </span>');
}

export function split(ms) {
  ms = Math.max(0, ms);
  return { d: Math.floor(ms / DAY), h: Math.floor((ms % DAY) / HOUR), m: Math.floor((ms % HOUR) / MIN), s: Math.floor((ms % MIN) / SEC) };
}

/** Arabic unit word for a day count (digits stay English). */
export const dayUnit = (d) => (d === 2 ? 'يومان' : d >= 3 && d <= 10 ? 'أيام' : d >= 11 ? 'يوماً' : 'يوم');

/** Compact Arabic duration with English digits: "3 ي 4 س 12 د". */
export function dur(ms, { seconds = false } = {}) {
  const { d, h, m, s } = split(ms);
  const parts = [];
  if (d) parts.push(`${int(d)} ي`);
  if (h || d) parts.push(`${h} س`);
  parts.push(`${m} د`);
  if (seconds || (!d && !h && !m)) parts.push(`${s} ث`);
  return parts.join(' ');
}

/** Clock-style duration: 2:04:09 or 04:09 */
export function clock(ms, { hours = false } = {}) {
  const t = Math.floor(Math.max(0, ms) / 1000);
  const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
  return (h || hours) ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

/** Breath-hold seconds -> m:ss */
export const hold = (sec) => (sec == null ? '—' : `${Math.floor(sec / 60)}:${pad(sec % 60)}`);

const fDate = new Intl.DateTimeFormat(LOCALE, { year: 'numeric', month: 'long', day: 'numeric' });
const fDateShort = new Intl.DateTimeFormat(LOCALE, { month: 'short', day: 'numeric' });
const fWeekday = new Intl.DateTimeFormat(LOCALE, { weekday: 'long' });
const fWeekdayShort = new Intl.DateTimeFormat(LOCALE, { weekday: 'short' });
const fTime = new Intl.DateTimeFormat(LOCALE, { hour: 'numeric', minute: '2-digit' });
const fTimeSec = new Intl.DateTimeFormat(LOCALE, { hour: 'numeric', minute: '2-digit', second: '2-digit' });
const fMonth = new Intl.DateTimeFormat(LOCALE, { month: 'short' });
const fMonthYear = new Intl.DateTimeFormat(LOCALE, { month: 'long', year: 'numeric' });

export const date = (t) => L(fDate.format(t));
export const dateShort = (t) => L(fDateShort.format(t));
export const weekday = (t) => L(fWeekday.format(t));
export const weekdayShort = (t) => L(fWeekdayShort.format(t));
export const time = (t) => L(fTime.format(t));
export const timeSec = (t) => L(fTimeSec.format(t));
export const monthShort = (t) => L(fMonth.format(t));
export const monthYear = (t) => L(fMonthYear.format(t));
export const dateTime = (t) => `${date(t)} • ${time(t)}`;

/** ISO yyyy-mm-dd (local) */
export function isoDate(t) {
  const d = new Date(t);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
/** value for <input type=datetime-local> (local) */
export function localInput(t) {
  const d = new Date(t);
  return `${isoDate(t)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
export function parseLocalInput(v) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(L(v || ''));
  if (!m) return NaN;
  return new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]).getTime();
}
export function dateFromIso(iso) { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d).getTime(); }

export const tz = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return ''; } };
