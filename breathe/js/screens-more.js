// Screens: Welcome, Smoking setup, Statistics, Achievements, More/Settings.
import * as C from './core.js';
import * as F from './fmt.js';
import * as S from './store.js';
import { icon, logo } from './icons.js';
import { header, stat, segmented, barChart, lineChart, bindCharts, sheet, confirmDialog, toast, download, $, $$, setText } from './ui.js';
import { safetyNote } from './screens-dive.js';

// =================================================================
// SCREEN 01 — WELCOME
// =================================================================
export function welcome({ go }) {
  const html = `<section class="welcome">
    <div class="welcome-art" aria-hidden="true"></div>
    <div class="welcome-inner">
      ${logo({ size: 'lg' })}
      <div class="welcome-copy">
        <h1>تنفّس بعمق..<br>عش بحرية</h1>
        <svg class="brush" viewBox="0 0 200 14" aria-hidden="true"><path d="M3 10C60 2 140 1 197 6" stroke="#237DA7" stroke-width="4" fill="none" stroke-linecap="round"/></svg>
        <p>تطبيق يجمع بين الإقلاع عن التدخين وتطوير رحلتك في الغوص الحر.</p>
        <div class="welcome-cards">
          <div class="w-card">${icon('noSmoke')}<span>حياة<br>بدون تدخين</span></div>
          <div class="w-card">${icon('mask')}<span>تطور مستمر<br>في الغوص الحر</span></div>
        </div>
      </div>
      <button class="cta" id="begin"><span>ابدأ رحلتك</span><i>${icon('back')}</i></button>
    </div>
  </section>`;
  return {
    html, chrome: false,
    mount(root) {
      $('#begin', root).addEventListener('click', () => {
        S.update((s) => { s.onboarded = true; });
        S.requestPersistence();
        go(S.get().setupDone ? '#/home' : '#/setup');
      });
    },
  };
}

// =================================================================
// SCREEN 02 — SMOKING INFORMATION SETUP (also used from settings)
// =================================================================
function rateForm(rate) {
  return `
  <div class="card form-card">
    <div class="field stepper-field"><label for="r-day">${icon('cigarette')} عدد السجائر يومياً</label>
      <div class="stepper" dir="ltr"><button type="button" data-step="-1" data-for="r-day" aria-label="إنقاص">−</button><input id="r-day" name="cigsPerDay" inputmode="numeric" lang="en" value="${rate.cigsPerDay}"><button type="button" data-step="1" data-for="r-day" aria-label="زيادة">+</button></div>
      <small class="err" data-err="cigsPerDay"></small></div>
    <div class="field stepper-field"><label for="r-pack">${icon('file')} عدد السجائر في العلبة</label>
      <div class="stepper" dir="ltr"><button type="button" data-step="-1" data-for="r-pack" aria-label="إنقاص">−</button><input id="r-pack" name="cigsPerPack" inputmode="numeric" lang="en" value="${rate.cigsPerPack}"><button type="button" data-step="1" data-for="r-pack" aria-label="زيادة">+</button></div>
      <small class="err" data-err="cigsPerPack"></small></div>
    <div class="field-row">
      <div class="field"><label for="r-price">${icon('coins')} سعر العلبة</label>
        <input id="r-price" name="packPrice" inputmode="decimal" lang="en" dir="ltr" value="${F.money(rate.packPrice)}"><small class="err" data-err="packPrice"></small></div>
      <div class="field"><label for="r-cur">العملة</label>
        <select id="r-cur" name="currency" dir="ltr">${C.CURRENCIES.map((c) => `<option ${c === rate.currency ? 'selected' : ''}>${c}</option>`).join('')}</select><small class="err" data-err="currency"></small></div>
    </div>
  </div>
  <div class="card cost-card">
    <h3>تكلفة التدخين التقديرية</h3>
    <div class="cost-grid">
      <div><span>السيجارة</span><b id="c-cig"></b></div>
      <div><span>يومياً</span><b id="c-day"></b></div>
      <div><span>شهرياً (30 يوماً)</span><b id="c-month"></b></div>
      <div><span>سنوياً</span><b id="c-year"></b></div>
    </div>
  </div>`;
}
function bindRateForm(root) {
  const read = () => ({ cigsPerDay: $('#r-day', root).value, cigsPerPack: $('#r-pack', root).value, packPrice: $('#r-price', root).value, currency: $('#r-cur', root).value });
  const recalc = () => {
    const v = C.validateRate(read());
    $$('[data-err]', root).forEach((el) => { el.textContent = v.errors[el.dataset.err] || ''; });
    const set = (id, n, cur) => { const el = $(id, root); el.innerHTML = Number.isFinite(n) ? F.moneyHTML(n, cur) : '—'; };
    if (v.ok) { const c = C.rateCosts(v.value); set('#c-cig', c.perCig, v.value.currency); set('#c-day', c.daily, v.value.currency); set('#c-month', c.monthly, v.value.currency); set('#c-year', c.yearly, v.value.currency); }
    else ['#c-cig', '#c-day', '#c-month', '#c-year'].forEach((id) => set(id, NaN));
    return v;
  };
  $$('[data-step]', root).forEach((b) => b.addEventListener('click', () => {
    const inp = $(`#${b.dataset.for}`, root);
    const n = C.parseNum(inp.value);
    inp.value = String(Math.max(1, (Number.isFinite(n) ? Math.round(n) : 0) + Number(b.dataset.step)));
    recalc();
  }));
  $$('input,select', root).forEach((i) => i.addEventListener('input', () => { if (i.tagName === 'INPUT') { const l = F.L(i.value); if (l !== i.value) i.value = l; } recalc(); }));
  recalc();
  return { read, recalc };
}

