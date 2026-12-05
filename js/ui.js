/* Yip Yip: small helpers shared by every screen (formatting, icons, the form dialog, toasts). */
(function () {
  'use strict';
  const YY = (window.YY = window.YY || {});
  const U = (YY.util = {});
  const ui = (YY.ui = {});

  /* ---------- text ---------- */
  U.esc = (s) =>
    String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const esc = U.esc;
  /** Escaped text with line breaks kept. */
  U.multiline = (s) => esc(s).replace(/\n/g, '<br>');

  /* ---------- dates (stored as local 'YYYY-MM-DD' strings) ---------- */
  U.ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  U.today = () => U.ymd(new Date());
  U.parse = (s) => {
    if (!s) return null;
    const [y, m, d] = String(s).split('-').map(Number);
    const dt = new Date(y, (m || 1) - 1, d || 1);
    return isNaN(dt) ? null : dt;
  };
  U.fmtDate = (s, opts) => {
    const d = U.parse(s);
    return d ? d.toLocaleDateString('en-US', opts || { month: 'short', day: 'numeric', year: 'numeric' }) : '—';
  };
  U.fmtMonth = (s) => U.fmtDate(s, { month: 'short', year: 'numeric' });
  U.daysBetween = (a, b) => Math.round((U.parse(b) - U.parse(a)) / 86400000);
  U.addDays = (s, n) => {
    const d = U.parse(s);
    d.setDate(d.getDate() + n);
    return U.ymd(d);
  };
  U.addMonths = (s, n) => {
    const d = U.parse(s);
    const day = d.getDate();
    d.setMonth(d.getMonth() + n);
    if (d.getDate() !== day) d.setDate(0); // Jan 31 + 1 month = Feb 28
    return U.ymd(d);
  };
  /** "in 3 days", "2 months ago", "today" */
  U.relDays = (n) => {
    if (n === 0) return 'today';
    const a = Math.abs(n);
    let txt;
    if (a < 14) txt = `${a} day${a === 1 ? '' : 's'}`;
    else if (a < 60) txt = `${Math.round(a / 7)} weeks`;
    else if (a < 730) txt = `${Math.round(a / 30.4)} months`;
    else txt = `${(a / 365.25).toFixed(1).replace(/\.0$/, '')} years`;
    return n > 0 ? `in ${txt}` : `${txt} ago`;
  };

  /* ---------- numbers ---------- */
  U.num = (v) => (v === '' || v == null || isNaN(Number(v)) ? null : Number(v));
  U.fmtMiles = (n) => (U.num(n) == null ? '—' : Math.round(Number(n)).toLocaleString('en-US'));
  U.fmtMoney = (n) => {
    if (U.num(n) == null) return '';
    const v = Number(n);
    return v.toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 });
  };
  U.fmtSize = (b) => (b > 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
  U.telHref = (p) => 'tel:' + String(p || '').replace(/[^\d+]/g, '');

  /* ---------- icons (24px stroke icons) ---------- */
  const ICONS = {
    home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    id: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="9" cy="10.5" r="2.3"/><path d="M5.5 16.5c.7-1.7 2-2.5 3.5-2.5s2.8.8 3.5 2.5M15.5 9.5h3M15.5 13.5h3"/>',
    wrench: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
    alert: '<path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><path d="M12 9v4M12 17h.01"/>',
    gauge: '<path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
    book: '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    edit: '<path d="M17 3a2.83 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5z"/>',
    trash: '<path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
    link: '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14 21 3"/>',
    drop: '<path d="m12 2.69 5.66 5.66a8 8 0 1 1-11.31 0z"/>',
    calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M16 13H8M16 17H8M10 9H8"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
    dollar: '<path d="M12 1v22M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',
    printer: '<path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
    chevron: '<path d="m9 18 6-6-6-6"/>',
    wind: '<path d="M9.59 4.59A2 2 0 1 1 11 8H2m10.59 11.41A2 2 0 1 0 14 16H2m15.73-8.27A2.5 2.5 0 1 1 19.5 12H2"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>',
    bulb: '<path d="M9 18h6M10 22h4M15.09 14c.18-.98.65-1.74 1.41-2.5A4.65 4.65 0 0 0 18 8 6 6 0 0 0 6 8c0 1 .23 2.23 1.5 3.5A4.61 4.61 0 0 1 8.91 14"/>',
    note: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    pin: '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>',
    more: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
    refresh: '<path d="M3 12a9 9 0 0 1 15.74-6.26L21 8M21 3v5h-5M21 12a9 9 0 0 1-15.74 6.26L3 16M3 21v-5h5"/>',
    fuel: '<path d="M3 22h12M4 9h10M14 22V4a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v18M14 13h2a2 2 0 0 1 2 2v2a2 2 0 0 0 4 0V9.83a2 2 0 0 0-.59-1.42L18 5"/>',
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  };
  U.icon = (name, cls = '') =>
    `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;
  const icon = U.icon;

  /* ---------- toast ---------- */
  let toastTimer;
  ui.toast = (msg, tone = '') => {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.className = `toast show ${tone}`;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (el.className = 'toast'), tone === 'bad' ? 6000 : 3200);
  };

  /* ---------- form dialog ----------
     ui.form({ title, intro, fields, values, submitLabel, onSubmit(values), onDelete() })
     field: { name, label, type, required, half, keep, placeholder, hint, options, list, step, min, showIf: {field: value} }
     half: two to a row; add keep to stay two to a row on a phone as well (short numbers and dates)
     focus: 'save' starts on the Save button (for forms that are fine as they open), so no keyboard pops up
     types: text | tel | url | date | number | textarea | select | segmented | checks
  */
  let listSeq = 0;
  function fieldHtml(f, v) {
    const id = `f-${f.name}`;
    const val = v[f.name];
    const req = f.required ? ' required' : '';
    const ph = f.placeholder ? ` placeholder="${esc(f.placeholder)}"` : '';
    let control;
    switch (f.type) {
      case 'textarea':
        control = `<textarea id="${id}" name="${f.name}" rows="${f.rows || 3}"${ph}${req}>${esc(val)}</textarea>`;
        break;
      case 'select':
        control = `<select id="${id}" name="${f.name}"${req}>${f.options
          .map((o) => {
            const ov = typeof o === 'string' ? o : o.value;
            const ol = typeof o === 'string' ? o : o.label;
            return `<option value="${esc(ov)}"${String(val ?? '') === String(ov) ? ' selected' : ''}>${esc(ol)}</option>`;
          })
          .join('')}</select>`;
        break;
      case 'segmented':
        control = `<div class="seg" role="radiogroup" aria-label="${esc(f.label)}">${f.options
          .map(
            (o, i) =>
              `<label><input type="radio" id="${id}-${i}" name="${f.name}" value="${esc(o.value)}"${String(val) === String(o.value) ? ' checked' : ''}><span>${esc(o.label)}</span></label>`
          )
          .join('')}</div>`;
        break;
      case 'checks': {
        const set = new Set(val || []);
        control = f.options.length
          ? `<div class="checks">${f.options
              .map(
                (o, i) =>
                  `<label class="check-chip"><input type="checkbox" id="${id}-${i}" name="${f.name}" value="${esc(o.value)}"${set.has(o.value) ? ' checked' : ''}><span>${esc(o.label)}</span></label>`
              )
              .join('')}</div>`
          : '<p class="hint">Nothing to pick from yet.</p>';
        break;
      }
      default: {
        let extra = '';
        let listAttr = '';
        if (f.list && f.list.length) {
          const lid = `dl-${++listSeq}`;
          listAttr = ` list="${lid}"`;
          extra = `<datalist id="${lid}">${f.list.map((o) => `<option value="${esc(o)}"></option>`).join('')}</datalist>`;
        }
        const num = f.type === 'number' ? ` step="${f.step || 'any'}" min="${f.min ?? 0}" inputmode="decimal"` : '';
        control = `<input id="${id}" name="${f.name}" type="${f.type || 'text'}" value="${esc(val)}"${ph}${req}${num}${listAttr} autocomplete="off">${extra}`;
      }
    }
    const show = f.showIf ? ` data-show-field="${Object.keys(f.showIf)[0]}" data-show-value="${esc(Object.values(f.showIf)[0])}"` : '';
    const labelFor = f.type === 'segmented' || f.type === 'checks' ? '' : ` for="${id}"`;
    return `<div class="field${f.half ? ' half' : ''}${f.keep ? ' keep' : ''}"${show}>
      <label${labelFor}>${esc(f.label)}${f.required ? '' : f.optionalMark === false ? '' : ''}</label>
      ${control}
      ${f.hint ? `<p class="hint">${f.hint}</p>` : ''}
    </div>`;
  }

  function collect(form, fields) {
    const out = {};
    for (const f of fields) {
      if (f.type === 'checks') {
        out[f.name] = [...form.querySelectorAll(`input[name="${f.name}"]:checked`)].map((i) => i.value);
      } else if (f.type === 'segmented') {
        const c = form.querySelector(`input[name="${f.name}"]:checked`);
        out[f.name] = c ? c.value : '';
      } else {
        const el = form.elements[f.name];
        let v = el ? el.value.trim() : '';
        if (f.type === 'number') v = v === '' ? '' : Number(v);
        out[f.name] = v;
      }
    }
    return out;
  }

  ui.form = function ({ title, intro, fields, values = {}, submitLabel = 'Save', onSubmit, onDelete, deleteLabel = 'Delete', focus }) {
    const dlg = document.getElementById('dlg');
    dlg.innerHTML = `<form class="form" method="dialog">
      <header class="dlg-head">
        <h2>${esc(title)}</h2>
        <button type="button" class="icon-btn" data-close aria-label="Close">${icon('x')}</button>
      </header>
      <div class="dlg-body">
        ${intro ? `<p class="dlg-intro">${intro}</p>` : ''}
        <div class="fields">${fields.map((f) => fieldHtml(f, values)).join('')}</div>
      </div>
      <footer class="dlg-foot">
        ${onDelete ? `<button type="button" class="btn ghost danger" data-delete>${icon('trash')}<span>${esc(deleteLabel)}</span></button>` : ''}
        <span class="grow"></span>
        <button type="button" class="btn ghost" data-close>Cancel</button>
        <button type="submit" class="btn primary">${esc(submitLabel)}</button>
      </footer>
    </form>`;
    const form = dlg.querySelector('form');

    const syncShow = () => {
      form.querySelectorAll('[data-show-field]').forEach((wrap) => {
        const ctl = form.querySelector(`input[name="${wrap.dataset.showField}"]:checked`) || form.elements[wrap.dataset.showField];
        wrap.hidden = !ctl || ctl.value !== wrap.dataset.showValue;
      });
    };
    form.addEventListener('change', syncShow);
    syncShow();

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!form.reportValidity()) return;
      const result = onSubmit(collect(form, fields));
      if (result === false) return;
      dlg.close();
    });
    dlg.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => dlg.close()));
    const del = dlg.querySelector('[data-delete]');
    if (del) {
      // two taps to delete: the first one arms the button
      del.addEventListener('click', () => {
        if (del.dataset.armed) {
          onDelete();
          dlg.close();
        } else {
          del.dataset.armed = '1';
          del.querySelector('span').textContent = 'Tap again to delete';
          del.classList.add('armed');
        }
      });
    }
    dlg.showModal();
    // start typing in the first empty box (dates are prefilled, so they are skipped)
    const firstEmpty = [...form.querySelectorAll('input:not([type=radio]):not([type=checkbox]):not([type=date]), textarea')].find((el) => !el.value && !el.closest('[hidden]'));
    if (firstEmpty && focus !== 'save') firstEmpty.focus();
    else form.querySelector('button[type=submit]').focus();
  };

  /** A read-only dialog for longer text. */
  ui.sheet = function ({ title, html }) {
    const dlg = document.getElementById('dlg');
    dlg.innerHTML = `<div class="form">
      <header class="dlg-head"><h2>${esc(title)}</h2><button type="button" class="icon-btn" data-close aria-label="Close">${icon('x')}</button></header>
      <div class="dlg-body prose">${html}</div>
      <footer class="dlg-foot"><span class="grow"></span><button type="button" class="btn primary" data-close>Done</button></footer>
    </div>`;
    dlg.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => dlg.close()));
    dlg.showModal();
  };

  /** Ask for a file; resolves with the File or null. */
  ui.pickFile = (accept) =>
    new Promise((resolve) => {
      const input = document.getElementById('file-pick');
      input.value = '';
      input.accept = accept || '';
      input.onchange = () => resolve(input.files[0] || null);
      input.click();
    });

  /** Save a file. On a phone this opens the share sheet (Save to Files, AirDrop); elsewhere it downloads.
      Resolves to 'shared', 'cancelled' or 'downloaded'. */
  U.download = async (name, content, type = 'text/plain') => {
    const blob = content instanceof Blob ? content : new Blob([content], { type });
    const touch = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    if (touch && navigator.canShare && typeof File === 'function') {
      const file = new File([blob], name, { type: blob.type || type });
      if (navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({ files: [file] });
          return 'shared';
        } catch (e) {
          if (e && e.name === 'AbortError') return 'cancelled';
          /* anything else: fall back to a plain download */
        }
      }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    return 'downloaded';
  };
})();
