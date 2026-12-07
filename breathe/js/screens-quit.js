// Screens: Home, Active attempt, Attempts history, Challenges hub,
// Urge resistance, Youth gathering challenge.
import * as C from './core.js';
import * as F from './fmt.js';
import * as S from './store.js';
import { icon, logo } from './icons.js';
import { header, ring, setRing, setText, stat, empty, sheet, confirmDialog, toast, $, $$ } from './ui.js';

const rateNow = (st) => C.currentRate(st);

// ---------- shared: start a new attempt ----------
export async function startAttemptFlow(refresh) {
  const st = S.get();
  const minStart = C.minStartForNewAttempt(st);
  const now = Date.now();
  const res = await sheet({
    html: `<h2>بدء محاولة جديدة</h2>
      <p class="muted">متى توقفت عن التدخين؟ يُحسب الوقت من هذه اللحظة بدقة الثانية.</p>
      <div class="choice-list">
        <label class="choice"><input type="radio" name="when" value="now" checked><span>${icon('play')}<b>الآن</b><small>${F.dateTime(now)}</small></span></label>
        <label class="choice"><input type="radio" name="when" value="past"><span>${icon('calendar')}<b>في وقت سابق</b><small>حدد التاريخ والوقت</small></span></label>
      </div>
      <div class="field past-field" hidden>
        <label for="startAt">تاريخ ووقت البداية</label>
        <input id="startAt" type="datetime-local" lang="en" dir="ltr" value="${F.localInput(now)}" max="${F.localInput(now)}" ${Number.isFinite(minStart) ? `min="${F.localInput(minStart + 60000)}"` : ''}>
        ${Number.isFinite(minStart) ? `<small class="hint">بعد نهاية المحاولة السابقة: ${F.dateTime(minStart)}</small>` : ''}
        <small class="err" id="startErr"></small>
      </div>
      <div class="sheet-actions"><button class="btn btn-primary" id="goStart">${icon('play')} ابدأ المحاولة</button><button class="btn btn-ghost" data-close="">إلغاء</button></div>`,
    mount(el, close) {
      const past = $('.past-field', el);
      $$('input[name=when]', el).forEach((r) => r.addEventListener('change', () => { past.hidden = r.value !== 'past' || !r.checked; }));
      $('#goStart', el).addEventListener('click', () => {
        const when = $('input[name=when]:checked', el).value;
        const t = Date.now();
        let start = t;
        if (when === 'past') {
          start = F.parseLocalInput($('#startAt', el).value);
          if (!Number.isFinite(start)) { setText('#startErr', 'اختر تاريخاً ووقتاً صحيحين', el); return; }
        }
        const r = S.update((s) => C.startAttempt(s, start, t));
        if (!r.ok) { setText('#startErr', r.error, el); past.hidden = false; return; }
        close(r.attempt);
      });
    },
  });
  if (res) { toast(`بدأت المحاولة رقم ${res.number} — بالتوفيق`); refresh(); }
}

// ---------- shared: end the active attempt ----------
export async function endAttemptFlow(refresh) {
  const st = S.get();
  const att = C.activeAttempt(st);
  if (!att) return;
  const now = Date.now();
  const g = C.activeGathering(st);
  const ok = await confirmDialog({
    title: 'إنهاء المحاولة الحالية؟',
    tone: 'danger', icon: 'flag',
    text: 'سيتم حفظ وقت الانتهاء الدقيق وأرشفة المحاولة. لن يُحذف أي سجل سابق.',
    body: `<div class="kv card-soft">
      <div><span>المحاولة</span><b>رقم ${att.number}</b></div>
      <div><span>البداية</span><b>${F.dateTime(att.start)}</b></div>
      <div><span>المدة حتى الآن</span><b>${F.dur(now - att.start, { seconds: true })}</b></div>
      ${g ? '<div class="warn-row">توجد جلسة شباب جارية وستُسجّل كجلسة غير ناجحة.</div>' : ''}
    </div>`,
    ok: 'نعم، أنهيت المحاولة', cancel: 'تراجع',
  });
  if (!ok) return;
  const r = S.update((s) => C.endAttempt(s, Date.now(), 'manual'));
  if (r.ok) { await summarySheet(r.attempt); refresh(); }
}