export function setup({ go }) {
  const st = S.get();
  const html = `<section class="setup">
    <div class="setup-art" aria-hidden="true"></div>
    <div class="setup-head">${logo({ size: 'sm', tagline: false })}<span class="step">الخطوة 1 من 1</span></div>
    <div class="page">
      <h1 class="setup-title">معلومات التدخين</h1>
      <p class="muted">نستخدمها لحساب المال الذي توفره وعدد السجائر التي تتجنبها. يمكنك تعديلها لاحقاً من الإعدادات.</p>
      <form id="rateForm" novalidate>
        ${rateForm(C.currentRate(st))}
        <div class="field card form-card"><label for="p-name">${icon('user')} اسمك (اختياري)</label><input id="p-name" maxlength="30" placeholder="كيف نناديك؟" value="${F.esc(st.profile.name)}"></div>
        <button class="btn btn-primary btn-lg block" type="submit">${icon('check')} حفظ ومتابعة</button>
      </form>
    </div>
  </section>`;
  return {
    html, chrome: false,
    mount(root) {
      const f = bindRateForm(root);
      $('#rateForm', root).addEventListener('submit', (e) => {
        e.preventDefault();
        const v = f.recalc();
        if (!v.ok) return;
        S.update((s) => { C.setRate(s, v.value, Date.now()); s.profile.name = $('#p-name', root).value.trim().slice(0, 30); s.setupDone = true; s.onboarded = true; });
        toast('تم الحفظ. لنبدأ رحلتك');
        go('#/home');
      });
    },
  };
}

// =================================================================
// SCREEN 10 — STATISTICS
// =================================================================
let statPeriod = 'week';
const PERIODS = [{ id: 'week', label: 'أسبوعي' }, { id: 'month', label: 'شهري' }, { id: 'year', label: 'سنوي' }];

