// Breathe — pure domain logic. No DOM, no storage: every function takes the
// state (and "now") explicitly so it can be unit-tested in Node.
//
// Timer rule: nothing here ever counts ticks. Every duration is derived from
// stored timestamps: elapsed = (end ?? now) - start.

export const SEC = 1000;
export const MIN = 60 * SEC;
export const HOUR = 60 * MIN;
export const DAY = 24 * HOUR;
export const URGE_MS = 5 * MIN;
export const SCHEMA_VERSION = 1;

export const DEFAULT_RATE = Object.freeze({ cigsPerDay: 20, cigsPerPack: 20, packPrice: 2.6, currency: 'JOD' });

export const CURRENCIES = ['JOD', 'USD', 'EUR', 'SAR', 'AED', 'KWD', 'QAR', 'BHD', 'OMR', 'EGP', 'ILS', 'IQD', 'LBP', 'SYP', 'TRY', 'GBP'];

export const DIVE_TYPES = [
  { id: 'cwt', label: 'عمق بالزعانف (CWT)' },
  { id: 'fim', label: 'سحب بالحبل (FIM)' },
  { id: 'cnf', label: 'بدون زعانف (CNF)' },
  { id: 'fun', label: 'استكشاف وترفيه' },
  { id: 'course', label: 'تدريب مع مدرّب' },
  { id: 'spear', label: 'صيد بالرمح' },
  { id: 'other', label: 'أخرى' },
];

export function uid(prefix = 'id') {
  const r = (typeof crypto !== 'undefined' && crypto.randomUUID) ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36);
  return `${prefix}_${r}`;
}

export function defaultState(now = Date.now()) {
  return {
    version: SCHEMA_VERSION,
    createdAt: now,
    onboarded: false,     // passed the welcome screen
    setupDone: false,     // saved smoking information
    profile: { name: '' },
    // Smoking-cost settings as dated periods. Each entry applies from `from`
    // until the next entry's `from`. Editing settings appends an entry, so
    // past periods keep the values that were true at the time.
    rates: [{ from: 0, ...DEFAULT_RATE }],
    attempts: [],   // {id, number, start, end|null, status:'active'|'ended', endReason, duration}
    gatherings: [], // {id, attemptId, start, end|null, status:'active'|'success'|'failed', duration}
    urges: [],      // {id, start, end, outcome:'overcome'|'still', completed:bool, actions:{}}
    activeUrge: null, // {id, start, actions:{}}
    dives: [],      // see normalizeDive
  };
}

// ---------- numbers & validation helpers ----------

const ARABIC_DIGITS = /[٠-٩۰-۹]/g;
/** Convert Arabic-Indic / Persian digits and the Arabic decimal separator to ASCII. */
export function latinDigits(str) {
  return String(str ?? '')
    .replace(ARABIC_DIGITS, (d) => String((d.charCodeAt(0) & 0xf) % 10))
    .replace(/٫/g, '.').replace(/٬/g, ',');
}

/** Parse a user-typed number (accepts Arabic digits and comma decimals). */
export function parseNum(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : NaN;
  const s = latinDigits(v).trim().replace(/,/g, '.');
  if (s === '' || !/^-?\d*\.?\d+$|^-?\d+\.?$/.test(s)) return NaN;
  return Number(s);
}

const round2 = (n) => Math.round(n * 100) / 100;

export function validateRate(input) {
  const errors = {};
  const cigsPerDay = parseNum(input.cigsPerDay);
  const cigsPerPack = parseNum(input.cigsPerPack);
  const packPrice = parseNum(input.packPrice);
  const currency = String(input.currency || '').toUpperCase().trim();
  if (!Number.isFinite(cigsPerDay) || cigsPerDay <= 0 || cigsPerDay > 200) errors.cigsPerDay = 'أدخل عدداً بين 1 و 200';
  if (!Number.isFinite(cigsPerPack) || cigsPerPack < 1 || cigsPerPack > 100 || !Number.isInteger(cigsPerPack)) errors.cigsPerPack = 'أدخل عدداً صحيحاً بين 1 و 100';
  if (!Number.isFinite(packPrice) || packPrice <= 0 || packPrice > 100000) errors.packPrice = 'أدخل سعراً أكبر من 0';
  if (!/^[A-Z]{3}$/.test(currency)) errors.currency = 'اختر العملة';
  const ok = Object.keys(errors).length === 0;
  return { ok, errors, value: ok ? { cigsPerDay, cigsPerPack, packPrice: round2(packPrice), currency } : null };
}