async function summarySheet(att) {
  const st = S.get();
  const sv = C.attemptSavings(st, att);
  const v = await sheet({
    html: `<div class="dialog-ic mint">${icon('wave')}</div>
      <h2>تمت أرشفة المحاولة رقم ${att.number}</h2>
      <p class="muted">كل دقيقة بدون تدخين محفوظة في سجلك. ابدأ من جديد متى كنت مستعداً.</p>
      <div class="kv card-soft">
        <div><span>المدة النهائية</span><b>${F.dur(att.duration, { seconds: true })}</b></div>
        <div><span>البداية</span><b>${F.dateTime(att.start)}</b></div>
        <div><span>النهاية</span><b>${F.dateTime(att.end)}</b></div>
        <div><span>سجائر تجنبتها</span><b>${F.int(sv.cigs)}</b></div>
        <div><span>المال الذي وفرته</span><b>${F.moneyMapHTML(sv.money, rateNow(st).currency)}</b></div>
      </div>
      <div class="sheet-actions"><button class="btn btn-primary" data-close="new">${icon('play')} ابدأ محاولة جديدة</button><button class="btn btn-ghost" data-close="">لاحقاً</button></div>`,
  });
  if (v === 'new') await startAttemptFlow(() => {});
}

function timerDigits(prefix) {
  return `<div class="digits" dir="ltr">
    <div><b id="${prefix}-d">0</b><span>يوم</span></div>
    <div><b id="${prefix}-h">00</b><span>ساعة</span></div>
    <div><b id="${prefix}-m">00</b><span>دقيقة</span></div>
    <div><b id="${prefix}-s">00</b><span>ثانية</span></div>
  </div>`;
}
function tickDigits(prefix, ms) {
  const p = F.split(ms);
  setText(`#${prefix}-d`, F.int(p.d)); setText(`#${prefix}-h`, F.pad(p.h)); setText(`#${prefix}-m`, F.pad(p.m)); setText(`#${prefix}-s`, F.pad(p.s));
}

