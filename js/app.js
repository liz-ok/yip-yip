/* Yip Yip: startup, menu, routing and click handling. */
(function () {
  'use strict';
  const YY = window.YY;
  const U = YY.util;
  const { esc, icon } = U;

  // The first four are the everyday screens. The rest sit behind "More" on a phone.
  const NAV = [
    { id: 'dashboard', label: () => 'Home', icon: 'home' },
    { id: 'maintenance', label: () => 'Maintenance', short: 'Service', icon: 'wrench' },
    { id: 'problems', label: () => 'Problems', icon: 'alert' },
    { id: 'insurance', label: () => 'Insurance', icon: 'shield' },
    { id: 'about', label: () => `About ${YY.state.car.nickname}`, icon: 'id', more: true, hint: 'Passport, specs, part numbers and the story so far' },
    { id: 'gas', label: () => 'Gas', icon: 'fuel', more: true, hint: 'Fill-ups, what you spend and miles per gallon' },
    { id: 'mileage', label: () => 'Mileage', icon: 'gauge', more: true, hint: 'Odometer readings and how much you drive' },
    { id: 'manuals', label: () => 'Manuals', icon: 'book', more: true, hint: 'Owner’s manual, how-to guides and your own PDFs' },
    { id: 'export', label: () => 'Backup and export', icon: 'download', more: true, hint: 'Save a backup, spreadsheets, a printable report' },
  ];
  YY.NAV = NAV;
  const TITLES = { glovebox: 'Glovebox card', report: 'Report', more: 'More' };

  function route() {
    const [id, sub] = location.hash.replace(/^#\/?/, '').split('/');
    return { id: YY.views[id] ? id : 'dashboard', sub: sub || '' };
  }

  function badges() {
    const up = YY.calc.upcoming();
    return {
      maintenance: up.filter((d) => d.status === 'overdue' || d.status === 'soon').length,
      problems: YY.state.problems.filter((p) => p.status !== 'resolved').length,
      insurance: YY.calc.papers().filter((p) => p.status !== 'ok').length, // a renewal coming up, or overdue
    };
  }

  function renderNav(active) {
    const b = badges();
    const current = { report: 'export', glovebox: 'insurance' }[active] || active;
    const link = (n, short, on = n.id === current) =>
      `<a href="#/${n.id}" class="${on ? 'active' : ''}"${on ? ' aria-current="page"' : ''}>
        ${icon(n.icon)}<span>${esc(short ? n.short || n.label() : n.label())}</span>${b[n.id] ? `<b class="badge" aria-label="${b[n.id]} need attention">${b[n.id]}</b>` : ''}
      </a>`;
    const main = NAV.filter((n) => !n.more);
    const more = NAV.filter((n) => n.more);
    document.getElementById('nav').innerHTML = main.map((n) => link(n, false)).join('') + '<span class="nav-sep" aria-hidden="true"></span>' + more.map((n) => link(n, false)).join('');
    const inMore = current === 'more' || more.some((n) => n.id === current);
    document.getElementById('tabbar').innerHTML = main.map((n) => link(n, true)).join('') + link({ id: 'more', label: () => 'More', icon: 'more' }, true, inMore);
    document.getElementById('brand-sub').textContent = `${YY.state.car.nickname}'s flight log`;
    const foot = document.getElementById('save-state');
    foot.dataset.syncLine = 'side';
    foot.dataset.state = YY.sync.status().state;
    foot.innerHTML = YY.savedLine('side');
  }

  /** Show attached photos (they load separately from the page). */
  function hydrateFiles() {
    document.querySelectorAll('img[data-file-img]').forEach(async (img) => {
      const url = await YY.files.url(img.dataset.fileImg);
      if (url) img.src = url;
    });
  }

  let lastKey = '';
  YY.render = function () {
    const r = route();
    const key = `${r.id}/${r.sub}`;
    const same = key === lastKey;
    const view = document.getElementById('view');
    const y = window.scrollY;
    // remember which fold-outs were open so a save does not snap them shut
    const open = same ? [...view.querySelectorAll('details')].map((d) => d.open) : [];

    view.innerHTML = YY.views[r.id](r.sub);
    document.body.dataset.route = r.id;
    document.title = r.id === 'dashboard' ? 'Yip Yip' : `${TITLES[r.id] || NAV.find((n) => n.id === r.id).label()} · Yip Yip`;
    renderNav(r.id);
    hydrateFiles();

    if (same) {
      view.querySelectorAll('details').forEach((d, i) => {
        if (open[i]) d.open = true;
      });
      window.scrollTo(0, y);
    } else {
      const target = r.sub && document.getElementById(r.sub);
      if (target) target.scrollIntoView({ block: 'start' });
      else window.scrollTo(0, 0);
      histFilter.cat = 'all';
    }
    lastKey = key;
  };

  /* ---------- history filter (works on the page, no re-render, so typing keeps focus) ---------- */
  const histFilter = { cat: 'all' };
  function applyHistFilter() {
    const q = (document.getElementById('hist-search') || { value: '' }).value.trim().toLowerCase();
    let shown = 0;
    document.querySelectorAll('.hist-year').forEach((sec) => {
      let any = false;
      sec.querySelectorAll('li[data-cat]').forEach((li) => {
        const ok = (histFilter.cat === 'all' || li.dataset.cat === histFilter.cat) && (!q || li.textContent.toLowerCase().includes(q));
        li.hidden = !ok;
        if (ok) any = true;
      });
      sec.hidden = !any;
      if (any) shown++;
    });
    const none = document.getElementById('hist-none');
    if (none) none.hidden = shown > 0;
  }

  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-action]');
    if (el) {
      const fn = YY.actions[el.dataset.action];
      if (fn) {
        e.preventDefault();
        fn(el.dataset, el);
      }
      return;
    }
    const chip = e.target.closest('[data-filter]');
    if (chip) {
      histFilter.cat = chip.dataset.filter;
      document.querySelectorAll('[data-filter]').forEach((c) => c.classList.toggle('active', c === chip));
      applyHistFilter();
    }
  });
  document.addEventListener('change', (e) => {
    const el = e.target.closest('[data-change]');
    if (el && YY.changes[el.dataset.change]) YY.changes[el.dataset.change](el.dataset, el.value, el);
  });
  /** Honda bulletins: filter the list as you type. */
  function applyBulletinFilter(q) {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    let shown = 0;
    document.querySelectorAll('#tsb-list > li').forEach((li) => {
      const text = li.textContent.toLowerCase();
      li.hidden = !words.every((w) => text.includes(w));
      if (!li.hidden) shown++;
    });
    const none = document.getElementById('tsb-none');
    if (none) none.hidden = shown > 0;
  }
  document.addEventListener('input', (e) => {
    if (e.target.id === 'hist-search') applyHistFilter();
    if (e.target.id === 'tsb-search') applyBulletinFilter(e.target.value);
  });
  window.addEventListener('hashchange', () => YY.render());

  /* ---------- quick links, e.g. from an iPhone Shortcut ----------
     …/?odo=98420   adds today's odometer reading
     …/?ask=odo     opens the odometer form                                  */
  function quickLinks() {
    const q = new URLSearchParams(location.search);
    if (!q.has('odo') && !q.has('ask')) return;
    const miles = Number(q.get('odo'));
    history.replaceState(null, '', location.pathname + location.hash);
    if (q.get('ask') === 'odo') return setTimeout(() => YY.actions['odo:add'](), 50);
    if (Number.isFinite(miles) && miles > 0 && miles < 2000000) {
      YY.state.odometer.push({ id: YY.uid('o-'), date: U.today(), miles: Math.round(miles), note: 'Quick update' });
      YY.store.save();
      setTimeout(() => YY.ui.toast(`Odometer: ${U.fmtMiles(miles)} mi`), 50);
    }
  }

  /** The phone copy: keep working with no signal, and ask the browser not to clear the logbook. */
  function standalone() {
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    const secure = location.protocol === 'https:' || location.hostname === 'localhost';
    if (!secure || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker
      .register('sw.js')
      .then(() => navigator.serviceWorker.ready)
      .then((reg) => {
        // fonts were fetched before the offline worker existed: hand it the list so it keeps a copy
        const fonts = performance
          .getEntriesByType('resource')
          .map((r) => r.name)
          .filter((u) => /^https:\/\/fonts\.(googleapis|gstatic)\.com\//.test(u));
        if (reg.active && fonts.length) reg.active.postMessage({ fonts });
      })
      .catch(() => {});
  }

  async function boot() {
    await YY.store.load();
    quickLinks();
    YY.render();
    YY.sync.start(); // if this device is connected to the online copy, catch up with it
    YY.updates.auto(); // a quiet look at NHTSA for new recalls, about once a week
    if (YY.store.mode === 'local') standalone();
  }
  boot();
})();