export function stats({ refresh }) {
  const st = S.get();
  const now = Date.now();
  const rate = C.currentRate(st);
  const sp = C.smokingPeriod(st, statPeriod, now);
  const all = C.smokingTotals(st, now);
  const dp = C.divePeriod(st, statPeriod, now);
  const allDives = C.diveStats(st.dives);

  const bucketLabel = (b, i) => statPeriod === 'year' ? F.monthShort(b.start) : statPeriod === 'week' ? F.weekdayShort(b.start) : String(new Date(b.start).getDate());
  const smokeBars = sp.buckets.map((b, i) => ({ label: bucketLabel(b, i), value: b.ms / C.HOUR, tip: `${statPeriod === 'year' ? F.monthYear(b.start) : F.date(b.start)}: ${F.dur(b.ms)}` }));
  const attemptsSorted = [...st.attempts].sort((a, b) => a.start - b.start).slice(-12);
  const attBars = attemptsSorted.map((a) => ({ label: `#${a.number}`, value: C.attemptDuration(a, now) / C.HOUR, tip: `المحاولة ${a.number}: ${F.dur(C.attemptDuration(a, now))}` }));
  const hrsFmt = (v) => (v >= 48 ? `${F.int(v / 24)}d` : `${F.int(v)}h`);
  const diveBars = dp.buckets.map((b, i) => ({ label: bucketLabel(b, i), value: b.count, tip: `${statPeriod === 'year' ? F.monthYear(b.start) : F.date(b.start)}: ${F.int(b.count)} غوصة` }));
  const depthPts = dp.dives.filter((d) => d.depth != null).map((d) => ({ y: d.depth, label: F.dateShort(C.diveTime(d)), tip: `${F.dateShort(C.diveTime(d))} • ${F.num1(d.depth)} m` }));
  const periodName = { week: 'آخر 7 أيام', month: 'آخر 30 يوماً', year: 'آخر 12 شهراً' }[statPeriod];

  const html = `${header({ title: 'الإحصائيات', sub: periodName })}
  <section class="page stats">
    ${segmented('period', PERIODS, statPeriod)}

    <div class="stats-section smoke">
      <div class="section-band"><span class="action-ic">${icon('noSmoke')}</span><div><h2>الإقلاع عن التدخين</h2><small>${F.date(sp.from)} — ${F.date(Math.min(now, sp.to - 1))}</small></div></div>
      <div class="stat-grid three">
        ${stat({ label: 'وقت بدون تدخين', value: F.dur(sp.ms), tone: 'mint' })}
        ${stat({ label: 'سجائر تجنبتها', value: `<span class="num">${F.int(sp.cigs)}</span>`, tone: 'blue' })}
        ${stat({ label: 'المال الموفر', value: F.moneyMapHTML(sp.money, rate.currency), tone: 'peach' })}
      </div>
      <div class="card chart-card">
        <div class="card-head"><h3>ساعات بدون تدخين</h3><span class="muted small">${periodName}</span></div>
        ${barChart({ items: smokeBars, fmtY: hrsFmt, color: '#258F78', labelEvery: statPeriod === 'month' ? 5 : 1, ariaLabel: 'ساعات بدون تدخين' })}
      </div>
      <div class="card chart-card">
        <div class="card-head"><h3>مقارنة المحاولات</h3><span class="muted small">آخر ${F.int(attemptsSorted.length)} محاولات</span></div>
        ${attBars.length ? barChart({ items: attBars, fmtY: hrsFmt, color: '#237DA7', ariaLabel: 'مقارنة مدد المحاولات' }) : '<p class="muted">لا توجد محاولات بعد.</p>'}
      </div>
      <div class="card kv">
        <div><span>${icon('trophy')} أطول محاولة</span><b>${all.longest ? `${F.dur(all.longest.duration)} (رقم ${all.longest.attempt.number})` : '—'}</b></div>
        <div><span>${icon('clock')} إجمالي الوقت بدون تدخين</span><b>${F.dur(all.totalMs)}</b></div>
        <div><span>${icon('noSmoke')} إجمالي السجائر المتجنبة</span><b class="num">${F.int(all.cigs)}</b></div>
        <div><span>${icon('coins')} إجمالي التوفير</span><b>${F.moneyMapHTML(all.money, rate.currency)}</b></div>
        <div><span>${icon('attempts')} عدد المحاولات</span><b class="num">${F.int(all.count)}</b></div>
      </div>
    </div>

    <div class="stats-section dive">
      <div class="section-band blue"><span class="action-ic">${icon('mask')}</span><div><h2>الغوص الحر</h2><small>إحصائيات منفصلة عن التدخين</small></div></div>
      <div class="stat-grid three">
        ${stat({ label: 'غوصات الفترة', value: `<span class="num">${F.int(dp.stats.total)}</span>`, tone: 'blue', sub: `الكل: ${F.int(allDives.total)}` })}
        ${stat({ label: 'أقصى عمق', value: `<span class="num" dir="ltr">${dp.stats.maxDepth != null ? `${F.num1(dp.stats.maxDepth)} m` : '—'}</span>`, tone: 'mint', sub: allDives.maxDepth != null ? `الكل: <bdi dir="ltr">${F.num1(allDives.maxDepth)} m</bdi>` : '' })}
        ${stat({ label: 'أفضل حبس نفس', value: `<span class="num" dir="ltr">${F.hold(dp.stats.bestHold)}</span>`, tone: 'peach', sub: allDives.bestHold != null ? `الكل: <bdi dir="ltr">${F.hold(allDives.bestHold)}</bdi>` : '' })}
      </div>
      <div class="card chart-card">
        <div class="card-head"><h3>عدد الغوصات</h3><span class="muted small">${periodName}</span></div>
        ${barChart({ items: diveBars, fmtY: (v) => F.int(v), minMax: 2, color: '#237DA7', labelEvery: statPeriod === 'month' ? 5 : 1, ariaLabel: 'عدد الغوصات' })}
      </div>
      <div class="card chart-card">
        <div class="card-head"><h3>العمق عبر الوقت</h3><span class="muted small">متر</span></div>
        ${depthPts.length ? lineChart({ points: depthPts, fmtY: (v) => F.num1(v), color: '#237DA7', invert: true, ariaLabel: 'العمق عبر الوقت' }) : '<p class="muted">لا توجد غوصات مسجلة في هذه الفترة.</p>'}
      </div>
    </div>
  </section>`;
  return {
    html,
    mount(root) {
      bindCharts(root);
      $$('[data-seg=period] button', root).forEach((b) => b.addEventListener('click', () => { statPeriod = b.dataset.val; refresh(); }));
    },
  };
}