// =================================================================
// SCREEN 03 — HOME
// =================================================================
export function home({ refresh }) {
  const st = S.get();
  const now = Date.now();
  const att = C.activeAttempt(st);
  const rate = rateNow(st);
  const gs = C.gatheringStats(st);
  const ds = C.diveStats(st.dives);
  const last = C.lastEndedAttempt(st);
  const name = st.profile.name ? `، ${F.esc(st.profile.name)}` : '';
  const hour = new Date(now).getHours();
  const greet = hour < 12 ? 'صباح الخير' : 'مساء الخير';

  const hero = att ? `
    <a class="timer-hero" href="#/attempt" aria-label="تفاصيل المحاولة الحالية">
      <div class="timer-ring">
        ${ring({ id: 'homeRing', size: 280, stroke: 12, progress: 0, track: 'rgba(255,255,255,.75)' })}
        <div class="timer-center">
          <span class="timer-kicker">بدون تدخين منذ</span>
          <div class="timer-days" dir="ltr"><b id="h-days">0</b></div>
          <span class="timer-unit" id="h-unit">يوم</span>
          <div class="timer-hms" dir="ltr" id="h-hms">00:00:00</div>
          <span class="timer-next" id="h-next"></span>
        </div>
      </div>
      <div class="timer-since">${icon('calendar')} بدأت ${F.weekday(att.start)}، ${F.date(att.start)} • ${F.timeSec(att.start)}</div>
      <div class="hms-row" dir="ltr" aria-hidden="true">
        <span><b id="h-d2">0</b> يوم</span><span><b id="h-h2">0</b> ساعة</span><span><b id="h-m2">0</b> دقيقة</span><span><b id="h-s2">0</b> ثانية</span>
      </div>
    </a>` : `
    <div class="timer-hero idle">
      <div class="timer-ring">
        ${ring({ id: 'homeRing', size: 280, stroke: 12, progress: 0 })}
        <div class="timer-center">
          <span class="timer-kicker">جاهز لبداية جديدة؟</span>
          <div class="timer-days" dir="ltr"><b>0</b></div>
          <span class="timer-unit">يوم</span>
          ${last ? `<span class="timer-next">آخر محاولة: ${F.dur(last.duration)}</span>` : '<span class="timer-next">ابدأ أول محاولة إقلاع</span>'}
        </div>
      </div>
      <button class="btn btn-primary btn-lg" id="startBtn">${icon('play')} ابدأ محاولة جديدة</button>
    </div>`;

  const html = `
  <section class="home">
    <div class="home-art" aria-hidden="true"></div>
    <header class="home-top">
      <div><p class="muted small">${F.weekday(now)}، ${F.date(now)}</p><h1>${greet}${name}</h1></div>
      ${logo({ size: 'sm', tagline: false })}
    </header>
    ${hero}

    <div class="stat-grid three">
      ${stat({ label: 'المال الموفر', value: `<span id="h-money">${F.moneyHTML(0, rate.currency)}</span>`, icon: 'coins', tone: 'peach' })}
      ${stat({ label: 'سجائر تجنبتها', value: `<span id="h-cigs" class="num">0</span>`, icon: 'noSmoke', tone: 'mint' })}
      ${stat({ label: 'جلسات ناجحة', value: `<span class="num">${F.int(gs.successful)}</span>`, icon: 'users', tone: 'blue' })}
    </div>

    <h2 class="section-title">ماذا تحتاج الآن؟</h2>
    <div class="actions">
      <a class="action peach" href="#/urge"><span class="action-ic">${icon('breath')}</span><b>مقاومة الرغبة</b><small>5 دقائق تمرّ بهدوء</small></a>
      <a class="action mint" href="#/gathering"><span class="action-ic">${icon('users')}</span><b>تحدي جلسات الشباب</b><small>${C.activeGathering(st) ? 'جلسة جارية الآن' : 'جلسة بدون تدخين'}</small></a>
      <a class="action blue" href="#/dive"><span class="action-ic">${icon('mask')}</span><b>الغوص الحر</b><small>دفتر غوصاتك</small></a>
    </div>

    <a class="art-banner" href="#/dive">
      <div class="art-banner-img"></div>
      <div class="art-banner-text"><b>تنفّس بعمق.. عش بحرية</b><span>كل يوم بدون تدخين هو نفس أعمق تحت الماء</span></div>
    </a>

    <div class="card dive-summary">
      <div class="card-head"><h3>${icon('mask')} ملخص الغوص الحر</h3><a href="#/dive" class="link">السجل ${icon('chevron')}</a></div>
      ${ds.total ? `<div class="mini-stats">
        <div><span>الغوصات</span><b class="num">${F.int(ds.total)}</b></div>
        <div><span>أقصى عمق</span><b class="num" dir="ltr">${ds.maxDepth != null ? `${F.num1(ds.maxDepth)} m` : '—'}</b></div>
        <div><span>أفضل حبس نفس</span><b class="num">${F.hold(ds.bestHold)}</b></div>
        <div><span>آخر غوصة</span><b class="num">${F.dateShort(C.diveTime(ds.last))}</b></div>
      </div>` : `<p class="muted">لم تسجّل أي غوصة بعد. <a href="#/dive/new" class="link">أضف أول غوصة</a></p>`}
    </div>
  </section>`;

  return {
    html,
    mount(root) { $('#startBtn', root)?.addEventListener('click', () => startAttemptFlow(refresh)); },
    tick(t) {
      const a = C.activeAttempt(S.get());
      if (!a) return;
      const ms = C.attemptDuration(a, t);
      const p = F.split(ms);
      setText('#h-days', F.int(p.d));
      setText('#h-unit', F.dayUnit(p.d));
      setText('#h-hms', `${F.pad(p.h)}:${F.pad(p.m)}:${F.pad(p.s)}`);
      setText('#h-d2', F.int(p.d)); setText('#h-h2', String(p.h)); setText('#h-m2', String(p.m)); setText('#h-s2', String(p.s));
      const nm = C.nextMilestone(ms);
      setRing('homeRing', nm.progress);
      setText('#h-next', nm.milestone ? `الهدف التالي: ${F.int(nm.milestone.n)} ${nm.milestone.unit}` : 'أتممت كل المراحل');
      const tot = C.smokingTotals(S.get(), t);
      const m = $('#h-money'); if (m) { const h = F.moneyMapHTML(tot.money, rateNow(S.get()).currency); if (m.innerHTML !== h) m.innerHTML = h; }
      setText('#h-cigs', F.int(tot.cigs));
    },
  };
}