export function rateCosts(rate) {
  const perCig = rate.packPrice / rate.cigsPerPack;
  const daily = perCig * rate.cigsPerDay;
  return { perCig, daily, monthly: daily * 30, yearly: daily * 365 };
}

export function currentRate(state) {
  return state.rates[state.rates.length - 1];
}

/** Append a new rate period starting at `now` (keeps history intact). */
export function setRate(state, input, now = Date.now()) {
  const v = validateRate(input);
  if (!v.ok) return { ok: false, errors: v.errors };
  const last = currentRate(state);
  const same = last && last.cigsPerDay === v.value.cigsPerDay && last.cigsPerPack === v.value.cigsPerPack && last.packPrice === v.value.packPrice && last.currency === v.value.currency;
  if (same) return { ok: true, changed: false };
  // Before any attempt exists, the very first edit replaces the defaults for all time.
  const noHistory = state.attempts.length === 0 && state.rates.length === 1;
  if (noHistory) state.rates = [{ from: 0, ...v.value }];
  else state.rates.push({ from: now, ...v.value });
  return { ok: true, changed: true };
}

/**
 * Cigarettes avoided and money saved over [a, b], split by the rate periods
 * active during that interval. Money is grouped by currency.
 */
export function savingsBetween(state, a, b) {
  const out = { cigs: 0, money: {} };
  if (!(b > a)) return out;
  const rates = state.rates;
  for (let i = 0; i < rates.length; i++) {
    const r = rates[i];
    const segStart = Math.max(a, i === 0 ? -Infinity : r.from);
    const segEnd = Math.min(b, i + 1 < rates.length ? rates[i + 1].from : Infinity);
    if (segEnd <= segStart) continue;
    const cigs = ((segEnd - segStart) / DAY) * r.cigsPerDay;
    out.cigs += cigs;
    out.money[r.currency] = (out.money[r.currency] || 0) + cigs * (r.packPrice / r.cigsPerPack);
  }
  return out;
}

function addSavings(acc, s) {
  acc.cigs += s.cigs;
  for (const [c, v] of Object.entries(s.money)) acc.money[c] = (acc.money[c] || 0) + v;
  return acc;
}

// ---------- attempts ----------

export const attemptEnd = (att, now) => (att.end ?? now);
export const attemptDuration = (att, now) => Math.max(0, attemptEnd(att, now) - att.start);

export function activeAttempt(state) {
  return state.attempts.find((a) => a.status === 'active') || null;
}

export function lastEndedAttempt(state) {
  let last = null;
  for (const a of state.attempts) if (a.status === 'ended' && (!last || a.end > last.end)) last = a;
  return last;
}

/** Earliest allowed start for a new attempt (attempts never overlap). */
export function minStartForNewAttempt(state) {
  const last = lastEndedAttempt(state);
  return last ? last.end : -Infinity;
}

export function startAttempt(state, start, now = Date.now()) {
  if (activeAttempt(state)) return { ok: false, error: 'توجد محاولة جارية بالفعل' };
  start = Math.floor(Number(start));
  if (!Number.isFinite(start)) return { ok: false, error: 'وقت البداية غير صالح' };
  if (start > now + 1000) return { ok: false, error: 'لا يمكن أن تبدأ المحاولة في المستقبل' };
  if (start < minStartForNewAttempt(state)) return { ok: false, error: 'لا يمكن أن تبدأ قبل نهاية المحاولة السابقة' };
  const number = state.attempts.reduce((m, a) => Math.max(m, a.number || 0), 0) + 1;
  const att = { id: uid('att'), number, start: Math.min(start, now), end: null, status: 'active', endReason: null, duration: null };
  state.attempts.push(att);
  return { ok: true, attempt: att };
}