// =================================================================
// SCREEN 11 — ACHIEVEMENTS
// =================================================================
let achTab = 'smoke';
export function achievements({ refresh }) {
  const st = S.get();
  const now = Date.now();
  const sm = C.smokeAchievements(st, now);
  const dv = C.diveAchievements(st);
  const act = C.activeAttempt(st);
  const nextIdx = sm.findIndex((m) => !m.achieved);
  const list = achTab === 'smoke'
    ? sm.map((m, i) => `<div class="badge ${m.achieved ? 'on' : ''} ${i === nextIdx && act ? 'next' : ''}">
        <div class="medal"><span class="medal-n num">${F.int(m.n)}</span><span class="medal-u">${m.unit}</span></div>
        <b>${m.label}</b>
        ${m.achieved ? `<small>${icon('check')} ${F.date(m.achievedAt)}</small>` : act ? `<div class="mini-bar"><i style="width:${Math.floor(m.progress * 100)}%"></i></div><small class="num">${F.int(m.progress * 100)}%</small>` : '<small>لم يتحقق بعد</small>'}
      </div>`).join('')
    : dv.map((m) => `<div class="badge dive ${m.achieved ? 'on' : ''}">
        <div class="medal">${icon(m.id.startsWith('buddy') ? 'buddy' : m.id.startsWith('places') ? 'place' : m.id.startsWith('notes') ? 'edit' : m.id.startsWith('months') ? 'calendar' : 'wave')}</div>
        <b>${m.label}</b><small class="desc">${m.desc}</small>
        ${m.achieved ? `<small>${icon('check')} ${F.date(m.achievedAt)}</small>` : `<div class="mini-bar"><i style="width:${Math.floor((m.value / m.goal) * 100)}%"></i></div><small class="num">${F.int(m.value)} / ${F.int(m.goal)}</small>`}
      </div>`).join('');
  const count = (achTab === 'smoke' ? sm : dv).filter((m) => m.achieved).length;
  const total = achTab === 'smoke' ? sm.length : dv.length;
  const html = `${header({ title: 'الإنجازات', back: '#/more' })}
  <section class="page">
    <div class="ach-hero ${achTab}">
      <div class="ach-hero-art"></div>
      <div><span class="kicker">${achTab === 'smoke' ? 'مراحل الإقلاع' : 'دفتر الغوص'}</span><h2><span class="num">${F.int(count)}</span> من <span class="num">${F.int(total)}</span></h2><p>${achTab === 'smoke' ? 'تبقى إنجازاتك محفوظة حتى بعد انتهاء المحاولة.' : 'مبنية على الانتظام والتوثيق والغوص مع رفيق، وليس على تجاوز أرقامك.'}</p></div>
    </div>
    ${segmented('ach', [{ id: 'smoke', label: 'الإقلاع عن التدخين' }, { id: 'dive', label: 'الغوص الحر' }], achTab)}
    <div class="badges">${list}</div>
    ${achTab === 'dive' ? safetyNote() : ''}
  </section>`;
  return { html, mount(root) { $$('[data-seg=ach] button', root).forEach((b) => b.addEventListener('click', () => { achTab = b.dataset.val; refresh(); })); } };
}