// =================================================================
// SCREEN 04 — ACTIVE QUIT ATTEMPT
// =================================================================
export function attempt({ refresh }) {
  const st = S.get();
  const att = C.activeAttempt(st);
  const rate = rateNow(st);
  if (!att) {
    const last = C.lastEndedAttempt(st);
    return {
      html: `${header({ title: 'المحاولة الحالية', back: '#/home' })}
      <section class="page">
        ${empty({ title: 'لا توجد محاولة جارية', text: last ? `آخر محاولة (رقم ${last.number}) استمرت ${F.dur(last.duration)} وانتهت ${F.dateTime(last.end)}.` : 'ابدأ أول محاولة إقلاع، وسيبدأ العدّاد من اللحظة التي تحددها.', art: 'surface', action: `<button class="btn btn-primary" id="startBtn">${icon('play')} ابدأ محاولة جديدة</button>` })}
        <a class="btn btn-ghost block" href="#/history">${icon('attempts')} سجل المحاولات</a>
      </section>`,
      mount(root) { $('#startBtn', root).addEventListener('click', () => startAttemptFlow(refresh)); },
    };
  }
  const g = C.activeGathering(st);
  const html = `${header({ title: `المحاولة رقم ${att.number}`, sub: 'جارية الآن', back: '#/home' })}
  <section class="page attempt">
    <div class="attempt-hero">
      <div class="attempt-ring">
        ${ring({ id: 'attRing', size: 220, stroke: 10, progress: 0, grad: 'mint', track: 'rgba(255,255,255,.14)' })}
        <div class="attempt-ring-center"><span class="badge-num">#${att.number}</span><b id="a-pct" class="num">0%</b><small id="a-next">نحو الهدف التالي</small></div>
      </div>
      ${timerDigits('a')}
    </div>

    <div class="card kv">
      <div><span>${icon('calendar')} تاريخ البداية</span><b>${F.weekday(att.start)}، ${F.date(att.start)}</b></div>
      <div><span>${icon('clock')} وقت البداية</span><b>${F.timeSec(att.start)}</b></div>
      <div><span>${icon('stopwatch')} المدة المنقضية</span><b id="a-elapsed">—</b></div>
      <div><span>${icon('noSmoke')} سجائر تجنبتها</span><b id="a-cigs" class="num">0</b></div>
      <div><span>${icon('coins')} المال الموفر</span><b id="a-money">—</b></div>
      <div><span>${icon('info')} المنطقة الزمنية</span><b dir="ltr">${F.esc(F.tz())}</b></div>
    </div>

    ${g ? `<a class="card notice mint" href="#/gathering">${icon('users')}<div><b>جلسة شباب جارية</b><span>منذ ${F.time(g.start)} — اضغط للمتابعة</span></div></a>` : ''}

    <p class="muted small center">يُحسب الوقت من لحظة البداية المحفوظة، ويبقى دقيقاً حتى لو أُغلق التطبيق أو أُعيد تشغيل الهاتف.</p>
    <button class="btn btn-end block" id="endBtn">${icon('flag')} أنهيت المحاولة</button>
  </section>`;
  return {
    html,
    mount(root) { $('#endBtn', root).addEventListener('click', () => endAttemptFlow(refresh)); },
    tick(t) {
      const a = C.activeAttempt(S.get()); if (!a) return;
      const ms = C.attemptDuration(a, t);
      tickDigits('a', ms);
      const nm = C.nextMilestone(ms);
      setRing('attRing', nm.progress);
      setText('#a-pct', `${Math.floor(nm.progress * 100)}%`);
      setText('#a-next', nm.milestone ? `نحو ${F.int(nm.milestone.n)} ${nm.milestone.unit}` : 'كل المراحل');
      setText('#a-elapsed', F.dur(ms, { seconds: true }));
      const sv = C.attemptSavings(S.get(), a, t);
      setText('#a-cigs', F.int(sv.cigs));
      const m = $('#a-money'); const h = F.moneyMapHTML(sv.money, rate.currency); if (m && m.innerHTML !== h) m.innerHTML = h;
    },
  };
}

// =================================================================
// SCREEN 05 — ATTEMPTS HISTORY
// =================================================================
const REASON = { manual: 'أنهيتها يدوياً', gathering: 'انتهت خلال جلسة شباب', repaired: 'أُغلقت تلقائياً' };