/**
 * End the active attempt at `now`. Archives it with exact end timestamp and
 * final duration. Any gathering still running inside it is marked unsuccessful.
 */
export function endAttempt(state, now = Date.now(), reason = 'manual') {
  const att = activeAttempt(state);
  if (!att) return { ok: false, error: 'لا توجد محاولة جارية' };
  const end = Math.max(now, att.start);
  att.end = end;
  att.status = 'ended';
  att.endReason = reason;
  att.duration = end - att.start;
  const g = activeGathering(state);
  if (g && g.attemptId === att.id) {
    g.end = end; g.status = 'failed'; g.duration = end - g.start;
  }
  return { ok: true, attempt: att };
}

export function deleteAttempt(state, id) {
  const att = state.attempts.find((a) => a.id === id);
  if (!att || att.status === 'active') return { ok: false };
  state.attempts = state.attempts.filter((a) => a.id !== id);
  state.gatherings = state.gatherings.filter((g) => g.attemptId !== id);
  return { ok: true };
}

export function attemptSavings(state, att, now = Date.now()) {
  return savingsBetween(state, att.start, attemptEnd(att, now));
}

/** All-time smoking totals. Only time inside attempts counts; attempts never overlap. */
export function smokingTotals(state, now = Date.now()) {
  const list = state.attempts;
  let total = 0, longest = null;
  const sav = { cigs: 0, money: {} };
  for (const a of list) {
    const d = attemptDuration(a, now);
    total += d;
    if (!longest || d > longest.duration) longest = { attempt: a, duration: d };
    addSavings(sav, attemptSavings(state, a, now));
  }
  return {
    count: list.length,
    endedCount: list.filter((a) => a.status === 'ended').length,
    totalMs: total,
    averageMs: list.length ? total / list.length : 0,
    longest,
    cigs: sav.cigs,
    money: sav.money,
  };
}

/** Smoke-free time and savings that fall inside the window [a, b] (clipped). */
export function smokingWithin(state, a, b, now = Date.now()) {
  let ms = 0;
  const sav = { cigs: 0, money: {} };
  for (const att of state.attempts) {
    const s = Math.max(a, att.start);
    const e = Math.min(b, attemptEnd(att, now), now);
    if (e > s) { ms += e - s; addSavings(sav, savingsBetween(state, s, e)); }
  }
  return { ms, cigs: sav.cigs, money: sav.money };
}

// ---------- smoking milestones ----------

export const SMOKE_MILESTONES = [
  { id: 'h1', ms: 1 * HOUR, n: 1, unit: 'ساعة', label: 'الساعة الأولى' },
  { id: 'h6', ms: 6 * HOUR, n: 6, unit: 'ساعات', label: 'نصف نهار' },
  { id: 'h12', ms: 12 * HOUR, n: 12, unit: 'ساعة', label: 'نهار كامل تقريباً' },
  { id: 'h24', ms: 24 * HOUR, n: 24, unit: 'ساعة', label: 'اليوم الأول' },
  { id: 'd3', ms: 3 * DAY, n: 3, unit: 'أيام', label: 'تجاوزت الذروة' },
  { id: 'd7', ms: 7 * DAY, n: 7, unit: 'أيام', label: 'أسبوع كامل' },
  { id: 'd14', ms: 14 * DAY, n: 14, unit: 'يوماً', label: 'أسبوعان' },
  { id: 'd30', ms: 30 * DAY, n: 30, unit: 'يوماً', label: 'شهر كامل' },
  { id: 'd90', ms: 90 * DAY, n: 90, unit: 'يوماً', label: 'ثلاثة أشهر' },
  { id: 'd180', ms: 180 * DAY, n: 180, unit: 'يوماً', label: 'نصف سنة' },
  { id: 'd365', ms: 365 * DAY, n: 365, unit: 'يوماً', label: 'سنة كاملة' },
];

/**
 * A milestone is achieved once any single attempt (active or archived) reached
 * it. Achievements therefore survive the end of an attempt.
 */