// =================================================================
// SCREEN 12 — SETTINGS & MORE
// =================================================================
export function more({ refresh, go }) {
  const st = S.get();
  const rate = C.currentRate(st);
  const c = C.rateCosts(rate);
  const row = (href, ic, title, sub, tone = '') => `<a class="row-link ${tone}" href="${href}">${icon(ic)}<div><b>${title}</b>${sub ? `<span>${sub}</span>` : ''}</div>${icon('chevron')}</a>`;
  const btnRow = (id, ic, title, sub, tone = '') => `<button class="row-link ${tone}" id="${id}">${icon(ic)}<div><b>${title}</b>${sub ? `<span>${sub}</span>` : ''}</div>${icon('chevron')}</button>`;
  const html = `${header({ title: 'المزيد', sub: 'الإعدادات والبيانات' })}
  <section class="page more">
    <div class="profile card">
      <div class="avatar">${icon('user')}</div>
      <div><b>${st.profile.name ? F.esc(st.profile.name) : 'ملفي الشخصي'}</b><span>معك منذ ${F.date(st.createdAt)}</span></div>
      <button class="icon-btn" id="editName" aria-label="تعديل الاسم">${icon('edit')}</button>
    </div>

    <h2 class="group-title">رحلتي</h2>
    <div class="group card">
      ${row('#/dive', 'mask', 'الغوص الحر', 'دفتر الغوصات والتطور')}
      ${row('#/achievements', 'trophy', 'الإنجازات', 'مراحل الإقلاع والغوص')}
      ${row('#/history', 'attempts', 'سجل المحاولات', '')}
    </div>

    <h2 class="group-title">إعدادات التدخين</h2>
    <div class="group card">
      ${row('#/settings/smoking', 'cigarette', 'الاستهلاك والسعر', `<span dir="ltr">${F.int(rate.cigsPerDay)}</span> سيجارة يومياً • <span dir="ltr">${F.money(rate.packPrice)} ${rate.currency}</span> للعلبة`)}
      <div class="row-info">${icon('coins')}<div><b>التكلفة اليومية</b><span>${F.moneyHTML(c.daily, rate.currency)} • شهرياً ${F.moneyHTML(c.monthly, rate.currency)}</span></div></div>
    </div>

    <h2 class="group-title">البيانات</h2>
    <div class="group card">
      ${btnRow('exportJson', 'export', 'تصدير السجلات', 'ملف JSON كامل أو CSV للجداول')}
      ${btnRow('backup', 'backup', 'النسخ الاحتياطي والاستعادة', 'احفظ نسخة أو استرجعها على أي جهاز')}
      ${row('#/settings/data', 'trash', 'إدارة البيانات', 'حذف سجلات محددة أو كل البيانات')}
    </div>

    <h2 class="group-title">عام</h2>
    <div class="group card">
      <div class="row-info">${icon('bell')}<div><b>الإشعارات</b><span>معطّلة بالكامل — لا تذكيرات ولا إشعارات مجدولة</span></div><span class="chip chip-soft">معطّل</span></div>
      ${btnRow('privacy', 'lock', 'الخصوصية', 'كل بياناتك على جهازك فقط')}
      ${btnRow('about', 'info', 'عن Breathe', 'الإصدار 1.0.0')}
    </div>
    <p class="muted small center">${F.esc(F.tz())} • جميع الأوقات بتوقيت جهازك</p>
  </section>`;
  return {
    html,
    mount(root) {
      $('#editName', root).addEventListener('click', async () => {
        const v = await sheet({
          html: `<h2>الملف الشخصي</h2><div class="field"><label for="nm">الاسم</label><input id="nm" maxlength="30" value="${F.esc(st.profile.name)}" autofocus></div>
            <div class="sheet-actions"><button class="btn btn-primary" id="saveNm">حفظ</button><button class="btn btn-ghost" data-close="">إلغاء</button></div>`,
          mount(el, close) { $('#saveNm', el).addEventListener('click', () => close({ name: $('#nm', el).value.trim().slice(0, 30) })); },
        });
        if (v) { S.update((s) => { s.profile.name = v.name; }); refresh(); }
      });
      $('#exportJson', root).addEventListener('click', exportSheet);
      $('#backup', root).addEventListener('click', () => backupSheet(refresh));
      $('#privacy', root).addEventListener('click', () => sheet({ html: `<div class="dialog-ic mint">${icon('lock')}</div><h2>الخصوصية</h2>
        <ul class="bullets"><li>لا يوجد تسجيل دخول ولا خادم: كل بياناتك تبقى على هذا الجهاز.</li><li>لا يرسل Breathe أي بيانات أو إحصاءات استخدام إلى أي جهة.</li><li>صور وفيديوهات الغوص تُحفظ داخل المتصفح على جهازك فقط.</li><li>النسخة الاحتياطية ملف تملكه أنت وتقرر أين تحفظه.</li><li>الإشعارات معطّلة بالكامل.</li></ul>
        <div class="sheet-actions"><button class="btn btn-primary" data-close="">فهمت</button></div>` }));
      $('#about', root).addEventListener('click', () => sheet({ html: `${logo({ size: 'md' })}<p class="center">تنفّس بعمق.. عش بحرية</p>
        <p class="muted">Breathe رحلة شخصية نحو حياة بدون تدخين وأداء أفضل في الغوص الحر. يتتبع كل محاولة إقلاع بدقة الثانية، ويحفظ سجلك في الغوص يدوياً.</p>
        <p class="muted small">Breathe ليس بديلاً عن الاستشارة الطبية. لا تمارس الغوص الحر أو تمارين حبس النفس وحدك أبداً، ولا قرب الماء دون مراقب مدرّب.</p>
        <p class="muted small center" dir="ltr">Version 1.0.0</p>
        <div class="sheet-actions"><button class="btn btn-primary" data-close="">إغلاق</button></div>` }));
    },
  };
}