export function history({ refresh }) {
  const st = S.get();
  const now = Date.now();
  const list = [...st.attempts].sort((a, b) => b.start - a.start);
  const tot = C.smokingTotals(st, now);
  const act = C.activeAttempt(st);
  const longestMs = tot.longest ? tot.longest.duration : 0;
  const rate = rateNow(st);

  const items = list.map((a) => {
    const d = C.attemptDuration(a, now);
    const sv = C.attemptSavings(st, a, now);
    const isLongest = tot.longest && tot.longest.attempt.id === a.id && list.length > 1;
    return `<li class="tl-item ${a.status}">
      <span class="tl-dot">${a.status === 'active' ? icon('play') : icon('check')}</span>
      <article class="card tl-card">
        <div class="tl-head">
          <b>المحاولة رقم ${a.number}</b>
          <span class="chip ${a.status === 'active' ? 'chip-live' : a.endReason === 'gathering' ? 'chip-peach' : 'chip-soft'}">${a.status === 'active' ? 'جارية' : 'مؤرشفة'}</span>
          ${isLongest ? `<span class="chip chip-mint">${icon('trophy')} الأطول</span>` : ''}
        </div>
        <div class="tl-bar"><i style="width:${longestMs ? Math.max(3, (d / longestMs) * 100) : 0}%" ${a.status === 'active' ? 'data-live="1"' : ''}></i></div>
        <dl class="tl-meta">
          <div><dt>البداية</dt><dd>${F.dateTime(a.start)}</dd></div>
          <div><dt>النهاية</dt><dd>${a.end ? F.dateTime(a.end) : 'مستمرة'}</dd></div>
          <div><dt>المدة</dt><dd ${a.status === 'active' ? 'id="hist-live"' : ''}>${F.dur(d, { seconds: a.status === 'active' })}</dd></div>
          <div><dt>التوفير</dt><dd>${F.moneyMapHTML(sv.money, rate.currency)}</dd></div>
        </dl>
        ${a.status === 'ended' ? `<p class="tl-reason">${REASON[a.endReason] || ''}</p>` : ''}
      </article>
    </li>`;
  }).join('');

  const html = `${header({ title: 'سجل المحاولات', sub: `${F.int(tot.count)} محاولة محفوظة` })}
  <section class="page">
    <div class="stat-grid two">
      ${stat({ label: 'المحاولة الحالية', value: act ? `<span id="hist-cur">${F.dur(now - act.start)}</span>` : 'لا توجد', icon: 'play', tone: 'mint', sub: act ? `رقم ${act.number}` : '' })}
      ${stat({ label: 'إجمالي المحاولات', value: `<span class="num">${F.int(tot.count)}</span>`, icon: 'attempts', tone: 'blue', sub: `${F.int(tot.endedCount)} مؤرشفة` })}
      ${stat({ label: 'أطول محاولة', value: tot.longest ? F.dur(tot.longest.duration) : '—', icon: 'trophy', tone: 'peach', sub: tot.longest ? `رقم ${tot.longest.attempt.number}` : '' })}
      ${stat({ label: 'متوسط المدة', value: tot.count ? F.dur(tot.averageMs) : '—', icon: 'clock', tone: 'blue' })}
    </div>
    ${act ? '' : `<button class="btn btn-primary block" id="startBtn">${icon('play')} ابدأ محاولة جديدة</button>`}
    ${list.length ? `<h2 class="section-title">الخط الزمني</h2><ol class="timeline">${items}</ol>` :
      empty({ title: 'لا توجد محاولات بعد', text: 'عندما تبدأ محاولتك الأولى ستظهر هنا مع كل تفاصيلها، ولن يُحذف أي سجل تلقائياً.', art: 'deep' })}
  </section>`;
  return {
    html,
    mount(root) {
      $('#startBtn', root)?.addEventListener('click', () => startAttemptFlow(refresh));
    },
    tick(t) {
      const a = C.activeAttempt(S.get()); if (!a) return;
      setText('#hist-live', F.dur(t - a.start, { seconds: true }));
      setText('#hist-cur', F.dur(t - a.start));
    },
  };
}