export function smokeAchievements(state, now = Date.now()) {
  const sorted = [...state.attempts].sort((x, y) => x.start - y.start);
  const active = activeAttempt(state);
  const activeMs = active ? attemptDuration(active, now) : 0;
  return SMOKE_MILESTONES.map((m) => {
    let achievedAt = null;
    for (const a of sorted) {
      if (attemptDuration(a, now) >= m.ms) { achievedAt = a.start + m.ms; break; }
    }
    return { ...m, achieved: achievedAt !== null, achievedAt, progress: Math.min(1, activeMs / m.ms) };
  });
}

/** Next milestone for the active attempt and progress toward it (0..1). */
export function nextMilestone(elapsed) {
  let prev = 0;
  for (const m of SMOKE_MILESTONES) {
    if (elapsed < m.ms) return { milestone: m, progress: (elapsed - prev) / (m.ms - prev), prevMs: prev };
    prev = m.ms;
  }
  return { milestone: null, progress: 1, prevMs: prev };
}

// ---------- youth gathering challenge ----------

export function activeGathering(state) {
  return state.gatherings.find((g) => g.status === 'active') || null;
}

export function startGathering(state, now = Date.now()) {
  const att = activeAttempt(state);
  if (!att) return { ok: false, error: 'ابدأ محاولة إقلاع أولاً' };
  if (activeGathering(state)) return { ok: false, error: 'توجد جلسة جارية بالفعل' };
  const g = { id: uid('gat'), attemptId: att.id, start: Math.max(now, att.start), end: null, status: 'active', duration: null };
  state.gatherings.push(g);
  return { ok: true, gathering: g };
}

/** End the running gathering successfully. The quit attempt keeps running. */
export function endGatheringSuccess(state, now = Date.now()) {
  const g = activeGathering(state);
  if (!g) return { ok: false, error: 'لا توجد جلسة جارية' };
  g.end = Math.max(now, g.start); g.status = 'success'; g.duration = g.end - g.start;
  return { ok: true, gathering: g };
}

/** Smoking happened during the gathering: gathering fails and the attempt is archived. */
export function smokedDuringGathering(state, now = Date.now()) {
  const g = activeGathering(state);
  if (!g) return { ok: false, error: 'لا توجد جلسة جارية' };
  const r = endAttempt(state, now, 'gathering');
  if (!r.ok) { // defensive: orphaned gathering
    g.end = Math.max(now, g.start); g.status = 'failed'; g.duration = g.end - g.start;
  }
  return { ok: true, gathering: g, attempt: r.attempt || null };
}

export function gatheringDuration(g, now) { return Math.max(0, (g.end ?? now) - g.start); }

export function gatheringStats(state) {
  const done = state.gatherings.filter((g) => g.status !== 'active');
  const ok = done.filter((g) => g.status === 'success');
  return {
    total: done.length,
    successful: ok.length,
    failed: done.length - ok.length,
    successMs: ok.reduce((s, g) => s + g.duration, 0),
    longestMs: ok.reduce((m, g) => Math.max(m, g.duration), 0),
  };
}

// ---------- urge resistance (independent 5-minute timer) ----------

export const URGE_ACTIONS = [
  { id: 'breathe', label: 'تنفس بعمق', hint: 'شهيق هادئ من الأنف وزفير طويل من الفم' },
  { id: 'water', label: 'اشرب الماء', hint: 'كوب ماء بارد على رشفات بطيئة' },
  { id: 'move', label: 'تحرك قليلاً', hint: 'امشِ أو تمدد لدقيقتين' },
  { id: 'place', label: 'غيّر مكانك', hint: 'ابتعد عن المكان المرتبط بالتدخين' },
];

export function startUrge(state, now = Date.now()) {
  if (state.activeUrge) return { ok: true, urge: state.activeUrge };
  state.activeUrge = { id: uid('urg'), start: now, actions: {} };
  return { ok: true, urge: state.activeUrge };
}

export function urgeRemaining(urge, now) {
  return Math.max(0, urge.start + URGE_MS - now);
}

export function toggleUrgeAction(state, actionId, now = Date.now()) {
  const u = state.activeUrge;
  if (!u) return;
  if (u.actions[actionId]) delete u.actions[actionId];
  else u.actions[actionId] = now;
}