async function exportSheet() {
  await sheet({
    html: `<h2>تصدير السجلات</h2><p class="muted">اختر الصيغة. ملفات CSV تُفتح في Excel أو Numbers.</p>
      <div class="choice-list">
        <button class="choice btn-like" id="xJson">${icon('file')}<b>كل البيانات (JSON)</b><small>بدون المرفقات</small></button>
        <button class="choice btn-like" id="xAtt">${icon('attempts')}<b>المحاولات (CSV)</b><small>البداية والنهاية والمدة والتوفير</small></button>
        <button class="choice btn-like" id="xDive">${icon('mask')}<b>الغوصات (CSV)</b><small>التاريخ والموقع والعمق والمدة</small></button>
      </div>
      <div class="sheet-actions"><button class="btn btn-ghost" data-close="">إغلاق</button></div>`,
    mount(el) {
      const stamp = F.isoDate(Date.now());
      $('#xJson', el).addEventListener('click', async () => { download(`breathe-records-${stamp}.json`, JSON.stringify(await S.buildBackup({ includeMedia: false }), null, 2)); toast('تم التصدير'); });
      $('#xAtt', el).addEventListener('click', () => { download(`breathe-attempts-${stamp}.csv`, attemptsCSV(), 'text/csv'); toast('تم التصدير'); });
      $('#xDive', el).addEventListener('click', () => { download(`breathe-dives-${stamp}.csv`, divesCSV(), 'text/csv'); toast('تم التصدير'); });
    },
  });
}

