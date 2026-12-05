/* Yip Yip: where the logbook lives, plus everything that is calculated from it.

   Storage:
   - Started with server.py (the normal way): data is saved to data/appa.json, attachments to data/files/.
   - Opened as plain static files (no server), which is how the phone copy runs: data stays on that
     device, in the browser's own storage (localStorage + IndexedDB).
*/
(function () {
  'use strict';
  const YY = (window.YY = window.YY || {});
  const U = YY.util;
  const LS_KEY = 'yipyip.v1';
  const store = (YY.store = { mode: 'local', saving: false, dirty: false });

  YY.uid = (p = '') => p + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-5);
  const clone = (o) => JSON.parse(JSON.stringify(o));

  const COLLECTIONS = ['odometer', 'services', 'schedule', 'problems', 'recalls', 'incidents', 'resources', 'fuel'];

  function fresh() {
    const s = clone(YY.seed);
    s.rev = 0;
    return s;
  }

  /** Fill in anything missing, and bring in items added to a newer seed (never overwrites your edits). */
  function normalize(s) {
    const seed = YY.seed;
    for (const k of COLLECTIONS) if (!Array.isArray(s[k])) s[k] = [];
    if (!Array.isArray(s.removedSeedIds)) s.removedSeedIds = [];
    s.car = Object.assign({}, clone(seed.car), s.car || {});
    if (!Array.isArray(s.car.specs)) s.car.specs = clone(seed.car.specs);
    if (!Array.isArray(s.car.story)) s.car.story = clone(seed.car.story || []);
    s.insurance = Object.assign({}, clone(seed.insurance), s.insurance || {});
    s.settings = Object.assign({}, clone(seed.settings), s.settings || {});
    for (const p of s.problems) {
      if (!Array.isArray(p.events)) p.events = [];
      if (p.keywords == null) p.keywords = (seed.problems.find((x) => x.id === p.id) || {}).keywords || '';
    }

    if ((s.seedVersion || 0) < seed.seedVersion) {
      if ((s.seedVersion || 0) < 2) {
        // v2: spark plugs became their own reminder. Rename the old combined one unless you had reworded it.
        const old = s.schedule.find((x) => x.id === 'seed-timing');
        const now = seed.schedule.find((x) => x.id === 'seed-timing');
        if (old && now && old.title === 'Timing belt, water pump check, spark plugs, valves') {
          old.title = now.title;
          if (/^The big one: typically/.test(old.notes || '')) old.notes = now.notes;
        }
      }
      const gone = new Set(s.removedSeedIds);
      const addMissing = (mine, theirs) => {
        const have = new Set(mine.map((x) => x.id));
        for (const item of theirs) if (!have.has(item.id) && !gone.has(item.id)) mine.push(clone(item));
      };
      for (const k of COLLECTIONS) addMissing(s[k], seed[k] || []);
      addMissing(s.car.specs, seed.car.specs);
      addMissing(s.car.story, seed.car.story || []);
      s.seedVersion = seed.seedVersion;
    }
    return s;
  }
  store.normalize = normalize;

  store.load = async function () {
    let data = null;
    store.mode = 'local';
    // server.py only ever serves plain http. A copy hosted on https (the phone) has no server to ask,
    // and asking anyway would stall the start on a weak signal.
    if (location.protocol === 'http:') {
      const ctl = new AbortController();
      const giveUp = setTimeout(() => ctl.abort(), 4000);
      try {
        const r = await fetch('api/data', { cache: 'no-store', signal: ctl.signal });
        if (r.ok && r.headers.get('X-Yip-Server')) {
          store.mode = 'server';
          const j = await r.json();
          data = j && j.empty ? null : j;
        }
      } catch (e) {
        /* no server: fall through to browser storage */
      }
      clearTimeout(giveUp);
    }
    if (store.mode === 'local') {
      try {
        const raw = localStorage.getItem(LS_KEY);
        if (raw) data = JSON.parse(raw);
      } catch (e) {
        console.warn('Could not read saved data', e);
      }
    }
    YY.state = normalize(data || fresh());
  };

  let timer = null;
  store.save = function () {
    if (store.mode === 'server') {
      clearTimeout(timer);
      timer = setTimeout(push, 200);
    } else {
      try {
        localStorage.setItem(LS_KEY, JSON.stringify(YY.state));
      } catch (e) {
        YY.ui.toast('This browser refused to save. Export a backup now so nothing is lost.', 'bad');
      }
    }
    if (YY.sync) YY.sync.touch(); // and the online copy follows a moment later, if sync is on
  };

  async function push() {
    if (store.saving) {
      store.dirty = true;
      return;
    }
    store.saving = true;
    try {
      const r = await fetch('api/data', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'X-Yip': '1', 'X-Yip-Rev': String(YY.state.rev || 0) },
        body: JSON.stringify(YY.state),
      });
      if (r.status === 409) {
        store.dirty = false;
        await store.load();
        YY.render();
        YY.ui.toast('The logbook was changed in another window, so the latest copy was reloaded. Please redo your last change.', 'bad');
      } else if (r.ok) {
        YY.state.rev = (await r.json()).rev;
      } else {
        throw new Error('HTTP ' + r.status);
      }
    } catch (e) {
      YY.ui.toast('Could not save to the logbook file. Is the Yip Yip server still running?', 'bad');
    }
    store.saving = false;
    if (store.dirty) {
      store.dirty = false;
      push();
    }
  }

  /* ---------- attachments (PDFs, photos) ---------- */
  const files = (YY.files = {});
  function idb() {
    return new Promise((res, rej) => {
      const rq = indexedDB.open('yipyip-files', 1);
      rq.onupgradeneeded = () => rq.result.createObjectStore('files');
      rq.onsuccess = () => res(rq.result);
      rq.onerror = () => rej(rq.error);
    });
  }
  async function idbDo(mode, fn) {
    const db = await idb();
    return new Promise((res, rej) => {
      const tx = db.transaction('files', mode);
      const rq = fn(tx.objectStore('files'));
      tx.oncomplete = () => res(rq && rq.result);
      tx.onerror = () => rej(tx.error);
    });
  }
  files.put = async (id, file) => {
    if (store.mode === 'server') {
      const r = await fetch('api/files/' + id, {
        method: 'PUT',
        headers: { 'Content-Type': file.type || 'application/octet-stream', 'X-Yip': '1' },
        body: file,
      });
      if (!r.ok) throw new Error('Upload failed (' + r.status + ')');
    } else {
      await idbDo('readwrite', (os) => os.put(file, id));
    }
  };
  files.blob = async (id) => {
    if (store.mode === 'server') {
      const r = await fetch('api/files/' + id);
      return r.ok ? r.blob() : null;
    }
    return (await idbDo('readonly', (os) => os.get(id))) || null;
  };
  files.url = async (id) => {
    if (store.mode === 'server') return 'api/files/' + id;
    const blob = await files.blob(id);
    return blob ? URL.createObjectURL(blob) : null;
  };
  files.del = async (id) => {
    try {
      if (store.mode === 'server') await fetch('api/files/' + id, { method: 'DELETE', headers: { 'X-Yip': '1' } });
      else await idbDo('readwrite', (os) => os.delete(id));
    } catch (e) {
      /* nothing to clean up */
    }
  };

  /* ---------- calculations ---------- */
  const calc = (YY.calc = {});

  /** Every odometer reading we know of: manual checks plus any log entry that recorded mileage. */
  calc.readings = function () {
    const s = YY.state;
    const out = [];
    for (const o of s.odometer) if (U.num(o.miles) != null && o.date) out.push({ date: o.date, miles: +o.miles, source: o.note || 'Odometer check', kind: 'odo', id: o.id });
    for (const v of s.services) if (U.num(v.miles) != null && v.date) out.push({ date: v.date, miles: +v.miles, source: v.title, kind: 'service', id: v.id });
    for (const p of s.problems) {
      if (U.num(p.firstMiles) != null && p.firstNoticed) out.push({ date: p.firstNoticed, miles: +p.firstMiles, source: `${p.title}: first noticed`, kind: 'problem', id: p.id });
      for (const e of p.events) if (U.num(e.miles) != null && e.date) out.push({ date: e.date, miles: +e.miles, source: `${p.code || p.title}: ${calc.eventType(e.type).label}`, kind: 'problem', id: p.id });
    }
    for (const i of s.incidents) if (U.num(i.miles) != null && i.date) out.push({ date: i.date, miles: +i.miles, source: i.title || 'Incident', kind: 'incident', id: i.id });
    for (const f of s.fuel) if (U.num(f.miles) != null && f.date) out.push({ date: f.date, miles: +f.miles, source: f.station ? `Fill-up at ${f.station}` : 'Fill-up', kind: 'fuel', id: f.id });
    for (const st of s.car.story || []) if (U.num(st.miles) != null && st.date) out.push({ date: st.date, miles: +st.miles, source: st.title, kind: 'story', id: st.id });
    if (U.num(s.car.purchaseMiles) != null && s.car.purchaseDate) out.push({ date: s.car.purchaseDate, miles: +s.car.purchaseMiles, source: 'Bought the car', kind: 'car', id: 'purchase' });
    out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.miles - b.miles));
    // the same moment can be logged in two places (say a checkpoint and an incident): count it once
    return out.filter((x, i) => i === 0 || x.date !== out[i - 1].date || x.miles !== out[i - 1].miles);
  };

  /** Current odometer: the last real reading, nudged forward by your recent driving pace. */
  calc.odometer = function () {
    const r = calc.readings();
    if (!r.length) return { value: null, actual: null, perDay: null, estimated: false };
    const last = r[r.length - 1];
    const today = U.today();
    const since = Math.max(0, U.daysBetween(last.date, today));
    const far = (x) => U.daysBetween(x.date, last.date) >= 14 && last.miles > x.miles;
    const windowStart = U.addDays(last.date, -183);
    const base = r.filter((x) => x.date >= windowStart).find(far) || r.find(far);
    const perDay = base ? (last.miles - base.miles) / U.daysBetween(base.date, last.date) : null;
    const est = perDay && since > 0 ? Math.round(last.miles + perDay * since) : last.miles;
    // "stale": the newest real reading is over six months old, so the estimate is only a rough guess
    return { value: est, actual: last.miles, actualDate: last.date, perDay, estimated: est !== last.miles, stale: since > 183, since, count: r.length };
  };

  calc.lastDone = function (item) {
    let best = null;
    const consider = (date, miles) => {
      const m = U.num(miles);
      if (!date && m == null) return;
      const c = { date: date || null, miles: m };
      if (!best) best = c;
      else if ((c.date || '') > (best.date || '') || (!c.date && !best.date && (c.miles || 0) > (best.miles || 0))) best = c;
    };
    for (const s of YY.state.services) if ((s.scheduleIds || []).includes(item.id)) consider(s.date, s.miles);
    consider(item.lastDate, item.lastMiles);
    return best;
  };

  /** When is a schedule item due? status: overdue | soon | ok | unknown */
  calc.due = function (item) {
    const odo = calc.odometer();
    const cur = odo.value;
    const today = U.today();
    const last = calc.lastDone(item);
    let dueMiles = null;
    let dueDate = null;
    let assumed = false;

    if (last) {
      if (item.everyMiles && last.miles != null) dueMiles = last.miles + Number(item.everyMiles);
      if (last.date) {
        if (item.everyMonths) dueDate = U.addMonths(last.date, Number(item.everyMonths));
        else if (item.everyDays) dueDate = U.addDays(last.date, Number(item.everyDays));
      }
    } else if (item.firstMiles || item.firstMonths) {
      // No record at all: assume it has never been done and use the factory "first time" point.
      assumed = true;
      if (item.firstMiles) dueMiles = Number(item.firstMiles);
      if (item.firstMonths && YY.state.car.inServiceDate) dueDate = U.addMonths(YY.state.car.inServiceDate, Number(item.firstMonths));
    }

    const milesLeft = dueMiles != null && cur != null ? dueMiles - cur : null;
    const daysLeft = dueDate ? U.daysBetween(today, dueDate) : null;
    if (milesLeft == null && daysLeft == null) return { status: 'unknown', last, dueMiles, dueDate, assumed };

    const soonMiles = item.everyMiles ? Math.max(300, Math.min(1000, item.everyMiles * 0.1)) : 1000;
    const span = item.everyDays ? Number(item.everyDays) : item.everyMonths ? item.everyMonths * 30 : 365;
    const soonDays = Math.max(3, Math.min(30, Math.round(span * 0.15)));
    let status = 'ok';
    if ((milesLeft != null && milesLeft <= 0) || (daysLeft != null && daysLeft < 0)) status = 'overdue';
    else if ((milesLeft != null && milesLeft <= soonMiles) || (daysLeft != null && daysLeft <= soonDays)) status = 'soon';

    // roughly when the mileage target will arrive, at the current driving pace
    const etaDate = milesLeft != null && milesLeft > 0 && odo.perDay > 0 ? U.addDays(today, Math.round(milesLeft / odo.perDay)) : null;

    // how much of the interval is used up (0..1+)
    let pm = null;
    let pd = null;
    if (dueMiles != null && cur != null) {
      if (last && last.miles != null && item.everyMiles) pm = (cur - last.miles) / item.everyMiles;
      else if (assumed) pm = cur / dueMiles;
    }
    if (dueDate && last && last.date) pd = U.daysBetween(last.date, today) / Math.max(1, U.daysBetween(last.date, dueDate));
    const pct = pm == null && pd == null ? null : Math.max(pm ?? 0, pd ?? 0);

    const milesAsDays = milesLeft == null ? Infinity : odo.perDay > 0 ? milesLeft / odo.perDay : milesLeft / 30;
    const urgency = Math.min(daysLeft ?? Infinity, milesAsDays);
    return { status, last, dueMiles, dueDate, milesLeft, daysLeft, etaDate, pct, assumed, urgency };
  };

  const RANK = { overdue: 0, soon: 1, ok: 2, unknown: 3 };
  calc.upcoming = function () {
    return YY.state.schedule
      .filter((i) => i.enabled !== false)
      .map((i) => Object.assign({ item: i }, calc.due(i)))
      .sort((a, b) => RANK[a.status] - RANK[b.status] || (a.urgency ?? 1e9) - (b.urgency ?? 1e9) || a.item.title.localeCompare(b.item.title));
  };

  /** Plain-words description of a due item. */
  calc.dueText = function (d) {
    if (d.status === 'unknown') return d.last ? 'Set an interval to track this' : 'No record yet';
    const parts = [];
    if (d.milesLeft != null) {
      if (d.milesLeft <= 0) parts.push(`${U.fmtMiles(-d.milesLeft)} mi overdue`);
      else parts.push(`in ${U.fmtMiles(d.milesLeft)} mi${d.etaDate && d.daysLeft == null ? ` (around ${U.fmtMonth(d.etaDate)})` : ''}`);
    }
    if (d.daysLeft != null) {
      if (d.daysLeft < 0) parts.push(`${U.relDays(d.daysLeft).replace(' ago', '')} overdue`);
      else if (d.daysLeft === 0) parts.push('due today');
      else parts.push(`${d.milesLeft != null ? 'or ' : ''}by ${U.fmtDate(d.dueDate)}`);
    }
    return parts.join(' ');
  };

  calc.intervalText = function (item) {
    const p = [];
    if (item.everyMiles) p.push(`${U.fmtMiles(item.everyMiles)} mi`);
    if (item.everyMonths) p.push(item.everyMonths % 12 === 0 ? `${item.everyMonths / 12} year${item.everyMonths === 12 ? '' : 's'}` : `${item.everyMonths} months`);
    if (item.everyDays) p.push(item.everyDays % 7 === 0 ? `${item.everyDays / 7} week${item.everyDays === 7 ? '' : 's'}` : `${item.everyDays} days`);
    return p.length ? 'Every ' + p.join(' or ') : 'No interval set';
  };

  /* ---------- paperwork that runs out ---------- */
  /** Insurance and registration, soonest first. status: overdue | soon | ok.
      "soon" starts 30 days ahead for insurance and 60 for registration (when renewal notices usually arrive). */
  calc.papers = function () {
    const s = YY.state;
    const today = U.today();
    const out = [];
    const add = (id, label, date, lead) => {
      if (!date || !U.parse(date)) return;
      const days = U.daysBetween(today, date);
      out.push({ id, label, date, days, lead, status: days < 0 ? 'overdue' : days <= lead ? 'soon' : 'ok' });
    };
    add('insurance', 'Insurance', s.insurance.expires, 30);
    add('registration', 'Registration', s.car.registrationDue, 60);
    return out.sort((a, b) => a.days - b.days);
  };
  /** "Insurance renews Feb 22" / "Registration expired May 31" */
  calc.paperText = (p) => `${p.label} ${p.days < 0 ? 'expired' : 'renews'} ${U.fmtDate(p.date, { month: 'short', day: 'numeric' })}`;

  /* ---------- gas ---------- */
  /** Every fill-up, oldest first, with what can be worked out for it, plus the totals. */
  calc.fuel = function () {
    const rows = YY.state.fuel
      .filter((f) => f.date)
      .map((f) => {
        const gallons = U.num(f.gallons) || null;
        const total = U.num(f.total);
        return { f, gallons, total, miles: U.num(f.miles), price: gallons && total != null ? total / gallons : null, mpg: null, dist: null };
      })
      .sort((a, b) => (a.f.date < b.f.date ? -1 : a.f.date > b.f.date ? 1 : (a.miles || 0) - (b.miles || 0)));

    // Miles per gallon, tank to tank: from one full tank to the next, counting any top-ups in between.
    let from = null;
    let used = 0;
    let complete = true;
    for (const r of rows) {
      if (from != null) {
        if (r.gallons) used += r.gallons;
        else complete = false;
      }
      if (r.f.full !== 'no' && r.miles != null) {
        if (from != null && complete && used > 0 && r.miles > from) {
          r.dist = r.miles - from;
          r.mpg = r.dist / used;
        }
        from = r.miles;
        used = 0;
        complete = true;
      }
    }

    const today = U.today();
    const sum = (list) => list.reduce((a, r) => a + (r.total || 0), 0);
    const inMonth = (key) => rows.filter((r) => r.f.date.startsWith(key));
    const months = [];
    for (let i = 5; i >= 0; i--) {
      const d = U.parse(today);
      d.setDate(1);
      d.setMonth(d.getMonth() - i);
      const key = U.ymd(d).slice(0, 7);
      const list = inMonth(key);
      months.push({ key, label: d.toLocaleDateString('en-US', { month: 'short' }), total: sum(list), count: list.length });
    }
    const year = rows.filter((r) => r.f.date.startsWith(today.slice(0, 4)));
    const tanks = rows.filter((r) => r.mpg);
    const mpgOf = (list) => {
      const gal = list.reduce((a, r) => a + r.dist / r.mpg, 0);
      return gal ? list.reduce((a, r) => a + r.dist, 0) / gal : null;
    };
    const priced = rows.filter((r) => r.price);
    const gallons = priced.reduce((a, r) => a + r.gallons, 0);
    const avgPrice = gallons ? sum(priced) / gallons : null;
    const mpg = mpgOf(tanks);
    return {
      rows,
      months,
      thisMonth: months[5],
      lastMonth: months[4],
      year: { key: today.slice(0, 4), total: sum(year), count: year.length },
      all: { total: sum(rows), count: rows.length },
      tanks: tanks.length,
      mpg,
      mpgRecent: tanks.length > 3 ? mpgOf(tanks.slice(-3)) : null,
      lastPrice: priced.length ? priced[priced.length - 1].price : null,
      avgPrice,
      perMile: mpg && avgPrice ? avgPrice / mpg : null,
    };
  };
  U.fmtPrice = (n) => (U.num(n) == null ? '' : '$' + Number(n).toFixed(2)); // a price per gallon

  /* ---------- a problem's warning light ---------- */
  /** Each time the light came on, oldest first, with the day it went off again when that was logged. */
  calc.lightLog = function (p) {
    const ev = p.events
      .filter((e) => (e.type === 'light_on' || e.type === 'light_off') && e.date)
      .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.type === b.type ? 0 : a.type === 'light_on' ? -1 : 1));
    const spells = [];
    for (const e of ev) {
      const open = spells.length && spells[spells.length - 1].on && !spells[spells.length - 1].off ? spells[spells.length - 1] : null;
      if (e.type === 'light_on') spells.push({ on: e, off: null });
      else if (open) open.off = e;
      else spells.push({ on: null, off: e }); // "went off" with no "came on" before it
    }
    const ons = spells.filter((x) => x.on);
    const last = ons[ons.length - 1] || null;
    const gap = ons.length > 1 ? Math.round(U.daysBetween(ons[0].on.date, last.on.date) / (ons.length - 1)) : null;
    return { spells, count: ons.length, last, gap, open: !!(last && !last.off && spells[spells.length - 1] === last) };
  };

  /* ---------- vocab ---------- */
  YY.SERVICE_TYPES = [
    { value: 'maintenance', label: 'Maintenance' },
    { value: 'repair', label: 'Repair' },
    { value: 'wash', label: 'Car wash' },
    { value: 'tires', label: 'Tires' },
    { value: 'inspection', label: 'Inspection' },
    { value: 'recall', label: 'Recall or warranty' },
    { value: 'upgrade', label: 'Upgrade' },
    { value: 'other', label: 'Other' },
  ];
  calc.serviceType = (v) => YY.SERVICE_TYPES.find((t) => t.value === v) || YY.SERVICE_TYPES[YY.SERVICE_TYPES.length - 1];

  YY.EVENT_TYPES = [
    { value: 'light_on', label: 'Warning light came on', short: 'Light on', icon: 'alert', tone: 'bad' },
    { value: 'light_off', label: 'Light went off', short: 'Light off', icon: 'check', tone: 'ok' },
    { value: 'symptom', label: 'Symptom noticed', short: 'Symptom', icon: 'eye', tone: 'warn' },
    { value: 'measure', label: 'Measure taken', short: 'Measure', icon: 'wrench', tone: 'info' },
    { value: 'scan', label: 'Code scan or reading', icon: 'gauge', tone: 'info' },
    { value: 'shop', label: 'Shop visit or quote', icon: 'user', tone: 'info' },
    { value: 'note', label: 'Note', icon: 'note', tone: 'muted' },
  ];
  calc.eventType = (v) => YY.EVENT_TYPES.find((t) => t.value === v) || YY.EVENT_TYPES[YY.EVENT_TYPES.length - 1];

  YY.PROBLEM_STATUS = [
    { value: 'monitoring', label: 'Monitoring', tone: 'warn' },
    { value: 'ongoing', label: 'Needs repair', tone: 'bad' },
    { value: 'scheduled', label: 'Repair scheduled', tone: 'info' },
    { value: 'resolved', label: 'Resolved', tone: 'ok' },
  ];
  calc.problemStatus = (v) => YY.PROBLEM_STATUS.find((t) => t.value === v) || YY.PROBLEM_STATUS[0];

  YY.RECALL_STATUS = [
    { value: 'unknown', label: 'Not checked yet', tone: 'warn' },
    { value: 'open', label: 'Open: needs doing', tone: 'bad' },
    { value: 'clear', label: 'Nothing open on this VIN', tone: 'ok' },
    { value: 'done', label: 'Done', tone: 'ok' },
    { value: 'na', label: 'Does not apply', tone: 'muted' },
  ];
  calc.recallStatus = (v) => YY.RECALL_STATUS.find((t) => t.value === v) || YY.RECALL_STATUS[0];

  YY.INCIDENT_TYPES = ['Collision', 'Parking lot or fender bender', 'Glass or windshield', 'Theft or break-in', 'Vandalism', 'Weather or hail', 'Animal', 'Tow or roadside help', 'Ticket or citation', 'Other'];
  YY.RESOURCE_GROUPS = ['Official manuals', 'Maintenance', 'Torque converter (P0741)', 'Recalls and safety', 'How-to guides', 'Help on the road', 'My files'];

  /** One merged, newest-first feed of everything that happened. */
  calc.activity = function (limit) {
    const s = YY.state;
    const out = [];
    for (const v of s.services)
      out.push({ date: v.date, miles: v.miles, icon: v.category === 'wash' ? 'drop' : 'wrench', title: v.title, sub: v.by === 'self' ? 'Done by me' : v.shop || 'Shop', route: '#/maintenance/history', tone: 'info' });
    for (const p of s.problems)
      for (const e of p.events) {
        const t = calc.eventType(e.type);
        out.push({ date: e.date, miles: e.miles, icon: t.icon, title: `${p.code ? p.code + ': ' : ''}${t.label}`, sub: e.note || p.title, route: '#/problems', tone: t.tone });
      }
    for (const i of s.incidents) out.push({ date: i.date, miles: i.miles, icon: 'shield', title: i.title || i.type, sub: i.type, route: '#/insurance', tone: 'bad' });
    for (const o of s.odometer) out.push({ date: o.date, miles: o.miles, icon: 'gauge', title: 'Odometer check', sub: o.note || '', route: '#/mileage', tone: 'muted' });
    for (const f of s.fuel)
      out.push({ date: f.date, miles: f.miles, icon: 'fuel', title: `Fill-up${U.fmtMoney(f.total) ? ': ' + U.fmtMoney(f.total) : ''}`, sub: [U.num(f.gallons) ? `${U.num(f.gallons)} gal` : '', f.station].filter(Boolean).join(' · '), route: '#/gas', tone: 'muted' });
    out.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : (b.miles || 0) - (a.miles || 0)));
    return limit ? out.slice(0, limit) : out;
  };

  calc.costs = function () {
    const year = String(new Date().getFullYear());
    let ytd = 0;
    let all = 0;
    const byType = {};
    for (const v of YY.state.services) {
      const c = U.num(v.cost);
      if (c == null) continue;
      all += c;
      if ((v.date || '').startsWith(year)) ytd += c;
      byType[v.category] = (byType[v.category] || 0) + c;
    }
    return { year, ytd, all, byType };
  };

  /* ---------- export ---------- */
  const csv = (rows) =>
    '﻿' +
    rows
      .map((r) =>
        r
          .map((v) => {
            v = v == null ? '' : String(v);
            return /[",\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
          })
          .join(',')
      )
      .join('\r\n');

  const ex = (YY.exporters = {});
  ex.services = () => {
    const names = Object.fromEntries(YY.state.schedule.map((i) => [i.id, i.title]));
    return csv([
      ['Date', 'Odometer (mi)', 'Service', 'Type', 'Done by', 'Where', 'Cost (USD)', 'Counts toward', 'Notes'],
      ...[...YY.state.services]
        .sort((a, b) => (a.date < b.date ? -1 : 1))
        .map((v) => [v.date, v.miles, v.title, calc.serviceType(v.category).label, v.by === 'self' ? 'Me (DIY)' : 'Shop', v.by === 'self' ? '' : v.shop, v.cost, (v.scheduleIds || []).map((id) => names[id]).filter(Boolean).join('; '), v.notes]),
    ]);
  };
  ex.upcoming = () =>
    csv([
      ['Item', 'Interval', 'Last done (date)', 'Last done (mi)', 'Due (mi)', 'Due (date)', 'Status', 'Notes'],
      ...calc.upcoming().map((d) => [d.item.title, calc.intervalText(d.item), d.last ? d.last.date : '', d.last ? d.last.miles : '', d.dueMiles, d.dueDate, d.status === 'unknown' ? 'No record' : d.status === 'soon' ? 'Due soon' : d.status === 'ok' ? 'OK' : 'Overdue', d.item.notes]),
    ]);
  ex.problems = () => {
    const rows = [['Problem', 'Code', 'Status', 'Date', 'Odometer (mi)', 'Entry', 'Details']];
    for (const p of YY.state.problems) {
      rows.push([p.title, p.code, calc.problemStatus(p.status).label, p.firstNoticed, p.firstMiles, 'First noticed', p.description]);
      if (p.plan) rows.push([p.title, p.code, calc.problemStatus(p.status).label, '', '', 'My plan', p.plan]);
      for (const e of [...p.events].sort((a, b) => (a.date < b.date ? -1 : 1))) rows.push([p.title, p.code, calc.problemStatus(p.status).label, e.date, e.miles, calc.eventType(e.type).label, e.note]);
    }
    return csv(rows);
  };
  ex.mileage = () => csv([['Date', 'Odometer (mi)', 'Source'], ...calc.readings().map((r) => [r.date, r.miles, r.source])]);
  ex.fuel = () =>
    csv([
      ['Date', 'Odometer (mi)', 'Gallons', 'Price per gallon (USD)', 'Total (USD)', 'Filled the tank', 'Miles on that tank', 'MPG', 'Station', 'Note'],
      ...calc.fuel().rows.map((r) => [r.f.date, r.f.miles, r.f.gallons, r.price ? r.price.toFixed(3) : '', r.f.total, r.f.full === 'no' ? 'No' : 'Yes', r.dist ?? '', r.mpg ? r.mpg.toFixed(1) : '', r.f.station, r.f.note]),
    ]);
  ex.incidents = () =>
    csv([
      ['Date', 'Type', 'What happened', 'Where', 'Odometer (mi)', 'Other party', 'Police report #', 'Claim #', 'At fault', 'Out of pocket (USD)', 'Status', 'Details'],
      ...YY.state.incidents.map((i) => [i.date, i.type, i.title, i.location, i.miles, i.otherParty, i.policeReport, i.claimNumber, i.atFault, i.cost, i.status, i.description]),
    ]);
  ex.recalls = () =>
    csv([
      ['NHTSA campaign', 'Honda code', 'Announced', 'Component', 'Status on Appa', 'Summary', 'Remedy', 'My note'],
      ...YY.state.recalls.map((r) => [r.campaign, r.hondaCode, r.date, r.component, calc.recallStatus(r.status).label, r.summary, r.remedy, r.note]),
    ]);

  /** Everything, in one file that can be imported again. Attachments are embedded when asked. */
  ex.backup = async (withFiles) => {
    const out = { app: 'yip-yip', exportedAt: new Date().toISOString(), data: YY.state, files: {} };
    if (withFiles) {
      const ids = [...YY.state.resources.map((r) => r.fileId), YY.state.insurance.cardFront, YY.state.insurance.cardBack].filter(Boolean);
      for (const id of ids) {
        const blob = await files.blob(id);
        if (!blob) continue;
        out.files[id] = await new Promise((res) => {
          const fr = new FileReader();
          fr.onload = () => res(fr.result);
          fr.readAsDataURL(blob);
        });
      }
    }
    return JSON.stringify(out, null, 1);
  };

  ex.restore = async (text) => {
    const j = JSON.parse(text);
    const data = j && j.app === 'yip-yip' ? j.data : j;
    if (!data || !data.car || !Array.isArray(data.services)) throw new Error('This file is not a Yip Yip backup.');
    const rev = YY.state.rev || 0;
    YY.state = normalize(data);
    YY.state.rev = rev;
    for (const [id, dataUrl] of Object.entries((j && j.files) || {})) {
      const blob = await (await fetch(dataUrl)).blob();
      await files.put(id, blob);
    }
    store.save();
  };

  store.reset = function () {
    const rev = YY.state.rev || 0;
    YY.state = fresh();
    YY.state.rev = rev;
    store.save();
  };
})();
