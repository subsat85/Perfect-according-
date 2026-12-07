// Screens: Freediving journal + Add / edit dive (manual records only).
import * as C from './core.js';
import * as F from './fmt.js';
import * as S from './store.js';
import { icon } from './icons.js';
import { header, stat, empty, lineChart, bindCharts, confirmDialog, toast, $, $$ } from './ui.js';

const typeLabel = (id) => C.DIVE_TYPES.find((t) => t.id === id)?.label || '—';
const MAX_FILE = 60 * 1024 * 1024;

export const safetyNote = (compact = false) => `<div class="safety ${compact ? 'compact' : ''}" role="note">
  <span class="safety-ic">${icon('buddy')}</span>
  <div><b>لا تغص وحدك أبداً</b>${compact ? '' : '<span>الغوص الحر يكون دائماً مع رفيق مدرّب يراقبك من السطح، "غطسة واحدة، مراقب واحد". هذه السجلات للتوثيق فقط وليست تحدياً لتجاوز أرقامك.</span>'}</div>
</div>`;

// =================================================================
// SCREEN 08 — FREEDIVING DASHBOARD
// =================================================================
export function dive() {
  const st = S.get();
  const sorted = C.sortedDives(st);
  const ds = C.diveStats(sorted);
  const depthPts = sorted.filter((d) => d.depth != null).map((d) => ({ x: C.diveTime(d), y: d.depth, label: F.dateShort(C.diveTime(d)), tip: `${F.dateShort(C.diveTime(d))} • ${F.num1(d.depth)} m • ${d.location}` }));
  const holdPts = sorted.filter((d) => d.holdSec != null).map((d) => ({ x: C.diveTime(d), y: d.holdSec, label: F.dateShort(C.diveTime(d)), tip: `${F.dateShort(C.diveTime(d))} • ${F.hold(d.holdSec)} • ${d.location}` }));
  const recent = [...sorted].reverse();

  const html = `
  <section class="dive-hero">
    <div class="dive-hero-art" aria-hidden="true"></div>
    <div class="dive-hero-top">
      <a class="icon-btn back light" href="#/home" aria-label="رجوع">${icon('back')}</a>
      <a class="icon-btn light" href="#/dive/new" aria-label="إضافة غوصة">${icon('plus')}</a>
    </div>
    <div class="dive-hero-text">
      <span class="kicker" lang="en">FREEDIVING JOURNAL</span>
      <h1>دفتر الغوص الحر</h1>
      <p>سجلّ شخصي لغوصاتك، يُدخَل يدوياً فقط.</p>
    </div>
  </section>
  <section class="page dive-page">
    <div class="stat-grid two">
      ${stat({ label: 'الغوصات المسجلة', value: `<span class="num">${F.int(ds.total)}</span>`, icon: 'wave', tone: 'blue' })}
      ${stat({ label: 'أقصى عمق مسجل', value: `<span class="num" dir="ltr">${ds.maxDepth != null ? `${F.num1(ds.maxDepth)} m` : '—'}</span>`, icon: 'depth', tone: 'mint' })}
      ${stat({ label: 'أفضل حبس نفس مسجل', value: `<span class="num" dir="ltr">${F.hold(ds.bestHold)}</span>`, icon: 'stopwatch', tone: 'peach' })}
      ${stat({ label: 'آخر غوصة', value: ds.last ? F.dateShort(C.diveTime(ds.last)) : '—', icon: 'calendar', tone: 'blue', sub: ds.last ? F.esc(ds.last.location) : '' })}
    </div>

    ${safetyNote()}

    ${sorted.length ? `
    <div class="card chart-card">
      <div class="card-head"><h3>${icon('depth')} تطور العمق</h3><span class="muted small">متر</span></div>
      ${depthPts.length ? lineChart({ points: depthPts, fmtY: (v) => `${F.num1(v)}`, color: '#237DA7', invert: true, ariaLabel: 'تطور العمق' }) : '<p class="muted">لا توجد أعماق مسجلة.</p>'}
    </div>
    <div class="card chart-card">
      <div class="card-head"><h3>${icon('stopwatch')} تطور مدة حبس النفس</h3><span class="muted small">دقيقة:ثانية</span></div>
      ${holdPts.length ? lineChart({ points: holdPts, fmtY: (v) => F.hold(Math.round(v)), color: '#258F78', ariaLabel: 'تطور مدة حبس النفس' }) : '<p class="muted">لا توجد مدد مسجلة.</p>'}
    </div>` : ''}

    <div class="card-head spaced"><h2 class="section-title">سجل الغوصات</h2><a class="btn btn-primary btn-sm" href="#/dive/new">${icon('plus')} غوصة جديدة</a></div>
    ${recent.length ? `<ul class="dive-list">${recent.map((d) => `
      <li><a class="card dive-item" href="#/dive/edit/${d.id}">
        <div class="dive-date"><b class="num">${new Date(C.diveTime(d)).getDate()}</b><span>${F.monthShort(C.diveTime(d))}</span></div>
        <div class="dive-info">
          <b>${F.esc(d.location)}</b>
          <span>${typeLabel(d.type)}${d.buddy ? ` • <i class="buddy-tag">${icon('buddy')} مع رفيق</i>` : ''}${d.attachments.length ? ` • ${icon('camera')} ${F.int(d.attachments.length)}` : ''}</span>
          ${d.notes ? `<p>${F.esc(d.notes.slice(0, 90))}${d.notes.length > 90 ? '…' : ''}</p>` : ''}
        </div>
        <div class="dive-nums" dir="ltr">
          ${d.depth != null ? `<span><b>${F.num1(d.depth)}</b> m</span>` : ''}
          ${d.holdSec != null ? `<span>${icon('stopwatch')} ${F.hold(d.holdSec)}</span>` : ''}
        </div>
      </a></li>`).join('')}</ul>` :
      empty({ title: 'دفترك ما زال فارغاً', text: 'سجّل غوصاتك يدوياً: التاريخ والموقع والعمق ومدة حبس النفس وملاحظاتك.', art: 'diver', action: `<a class="btn btn-primary" href="#/dive/new">${icon('plus')} أضف أول غوصة</a>` })}
  </section>`;
  return { html, mount(root) { bindCharts(root); } };
}