const csvCell = (v) => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const iso = (t) => (t ? new Date(t).toISOString() : '');
function csv(rows) { return `﻿${rows.map((r) => r.map(csvCell).join(',')).join('\n')}`; }
function attemptsCSV() {
  const st = S.get(); const now = Date.now();
  return csv([['number', 'status', 'start_iso', 'end_iso', 'start_local', 'end_local', 'duration_seconds', 'cigarettes_avoided', 'money_saved', 'end_reason'],
    ...[...st.attempts].sort((a, b) => a.start - b.start).map((a) => { const sv = C.attemptSavings(st, a, now); return [a.number, a.status, iso(a.start), iso(a.end), F.dateTime(a.start), a.end ? F.dateTime(a.end) : '', Math.floor(C.attemptDuration(a, now) / 1000), sv.cigs.toFixed(1), Object.entries(sv.money).map(([k, v]) => `${v.toFixed(2)} ${k}`).join(' + '), a.endReason || '']; })]);
}
function divesCSV() {
  const st = S.get();
  return csv([['date', 'location', 'max_depth_m', 'breath_hold', 'breath_hold_seconds', 'type', 'with_buddy', 'notes', 'attachments'],
    ...C.sortedDives(st).map((d) => [d.date, d.location, d.depth ?? '', d.holdSec != null ? F.hold(d.holdSec) : '', d.holdSec ?? '', d.type, d.buddy ? 'yes' : 'no', d.notes, d.attachments.length])]);
}

async function backupSheet(refresh) {
  await sheet({
    html: `<h2>النسخ الاحتياطي والاستعادة</h2>
      <p class="muted">النسخة تشمل كل المحاولات والجلسات والغوصات والمرفقات والإعدادات.</p>
      <div class="choice-list">
        <button class="choice btn-like" id="bMake">${icon('backup')}<b>إنشاء نسخة احتياطية</b><small>تنزيل ملف .json</small></button>
        <label class="choice btn-like">${icon('restore')}<b>استعادة من ملف</b><small>سيستبدل البيانات الحالية</small><input type="file" id="bFile" accept=".json,application/json" hidden></label>
      </div>
      <small class="err" id="bErr"></small>
      <div class="sheet-actions"><button class="btn btn-ghost" data-close="">إغلاق</button></div>`,
    mount(el, close) {
      $('#bMake', el).addEventListener('click', async () => {
        try { const b = await S.buildBackup({ includeMedia: true }); download(`breathe-backup-${F.isoDate(Date.now())}.json`, JSON.stringify(b)); toast('تم إنشاء النسخة الاحتياطية'); }
        catch { toast('تعذّر إنشاء النسخة', 'bad'); }
      });
      $('#bFile', el).addEventListener('change', async (e) => {
        const f = e.target.files[0]; if (!f) return;
        let obj;
        try { obj = JSON.parse(await f.text()); } catch { setText('#bErr', 'الملف ليس JSON صالحاً', el); return; }
        if (obj?.app !== 'breathe' || !obj.state) { setText('#bErr', 'هذا الملف ليس نسخة احتياطية من Breathe', el); return; }
        const s = obj.state;
        const ok = await confirmDialog({ title: 'استعادة النسخة؟', tone: 'danger', icon: 'restore', text: `نسخة بتاريخ ${F.dateTime(obj.exportedAt || Date.now())}: ${F.int(s.attempts?.length || 0)} محاولة، ${F.int(s.dives?.length || 0)} غوصة. ستُستبدل البيانات الحالية على هذا الجهاز.`, ok: 'استعادة' });
        if (!ok) return;
        try { await S.restoreBackup(obj); toast('تمت الاستعادة'); close(); refresh(); }
        catch (err) { setText('#bErr', err.message || 'تعذّرت الاستعادة', el); }
      });
    },
  });
}

export function smokingSettings({ go }) {
  const st = S.get();
  const rate = C.currentRate(st);
  const hist = [...st.rates].reverse();
  const html = `${header({ title: 'إعدادات التدخين', back: '#/more' })}
  <section class="page">
    <p class="muted">أي تعديل يُطبّق من الآن فصاعداً. الفترات السابقة تبقى محسوبة بالقيم التي كانت سارية وقتها.</p>
    <form id="rateForm" novalidate>
      ${rateForm(rate)}
      <button class="btn btn-primary btn-lg block" type="submit">${icon('check')} حفظ</button>
    </form>
    <h2 class="section-title">سجل الإعدادات</h2>
    <ul class="list card">${hist.map((r, i) => `<li><span class="li-ic ${i === 0 ? 'mint' : ''}">${icon(i === 0 ? 'check' : 'clock')}</span><div><b><span dir="ltr">${F.int(r.cigsPerDay)}</span> سيجارة/يوم • <span dir="ltr">${F.money(r.packPrice)} ${r.currency}</span> لعلبة <span dir="ltr">${F.int(r.cigsPerPack)}</span></b><span>${r.from ? `منذ ${F.dateTime(r.from)}` : 'القيم الأساسية'}${i === 0 ? ' • الحالية' : ''}</span></div></li>`).join('')}</ul>
  </section>`;
  return {
    html,
    mount(root) {
      const f = bindRateForm(root);
      $('#rateForm', root).addEventListener('submit', (e) => {
        e.preventDefault();
        const v = f.recalc(); if (!v.ok) return;
        const r = S.update((s) => C.setRate(s, v.value, Date.now()));
        toast(r.changed ? 'تم حفظ الإعدادات الجديدة' : 'لا توجد تغييرات');
        go('#/more');
      });
    },
  };
}