// =================================================================
// CHALLENGES HUB (tab)
// =================================================================
export function challenges() {
  const st = S.get();
  const us = C.urgeStats(st);
  const gs = C.gatheringStats(st);
  const ag = C.activeGathering(st);
  const html = `${header({ title: 'التحديات', sub: 'أدوات للحظات الصعبة' })}
  <section class="page">
    <a class="challenge-card peach" href="#/urge">
      <div class="challenge-art art-surface"></div>
      <div class="challenge-body">
        <span class="action-ic">${icon('breath')}</span>
        <h2>مقاومة الرغبة</h2>
        <p>الرغبة تبلغ ذروتها ثم تهدأ خلال دقائق. خمس دقائق مع خطوات بسيطة تكفي.</p>
        <div class="challenge-stats"><span><b class="num">${F.int(us.total)}</b> جلسة</span><span><b class="num">${F.int(us.overcome)}</b> تجاوزتها</span>${state(st.activeUrge, 'جلسة جارية')}</div>
      </div>
    </a>
    <a class="challenge-card mint" href="#/gathering">
      <div class="challenge-art art-diver"></div>
      <div class="challenge-body">
        <span class="action-ic">${icon('users')}</span>
        <h2>تحدي جلسات الشباب</h2>
        <p>اجلس مع الأصدقاء بدون سيجارة. سجّل الجلسة وابنِ سلسلة من الجلسات الناجحة.</p>
        <div class="challenge-stats"><span><b class="num">${F.int(gs.successful)}</b> ناجحة</span><span><b>${gs.successMs ? F.dur(gs.successMs) : '0 د'}</b> إجمالي</span>${state(ag, 'جلسة جارية')}</div>
      </div>
    </a>
    <a class="card row-link" href="#/achievements">${icon('trophy')}<div><b>الإنجازات</b><span>مراحلك في الإقلاع وفي الغوص</span></div>${icon('chevron')}</a>
  </section>`;
  return { html };
}
const state = (on, txt) => (on ? `<span class="chip chip-live">${txt}</span>` : '');

// =================================================================
// SCREEN 06 — URGE RESISTANCE (independent 5-minute timer)
// =================================================================
export function urge({ refresh }) {
  const st = S.get();
  const u = st.activeUrge;
  const us = C.urgeStats(st);
  const recent = [...st.urges].sort((a, b) => b.start - a.start).slice(0, 8);

  const actionsHTML = C.URGE_ACTIONS.map((a) => {
    const on = u && u.actions[a.id];
    const ic = { breathe: 'breath', water: 'water', move: 'walk', place: 'swap' }[a.id];
    return `<button class="urge-action ${on ? 'on' : ''}" data-act="${a.id}" ${u ? '' : 'disabled'} aria-pressed="${!!on}">
      <span class="action-ic">${icon(ic)}</span><b>${a.label}</b><small>${a.hint}</small><span class="tick">${icon('check')}</span>
    </button>`;
  }).join('');

  const html = `${header({ title: 'مقاومة الرغبة', sub: 'مؤقت مستقل لمدة 5 دقائق', back: '#/challenges' })}
  <section class="page urge">
    <div class="urge-hero">
      <div class="urge-ring">
        ${ring({ id: 'urgeRing', size: 240, stroke: 12, progress: u ? 1 : 1, grad: 'peach', track: 'rgba(246,212,189,.35)' })}
        <div class="urge-center"><b id="u-left" class="num" dir="ltr">05:00</b><small id="u-state">${u ? 'استمر، أنت تقترب' : 'اضغط ابدأ عند شعورك بالرغبة'}</small></div>
      </div>
      <div class="breath-guide" id="breathGuide" ${u && u.actions.breathe ? '' : 'hidden'}>
        <div class="breath-orb"></div><span id="breathText">شهيق</span>
      </div>
    </div>

    <div id="urgeQuestion" class="card question" hidden>
      <h2>هل تجاوزت الرغبة؟</h2>
      <div class="q-actions">
        <button class="btn btn-primary" data-out="overcome">${icon('check')} نعم، تجاوزتها</button>
        <button class="btn btn-soft" data-out="still">ما زلت أشعر بالرغبة</button>
      </div>
    </div>

    ${u ? '' : `<button class="btn btn-primary btn-lg block" id="urgeStart">${icon('play')} ابدأ 5 دقائق</button>`}
    <h2 class="section-title">خطوات تساعدك</h2>
    <div class="urge-actions">${actionsHTML}</div>
    ${u ? `<button class="btn btn-ghost block" id="urgeStop">إنهاء الجلسة الآن</button>` : ''}
    <p class="muted small center">التنفس هنا شهيق هادئ وزفير أطول، بدون أي حبس للنفس.</p>

    <h2 class="section-title">جلساتك السابقة</h2>
    <div class="stat-grid three">
      ${stat({ label: 'الجلسات', value: `<span class="num">${F.int(us.total)}</span>`, tone: 'blue' })}
      ${stat({ label: 'تجاوزتها', value: `<span class="num">${F.int(us.overcome)}</span>`, tone: 'mint' })}
      ${stat({ label: 'نسبة النجاح', value: `<span class="num">${F.int(us.rate * 100)}%</span>`, tone: 'peach' })}
    </div>
    ${recent.length ? `<ul class="list card">${recent.map((r) => `<li><span class="li-ic ${r.outcome === 'overcome' ? 'mint' : 'peach'}">${icon(r.outcome === 'overcome' ? 'check' : 'breath')}</span><div><b>${r.outcome === 'overcome' ? 'تجاوزت الرغبة' : 'ما زالت الرغبة موجودة'}</b><span>${F.dateTime(r.start)} • ${F.clock(r.end - r.start)}${r.completed ? '' : ' (أُنهيت مبكراً)'}</span></div><span class="li-tags">${Object.keys(r.actions).map((k) => `<i title="${k}">${icon({ breathe: 'breath', water: 'water', move: 'walk', place: 'swap' }[k])}</i>`).join('')}</span></li>`).join('')}</ul>` : '<p class="muted center">لا توجد جلسات بعد.</p>'}
  </section>`;

  let breathTimer = null;
  const updateBreath = () => {
    // 4s inhale, 6s exhale — never a hold.
    const t = (Date.now() / 1000) % 10;
    setText('#breathText', t < 4 ? 'شهيق… 4' : 'زفير بطيء… 6');
    const orb = $('.breath-orb'); if (orb) orb.classList.toggle('in', t < 4);
  };
  return {
    html,
    mount(root) {
      $('#urgeStart', root)?.addEventListener('click', () => { S.update((s) => C.startUrge(s, Date.now())); refresh(); });
      $$('[data-act]', root).forEach((b) => b.addEventListener('click', () => { S.update((s) => C.toggleUrgeAction(s, b.dataset.act, Date.now())); refresh(); }));
      $('#urgeStop', root)?.addEventListener('click', () => { const q = $('#urgeQuestion', root); q.hidden = false; q.scrollIntoView({ behavior: 'smooth', block: 'center' }); });
      $$('[data-out]', root).forEach((b) => b.addEventListener('click', () => {
        const r = S.update((s) => C.finishUrge(s, b.dataset.out, Date.now()));
        if (r.ok) toast(b.dataset.out === 'overcome' ? 'أحسنت! سُجّلت الجلسة' : 'لا بأس، جرّب جلسة أخرى أو غيّر نشاطك');
        refresh();
      }));
      breathTimer = setInterval(updateBreath, 500); updateBreath();
    },
    unmount() { clearInterval(breathTimer); },
    tick(t) {
      const cur = S.get().activeUrge;
      if (!cur) { setRing('urgeRing', 1); return; }
      const left = C.urgeRemaining(cur, t);
      setText('#u-left', F.clock(Math.ceil(left / 1000) * 1000));
      setRing('urgeRing', left / C.URGE_MS);
      if (left === 0) { const q = $('#urgeQuestion'); if (q && q.hidden) { q.hidden = false; setText('#u-state', 'انتهت الدقائق الخمس'); } }
    },
  };
}