// =================================================================
// SCREEN 09 — ADD / EDIT DIVE
// =================================================================
export function diveForm({ params, go }) {
  const st = S.get();
  const editing = params.id ? st.dives.find((d) => d.id === params.id) : null;
  if (params.id && !editing) {
    return { html: `${header({ title: 'غوصة غير موجودة', back: '#/dive' })}<section class="page">${empty({ title: 'السجل غير موجود', text: 'ربما تم حذفه.', art: 'deep', action: '<a class="btn btn-primary" href="#/dive">العودة إلى السجل</a>' })}</section>` };
  }
  const d = editing || { date: F.isoDate(Date.now()), location: '', depth: null, holdSec: null, type: 'cwt', notes: '', buddy: true, attachments: [] };
  // working copy of attachments: existing records + newly picked files
  let atts = d.attachments.map((a) => ({ ...a }));
  const pending = new Map(); // id -> {blob, name, type, size}
  const removed = new Set();
  const lastLocations = [...new Set([...st.dives].reverse().map((x) => x.location))].slice(0, 6);

  const html = `${header({ title: editing ? 'تعديل الغوصة' : 'غوصة جديدة', sub: 'تسجيل يدوي', back: '#/dive' })}
  <section class="page form-page">
    <div class="form-hero art-surface-soft"><span class="action-ic">${icon('mask')}</span><p>دوّن غوصتك كما حدثت. كل سجل يُحفظ بشكل مستقل ويمكنك تعديله أو حذفه لاحقاً.</p></div>
    <form id="diveForm" novalidate>
      <div class="card form-card">
        <div class="field"><label for="f-date">${icon('calendar')} تاريخ الغوصة</label>
          <input id="f-date" name="date" type="date" lang="en" dir="ltr" value="${d.date}" max="${F.isoDate(Date.now())}" required><small class="err" data-err="date"></small></div>
        <div class="field"><label for="f-loc">${icon('place')} الموقع</label>
          <input id="f-loc" name="location" type="text" maxlength="80" placeholder="مثال: العقبة — الحديقة اليابانية" value="${F.esc(d.location)}" list="locs" autocomplete="off" required>
          <datalist id="locs">${lastLocations.map((l) => `<option value="${F.esc(l)}">`).join('')}</datalist>
          <small class="err" data-err="location"></small></div>
      </div>

      <div class="card form-card">
        <div class="field"><label for="f-depth">${icon('depth')} أقصى عمق</label>
          <div class="input-unit" dir="ltr"><input id="f-depth" name="depth" type="text" inputmode="decimal" lang="en" placeholder="0.0" value="${d.depth ?? ''}"><span>m</span></div>
          <small class="err" data-err="depth"></small></div>
        <div class="field"><label>${icon('stopwatch')} مدة حبس النفس</label>
          <div class="hold-inputs" dir="ltr">
            <div class="input-unit"><input name="holdMin" type="text" inputmode="numeric" lang="en" placeholder="0" value="${d.holdSec != null ? Math.floor(d.holdSec / 60) : ''}" aria-label="دقائق"><span>min</span></div>
            <b>:</b>
            <div class="input-unit"><input name="holdSec" type="text" inputmode="numeric" lang="en" placeholder="00" value="${d.holdSec != null ? F.pad(d.holdSec % 60) : ''}" aria-label="ثواني"><span>sec</span></div>
          </div>
          <small class="err" data-err="hold"></small></div>
      </div>

      <div class="card form-card">
        <label class="field-label">${icon('wave')} نوع الغوصة</label>
        <div class="chips-select">${C.DIVE_TYPES.map((t) => `<label class="chip-opt"><input type="radio" name="type" value="${t.id}" ${d.type === t.id ? 'checked' : ''}><span>${t.label}</span></label>`).join('')}</div>
        <small class="err" data-err="type"></small>
        <label class="switch-row"><span>${icon('buddy')} غصت مع رفيق يراقبني</span><input type="checkbox" name="buddy" class="switch" ${d.buddy ? 'checked' : ''}></label>
      </div>

      <div class="card form-card">
        <div class="field"><label for="f-notes">${icon('edit')} ملاحظات</label>
          <textarea id="f-notes" name="notes" rows="4" maxlength="1000" placeholder="الظروف، الرؤية، حرارة الماء، كيف شعرت…">${F.esc(d.notes)}</textarea></div>
        <label class="field-label">${icon('camera')} صور أو فيديو (اختياري)</label>
        <div class="att-grid" id="attGrid"></div>
        <label class="btn btn-soft att-add">${icon('plus')} إرفاق ملف<input type="file" id="attInput" accept="image/*,video/*" multiple hidden></label>
        <small class="hint">تُحفظ المرفقات على جهازك فقط.</small>
      </div>

      ${safetyNote(true)}

      <div class="form-actions">
        <button type="submit" class="btn btn-primary btn-lg block">${icon('check')} ${editing ? 'حفظ التعديلات' : 'حفظ الغوصة'}</button>
        ${editing ? `<button type="button" class="btn btn-end block" id="delDive">${icon('trash')} حذف الغوصة</button>` : ''}
      </div>
    </form>
  </section>`;

  const urls = [];
  async function renderAtts(root) {
    const grid = $('#attGrid', root);
    urls.splice(0).forEach((u) => URL.revokeObjectURL(u));
    const visible = atts.filter((a) => !removed.has(a.id));
    const parts = await Promise.all(visible.map(async (a) => {
      let blob = pending.get(a.id)?.blob;
      if (!blob) blob = (await S.getMedia(a.id).catch(() => null))?.blob;
      const u = blob ? URL.createObjectURL(blob) : '';
      if (u) urls.push(u);
      const media = !u ? `<span class="att-missing">${icon('file')}</span>` : a.type.startsWith('video') ? `<video src="${u}" muted playsinline preload="metadata"></video><span class="att-badge">${icon('video')}</span>` : `<img src="${u}" alt="">`;
      return `<div class="att">${media}<button type="button" class="att-x" data-rm="${a.id}" aria-label="إزالة">${icon('close')}</button></div>`;
    }));
    grid.innerHTML = parts.join('');
    $$('[data-rm]', grid).forEach((b) => b.addEventListener('click', () => { removed.add(b.dataset.rm); renderAtts(root); }));
  }

  return {
    html,
    mount(root) {
      renderAtts(root);
      $('#attInput', root).addEventListener('change', (e) => {
        for (const f of e.target.files) {
          if (!/^(image|video)\//.test(f.type)) { toast('يمكن إرفاق الصور والفيديو فقط', 'bad'); continue; }
          if (f.size > MAX_FILE) { toast('الملف أكبر من 60 MB', 'bad'); continue; }
          const id = C.uid('media');
          pending.set(id, { blob: f, name: f.name, type: f.type, size: f.size });
          atts.push({ id, name: f.name, type: f.type, size: f.size });
        }
        e.target.value = '';
        renderAtts(root);
      });
      const form = $('#diveForm', root);
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = new FormData(form);
        const input = { date: F.L(fd.get('date')), location: fd.get('location'), depth: fd.get('depth'), holdMin: fd.get('holdMin'), holdSec: fd.get('holdSec'), type: fd.get('type'), notes: fd.get('notes'), buddy: fd.get('buddy') === 'on' };
        const finalAtts = atts.filter((a) => !removed.has(a.id));
        const errs = C.validateDive(input).errors;
        $$('[data-err]', root).forEach((el) => { el.textContent = errs[el.dataset.err] || ''; el.closest('.field')?.classList.toggle('invalid', !!errs[el.dataset.err]); });
        if (Object.keys(errs).length) { $('.invalid', root)?.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
        try {
          for (const a of finalAtts) if (pending.has(a.id)) await S.putMedia({ id: a.id, ...pending.get(a.id) });
        } catch (err) { toast('تعذّر حفظ المرفقات — المساحة غير كافية؟', 'bad'); return; }
        const r = S.update((s) => (editing ? C.updateDive(s, editing.id, input, finalAtts) : C.addDive(s, input, finalAtts)));
        if (!r.ok) { toast(Object.values(r.errors)[0], 'bad'); return; }
        for (const id of removed) if (!pending.has(id)) S.deleteMedia(id).catch(() => {});
        toast(editing ? 'تم حفظ التعديلات' : 'تمت إضافة الغوصة إلى دفترك');
        go('#/dive');
      });
      $('#delDive', root)?.addEventListener('click', async () => {
        const ok = await confirmDialog({ title: 'حذف هذه الغوصة؟', text: `${F.esc(editing.location)} — ${F.date(C.diveTime(editing))}. سيتم حذف السجل ومرفقاته نهائياً.`, ok: 'حذف', tone: 'danger', icon: 'trash' });
        if (!ok) return;
        const r = S.update((s) => C.deleteDive(s, editing.id));
        if (r.ok) for (const a of r.dive.attachments) S.deleteMedia(a.id).catch(() => {});
        toast('تم حذف الغوصة');
        go('#/dive');
      });
    },
    unmount() { urls.forEach((u) => URL.revokeObjectURL(u)); },
  };
}