export function dataSettings({ refresh, go }) {
  const st = S.get();
  const html = `${header({ title: 'إدارة البيانات', back: '#/more' })}
  <section class="page">
    <div class="card kv">
      <div><span>محاولات الإقلاع</span><b class="num">${F.int(st.attempts.length)}</b></div>
      <div><span>جلسات الشباب</span><b class="num">${F.int(st.gatherings.length)}</b></div>
      <div><span>جلسات مقاومة الرغبة</span><b class="num">${F.int(st.urges.length)}</b></div>
      <div><span>سجلات الغوص</span><b class="num">${F.int(st.dives.length)}</b></div>
    </div>
    <p class="muted">لا يحذف Breathe أي سجل تلقائياً. الحذف هنا يدوي ونهائي، لذا أنشئ نسخة احتياطية أولاً.</p>
    <div class="group card">
      <button class="row-link" id="delUrges">${icon('breath')}<div><b>حذف سجل مقاومة الرغبة</b><span>المحاولات والغوصات لا تتأثر</span></div>${icon('chevron')}</button>
      <button class="row-link" id="delArchived">${icon('attempts')}<div><b>حذف المحاولات المؤرشفة</b><span>المحاولة الجارية تبقى كما هي</span></div>${icon('chevron')}</button>
      <button class="row-link danger" id="delAll">${icon('trash')}<div><b>حذف كل البيانات</b><span>يعيد التطبيق إلى البداية</span></div>${icon('chevron')}</button>
    </div>
  </section>`;
  return {
    html,
    mount(root) {
      $('#delUrges', root).addEventListener('click', async () => {
        if (!await confirmDialog({ title: 'حذف سجل مقاومة الرغبة؟', tone: 'danger', icon: 'trash', ok: 'حذف' })) return;
        S.update((s) => { s.urges = []; s.activeUrge = null; }); toast('تم الحذف'); refresh();
      });
      $('#delArchived', root).addEventListener('click', async () => {
        if (!await confirmDialog({ title: 'حذف المحاولات المؤرشفة؟', text: 'ستُحذف معها جلسات الشباب المرتبطة بها، وقد تتغير الإنجازات والإحصائيات.', tone: 'danger', icon: 'trash', ok: 'حذف' })) return;
        S.update((s) => { for (const a of s.attempts.filter((x) => x.status === 'ended')) C.deleteAttempt(s, a.id); }); toast('تم الحذف'); refresh();
      });
      $('#delAll', root).addEventListener('click', async () => {
        const ok = await sheet({
          className: 'dialog',
          html: `<div class="dialog-ic danger">${icon('trash')}</div><h2>حذف كل البيانات؟</h2><p class="muted">اكتب <b>حذف</b> للتأكيد. لا يمكن التراجع.</p>
            <div class="field"><input id="confirmTxt" autocomplete="off"></div>
            <div class="sheet-actions"><button class="btn btn-danger" id="doDel" disabled>حذف نهائي</button><button class="btn btn-ghost" data-close="">إلغاء</button></div>`,
          mount(el, close) {
            const inp = $('#confirmTxt', el), b = $('#doDel', el);
            inp.addEventListener('input', () => { b.disabled = inp.value.trim() !== 'حذف'; });
            b.addEventListener('click', () => close(true));
          },
        });
        if (!ok) return;
        S.reset(); await S.clearMedia().catch(() => {});
        toast('تم حذف كل البيانات'); go('#/welcome');
      });
    },
  };
}