/** Save the session with the answer to "did you get past the urge?". */
export function finishUrge(state, outcome, now = Date.now()) {
  const u = state.activeUrge;
  if (!u) return { ok: false };
  if (outcome !== 'overcome' && outcome !== 'still') return { ok: false };
  const completed = urgeRemaining(u, now) === 0;
  const rec = { id: u.id, start: u.start, end: completed ? u.start + URGE_MS : now, outcome, completed, actions: { ...u.actions } };
  state.urges.push(rec);
  state.activeUrge = null;
  return { ok: true, urge: rec };
}

export function cancelUrge(state) { state.activeUrge = null; }

export function urgeStats(state) {
  const n = state.urges.length;
  const overcome = state.urges.filter((u) => u.outcome === 'overcome').length;
  return { total: n, overcome, still: n - overcome, rate: n ? overcome / n : 0 };
}

// ---------- freediving records (manual only) ----------

/** "1:45" | "105" | "1.45"? -> seconds. Accepts m:ss or plain seconds. */
export function parseHold(minutes, seconds) {
  const m = minutes === '' || minutes == null ? 0 : parseNum(minutes);
  const s = seconds === '' || seconds == null ? 0 : parseNum(seconds);
  if (!Number.isFinite(m) || !Number.isFinite(s) || m < 0 || s < 0 || s >= 60 || !Number.isInteger(m)) return NaN;
  return Math.round(m * 60 + s);
}

export function validateDive(input, now = Date.now()) {
  const errors = {};
  const date = String(input.date || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) errors.date = 'اختر تاريخ الغوصة';
  else {
    const [y, mo, d] = date.split('-').map(Number);
    const t = new Date(y, mo - 1, d).getTime();
    if (Number.isNaN(t)) errors.date = 'تاريخ غير صالح';
    else if (t > now) errors.date = 'لا يمكن تسجيل غوصة في المستقبل';
  }
  const location = String(input.location || '').trim();
  if (!location) errors.location = 'أدخل موقع الغوص';
  else if (location.length > 80) errors.location = 'الاسم طويل جداً';

  let depth = null;
  if (input.depth !== '' && input.depth != null) {
    depth = parseNum(input.depth);
    if (!Number.isFinite(depth) || depth < 0 || depth > 250) errors.depth = 'أدخل عمقاً بين 0 و 250 متراً';
    else depth = Math.round(depth * 10) / 10;
  }
  let holdSec = null;
  const hm = input.holdMin, hs = input.holdSec;
  if ((hm !== '' && hm != null) || (hs !== '' && hs != null)) {
    holdSec = parseHold(hm, hs);
    if (!Number.isFinite(holdSec) || holdSec > 20 * 60) errors.hold = 'أدخل الدقائق والثواني (0–59)';
  }
  if (depth === null && holdSec === null && !errors.depth && !errors.hold) errors.depth = 'أدخل العمق أو مدة حبس النفس على الأقل';
  const type = DIVE_TYPES.some((t) => t.id === input.type) ? input.type : null;
  if (!type) errors.type = 'اختر نوع الغوصة';
  const notes = String(input.notes || '').trim().slice(0, 1000);
  const ok = Object.keys(errors).length === 0;
  return { ok, errors, value: ok ? { date, location, depth, holdSec, type, notes, buddy: !!input.buddy } : null };
}

export function addDive(state, input, attachments = [], now = Date.now()) {
  const v = validateDive(input, now);
  if (!v.ok) return { ok: false, errors: v.errors };
  const dive = { id: uid('dive'), ...v.value, attachments, createdAt: now, updatedAt: now };
  state.dives.push(dive);
  return { ok: true, dive };
}

export function updateDive(state, id, input, attachments, now = Date.now()) {
  const dive = state.dives.find((d) => d.id === id);
  if (!dive) return { ok: false, errors: { _: 'السجل غير موجود' } };
  const v = validateDive(input, now);
  if (!v.ok) return { ok: false, errors: v.errors };
  Object.assign(dive, v.value, { attachments: attachments ?? dive.attachments, updatedAt: now });
  return { ok: true, dive };
}

export function deleteDive(state, id) {
  const dive = state.dives.find((d) => d.id === id);
  if (!dive) return { ok: false };
  state.dives = state.dives.filter((d) => d.id !== id);
  return { ok: true, dive };
}