// =================================================================
// SCREEN 07 — YOUTH GATHERING CHALLENGE
// =================================================================
export function gathering({ refresh }) {
  const st = S.get();
  const att = C.activeAttempt(st);
  const g = C.activeGathering(st);
  const gs = C.gatheringStats(st);
  const past = st.gatherings.filter((x) => x.status !== 'active').sort((a, b) => b.start - a.start);
  const attNum = (id) => st.attempts.find((a) => a.id === id)?.number ?? '—';

  let main;
  if (!att) {
    main = empty({ title: 'تحتاج إلى محاولة إقلاع جارية', text: 'تحدي الجلسات مرتبط بمحاولتك الحالية. ابدأ محاولة أولاً ثم عد لبدء الجلسة.', art: 'diver', action: `<button class="btn btn-primary" id="startAttempt">${icon('play')} ابدأ محاولة جديدة</button>` });
  } else if (!g) {
    main = `<div class="card gathering-intro">
      <div class="gathering-art art-diver"></div>
      <h2>جلسة جديدة مع الشباب</h2>
      <p class="muted">سيُسجَّل وقت بدء الجلسة بدقة، ويعمل مؤقتها بشكل مستقل عن مؤقت الإقلاع. الجلسة الناجحة لا تنهي محاولتك.</p>
      <div class="chip chip-soft">مرتبطة بالمحاولة رقم ${att.number}</div>
      <button class="btn btn-primary btn-lg block" id="gStart">${icon('play')} ابدأ الجلسة</button>
    </div>`;
  } else {
    main = `<div class="card gathering-live">
      <span class="chip chip-live">جلسة جارية • المحاولة رقم ${att.number}</span>
      <div class="g-ring">${ring({ id: 'gRing', size: 200, stroke: 10, progress: 0, grad: 'mint' })}
        <div class="g-center"><b id="g-time" class="num" dir="ltr">00:00:00</b><small>مدة الجلسة</small></div></div>
      <div class="kv"><div><span>${icon('clock')} بدأت</span><b>${F.dateTime(g.start)}</b></div></div>
      <div class="g-actions">
        <button class="btn btn-primary btn-lg block" id="gSuccess">${icon('check')} أنهيت الجلسة بنجاح</button>
        <button class="btn btn-end block" id="gSmoked">${icon('cigarette')} دخّنت خلال الجلسة</button>
      </div>
    </div>`;
  }

  const html = `${header({ title: 'تحدي جلسات الشباب', sub: 'جلسات بدون تدخين', back: '#/challenges' })}
  <section class="page">
    ${main}
    <div class="stat-grid three">
      ${stat({ label: 'جلسات ناجحة', value: `<span class="num">${F.int(gs.successful)}</span>`, tone: 'mint', icon: 'check' })}
      ${stat({ label: 'مدة الجلسات الناجحة', value: gs.successMs ? F.dur(gs.successMs) : '0 د', tone: 'blue', icon: 'clock' })}
      ${stat({ label: 'غير ناجحة', value: `<span class="num">${F.int(gs.failed)}</span>`, tone: 'peach', icon: 'flag' })}
    </div>
    <h2 class="section-title">سجل الجلسات</h2>
    ${past.length ? `<ul class="list card">${past.map((x) => `<li><span class="li-ic ${x.status === 'success' ? 'mint' : 'peach'}">${icon(x.status === 'success' ? 'check' : 'cigarette')}</span><div><b>${x.status === 'success' ? 'جلسة ناجحة' : 'جلسة غير ناجحة'}</b><span>${F.dateTime(x.start)} ← ${F.time(x.end)} • المحاولة رقم ${attNum(x.attemptId)}</span></div><b class="num li-val">${F.clock(x.duration, { hours: true })}</b></li>`).join('')}</ul>` : '<p class="muted center">لا توجد جلسات مسجلة بعد.</p>'}
  </section>`;
  return {
    html,
    mount(root) {
      $('#startAttempt', root)?.addEventListener('click', () => startAttemptFlow(refresh));
      $('#gStart', root)?.addEventListener('click', () => { const r = S.update((s) => C.startGathering(s, Date.now())); if (!r.ok) toast(r.error, 'bad'); refresh(); });
      $('#gSuccess', root)?.addEventListener('click', async () => {
        const ok = await confirmDialog({ title: 'إنهاء الجلسة بنجاح؟', text: 'ستُحفظ الجلسة كجلسة ناجحة وتستمر محاولة الإقلاع.', ok: 'نعم، جلسة ناجحة', icon: 'check' });
        if (!ok) return;
        const r = S.update((s) => C.endGatheringSuccess(s, Date.now()));
        if (r.ok) toast(`جلسة ناجحة! ${F.dur(r.gathering.duration)}`);
        refresh();
      });
      $('#gSmoked', root)?.addEventListener('click', async () => {
        const ok = await confirmDialog({ title: 'هل دخّنت خلال الجلسة؟', tone: 'danger', icon: 'cigarette', text: 'ستُسجَّل الجلسة كغير ناجحة، وتنتهي محاولة الإقلاع الحالية وتُؤرشف بوقت الانتهاء الدقيق. يمكنك بدء محاولة جديدة مباشرة.', ok: 'نعم، سجّل ذلك', cancel: 'تراجع' });
        if (!ok) return;
        const r = S.update((s) => C.smokedDuringGathering(s, Date.now()));
        if (r.ok) toast('تم الحفظ. كل محاولة تقرّبك من النجاح');
        refresh();
      });
    },
    tick(t) {
      const cur = C.activeGathering(S.get()); if (!cur) return;
      const ms = C.gatheringDuration(cur, t);
      setText('#g-time', F.clock(ms, { hours: true }));
      setRing('gRing', (ms % C.HOUR) / C.HOUR);
    },
  };
}