export const diveTime = (d) => { const [y, m, dd] = d.date.split('-').map(Number); return new Date(y, m - 1, dd).getTime(); };

export function sortedDives(state) {
  return [...state.dives].sort((a, b) => diveTime(a) - diveTime(b) || a.createdAt - b.createdAt);
}

export function diveStats(dives) {
  let maxDepth = null, bestHold = null, last = null;
  for (const d of dives) {
    if (d.depth != null && (maxDepth === null || d.depth > maxDepth.depth)) maxDepth = d;
    if (d.holdSec != null && (bestHold === null || d.holdSec > bestHold.holdSec)) bestHold = d;
    if (!last || diveTime(d) > diveTime(last) || (diveTime(d) === diveTime(last) && d.createdAt > last.createdAt)) last = d;
  }
  return {
    total: dives.length,
    maxDepth: maxDepth ? maxDepth.depth : null,
    bestHold: bestHold ? bestHold.holdSec : null,
    last,
    locations: new Set(dives.map((d) => d.location.trim().toLowerCase())).size,
  };
}

/**
 * Freediving milestones reward consistent, supervised, documented diving —
 * never depth or breath-hold targets, so they cannot push anyone past limits.
 */
export const DIVE_MILESTONES = [
  { id: 'first', label: 'أول سجل', desc: 'سجّلت أول غوصة في دفترك', test: (s) => s.total >= 1, goal: 1, val: (s) => s.total },
  { id: 'log5', label: '5 غوصات', desc: 'خمس غوصات موثقة', test: (s) => s.total >= 5, goal: 5, val: (s) => s.total },
  { id: 'log10', label: '10 غوصات', desc: 'عشر غوصات موثقة', test: (s) => s.total >= 10, goal: 10, val: (s) => s.total },
  { id: 'log25', label: '25 غوصة', desc: 'دفتر غوص غني', test: (s) => s.total >= 25, goal: 25, val: (s) => s.total },
  { id: 'log50', label: '50 غوصة', desc: 'التزام طويل بالبحر', test: (s) => s.total >= 50, goal: 50, val: (s) => s.total },
  { id: 'buddy5', label: 'رفيق دائم', desc: '5 غوصات مع رفيق مراقب', test: (s) => s.buddy >= 5, goal: 5, val: (s) => s.buddy },
  { id: 'buddy20', label: 'سلامة أولاً', desc: '20 غوصة مع رفيق مراقب', test: (s) => s.buddy >= 20, goal: 20, val: (s) => s.buddy },
  { id: 'places3', label: 'مستكشف', desc: 'غصت في 3 مواقع مختلفة', test: (s) => s.places >= 3, goal: 3, val: (s) => s.places },
  { id: 'places7', label: 'رحّالة البحر', desc: 'غصت في 7 مواقع مختلفة', test: (s) => s.places >= 7, goal: 7, val: (s) => s.places },
  { id: 'notes10', label: 'كاتب الأعماق', desc: '10 غوصات مع ملاحظات', test: (s) => s.notes >= 10, goal: 10, val: (s) => s.notes },
  { id: 'months3', label: 'انتظام', desc: 'غوص في 3 أشهر مختلفة', test: (s) => s.months >= 3, goal: 3, val: (s) => s.months },
];

export function diveAchievements(state) {
  const sorted = sortedDives(state);
  const acc = { total: 0, buddy: 0, notes: 0, places: 0, months: 0 };
  const places = new Set(), months = new Set();
  const achievedAt = {};
  for (const d of sorted) {
    acc.total++;
    if (d.buddy) acc.buddy++;
    if (d.notes) acc.notes++;
    places.add(d.location.trim().toLowerCase()); acc.places = places.size;
    months.add(d.date.slice(0, 7)); acc.months = months.size;
    for (const m of DIVE_MILESTONES) if (!achievedAt[m.id] && m.test(acc)) achievedAt[m.id] = diveTime(d);
  }
  return DIVE_MILESTONES.map((m) => ({ id: m.id, label: m.label, desc: m.desc, goal: m.goal, value: Math.min(m.goal, m.val(acc)), achieved: !!achievedAt[m.id], achievedAt: achievedAt[m.id] || null }));
}

// ---------- statistics periods ----------

function startOfDay(t) { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); }
function addDays(t, n) { const d = new Date(t); d.setDate(d.getDate() + n); return d.getTime(); }

/**
 * Buckets for a period, in local time. week = last 7 days, month = last 30
 * days (both by day), year = last 12 calendar months.
 */
export function periodBuckets(kind, now = Date.now()) {
  const out = [];
  if (kind === 'year') {
    const d = new Date(now); d.setDate(1); d.setHours(0, 0, 0, 0);
    for (let i = 11; i >= 0; i--) {
      const s = new Date(d.getFullYear(), d.getMonth() - i, 1).getTime();
      const e = new Date(d.getFullYear(), d.getMonth() - i + 1, 1).getTime();
      out.push({ start: s, end: e });
    }
  } else {
    const days = kind === 'month' ? 30 : 7;
    const today = startOfDay(now);
    for (let i = days - 1; i >= 0; i--) {
      const s = addDays(today, -i);
      out.push({ start: s, end: addDays(s, 1) });
    }
  }
  return out;
}

export function smokingPeriod(state, kind, now = Date.now()) {
  const buckets = periodBuckets(kind, now).map((b) => ({ ...b, ...smokingWithin(state, b.start, b.end, now) }));
  const from = buckets[0].start, to = buckets[buckets.length - 1].end;
  const tot = smokingWithin(state, from, to, now);
  const inPeriod = state.attempts.filter((a) => a.start < to && attemptEnd(a, now) > from);
  return { buckets, from, to, ...tot, attempts: inPeriod };
}

export function divePeriod(state, kind, now = Date.now()) {
  const buckets = periodBuckets(kind, now);
  const from = buckets[0].start, to = buckets[buckets.length - 1].end;
  const dives = sortedDives(state).filter((d) => { const t = diveTime(d); return t >= from && t < to; });
  const bk = buckets.map((b) => {
    const ds = dives.filter((d) => { const t = diveTime(d); return t >= b.start && t < b.end; });
    return { ...b, count: ds.length };
  });
  return { buckets: bk, from, to, dives, stats: diveStats(dives) };
}

// ---------- state integrity ----------

/** Validate & repair a state object loaded from storage or a backup file. */
export function normalizeState(raw) {
  if (!raw || typeof raw !== 'object') throw new Error('ملف غير صالح');
  const s = { ...defaultState(raw.createdAt || Date.now()), ...raw };
  for (const k of ['rates', 'attempts', 'gatherings', 'urges', 'dives']) if (!Array.isArray(s[k])) throw new Error(`الحقل ${k} غير صالح`);
  if (!s.rates.length) s.rates = [{ from: 0, ...DEFAULT_RATE }];
  s.rates.sort((a, b) => a.from - b.from);
  for (const r of s.rates) if (!validateRate(r).ok) throw new Error('إعدادات التدخين في الملف غير صالحة');
  for (const a of s.attempts) {
    if (typeof a.start !== 'number' || !a.id) throw new Error('سجل محاولة غير صالح');
    if (a.status === 'ended' && typeof a.end !== 'number') throw new Error('سجل محاولة غير مكتمل');
  }
  // only one active attempt may exist: keep the latest, archive older ones defensively
  const actives = s.attempts.filter((a) => a.status === 'active').sort((a, b) => b.start - a.start);
  for (const a of actives.slice(1)) { a.status = 'ended'; a.end = a.end ?? actives[0].start; a.duration = a.end - a.start; a.endReason = a.endReason || 'repaired'; }
  const ag = s.gatherings.filter((g) => g.status === 'active');
  for (const g of ag.slice(1)) { g.status = 'failed'; g.end = g.end ?? g.start; g.duration = g.end - g.start; }
  for (const d of s.dives) { if (!d.id || !d.date) throw new Error('سجل غوص غير صالح'); if (!Array.isArray(d.attachments)) d.attachments = []; }
  if (!s.profile || typeof s.profile !== 'object') s.profile = { name: '' };
  s.version = SCHEMA_VERSION;
  return s;
}
