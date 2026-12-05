/* Yip Yip: online updates.

   Asks NHTSA (the US road-safety agency) what it has on file for this model year:
   recalls, defect investigations, Honda's service bulletins, and owner complaints.
   Only the make, model and year are sent. The VIN and everything you have logged stay here.

   What it cannot do: say whether a recall is still open on this exact car. NHTSA's VIN lookup
   sits behind an "are you a robot" check, so that part stays a one-minute manual lookup.      */
(function () {
  'use strict';
  const YY = window.YY;
  const U = YY.util;
  const API = 'https://api.nhtsa.gov';
  const AUTO_EVERY_DAYS = 7;
  const NEW_FOR_DAYS = 30;
  const up = (YY.updates = { busy: false });

  /* ---------- small text helpers ---------- */
  const day = (iso) => (iso ? String(iso).slice(0, 10) : '');
  const enc = encodeURIComponent;
  /** "ENGINE AND ENGINE COOLING" -> "Engine and engine cooling" */
  const nice = (s) => {
    const t = String(s || '').toLowerCase().replace(/\s*:\s*/g, ': ').trim();
    return t.charAt(0).toUpperCase() + t.slice(1);
  };
  /** NHTSA sends some text as HTML. Keep the words and paragraph breaks only. */
  const plain = (html) => {
    const doc = new DOMParser().parseFromString(String(html || '').replace(/<\/p>|<br\s*\/?>/gi, '\n\n'), 'text/html');
    return (doc.body.textContent || '')
      .normalize('NFKC')
      .split('\n')
      .map((line) => line.replace(/\s+/g, ' ').trim())
      .filter(Boolean)
      .join('\n\n');
  };

  /** "26V365000" and "26V-365" are the same campaign. */
  up.campaignKey = (c) =>
    String(c || '')
      .toUpperCase()
      .replace(/[^0-9A-Z]/g, '')
      .slice(0, 6);
  const campaignLabel = (c) => {
    const k = up.campaignKey(c);
    return k.length === 6 ? `${k.slice(0, 3)}-${k.slice(3)}` : String(c || '');
  };

  const KINDS = [
    [/^service\s*bulletin/i, 'Service bulletin'],
    [/^dealer\s*message/i, 'Dealer message'],
    [/^service\s*news/i, 'ServiceNews article'],
    [/^warranty extension/i, 'Warranty extension'],
    [/^tech\s*line/i, 'Tech Line article'],
    [/^product update/i, 'Product update'],
    [/^owner notification/i, 'Owner letter'],
    [/^engineering request/i, 'Engineering request'],
  ];
  const INVESTIGATION_TYPES = { PE: 'Preliminary evaluation', EA: 'Engineering analysis', RQ: 'Recall query', DP: 'Defect petition', AQ: 'Audit query', TQ: 'Timeliness query' };
  up.investigationType = (t) => INVESTIGATION_TYPES[t] || 'Investigation';

  /* ---------- talking to NHTSA ---------- */
  async function getJson(url) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 25000);
    try {
      const r = await fetch(url, { signal: ctl.signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return await r.json();
    } finally {
      clearTimeout(timer);
    }
  }

  const sameCar = (v, car) =>
    String(v.modelYear) === String(car.year) && String(v.make || '').toLowerCase() === String(car.make).toLowerCase() && String(v.vehicleModel || '').toLowerCase() === String(car.model).toLowerCase();

  /** The full picture, from the feed behind NHTSA's own vehicle page. */
  function fromDetails(v) {
    const si = v.safetyIssues;
    return {
      full: true,
      vehicle: [v.modelYear, nice(v.make), nice(v.vehicleModel), v.trim, v.series].filter(Boolean).join(' '),
      recalls: si.recalls.map((r) => ({
        key: up.campaignKey(r.nhtsaCampaignNumber),
        hondaCode: String(r.mfrCampaignNumber || '').replace(/\s*,\s*/g, ' / '),
        date: day(r.reportReceivedDate),
        component: (r.components || []).map((c) => nice(c.name)).join(', '),
        title: r.subject || '',
        summary: [r.summary, r.consequence].filter(Boolean).join(' '),
        remedy: r.correctiveAction || '',
        urgent: r.parkIt ? 'park' : r.parkOutSide ? 'outside' : '',
      })),
      investigations: (si.investigations || []).map((i) => ({
        id: String(i.nhtsaActionNumber),
        type: i.type || '',
        subject: i.subject || '',
        opened: day(i.dateOpened),
        closed: day(i.dateClosed),
        component: [...new Set((i.components || []).map((c) => nice(c.name)))].join(', '),
        text: plain(i.summary),
      })),
      bulletins: (si.manufacturerCommunications || []).map((m) => {
        let text = String(m.summary || '').trim().replace(/^"+|"+$/g, '');
        const kind = KINDS.find(([re]) => re.test(text));
        if (kind) text = text.replace(/^[^-–:]{0,45}?\s*[-–:]\s+/, '');
        return {
          id: String(m.nhtsaIdNumber),
          number: m.manufacturerCommunicationNumber || '',
          date: day(m.communicationDate),
          kind: kind ? kind[1] : 'Notice',
          component: [...new Set((m.components || []).map((c) => nice(c.name)))].join(', '),
          text,
        };
      }),
      complaints: (si.complaints || []).map((c) => ({ date: day(c.dateFiled), text: c.description || '' })),
    };
  }

  /** Recalls only, from NHTSA's documented API. Used if the fuller feed is unavailable. Dates arrive as dd/mm/yyyy. */
  function fromRecallList(rows) {
    return {
      full: false,
      recalls: rows.map((r) => {
        const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(r.ReportReceivedDate || '');
        return {
          key: up.campaignKey(r.NHTSACampaignNumber),
          hondaCode: '',
          date: m ? `${m[3]}-${m[2]}-${m[1]}` : '',
          component: nice(r.Component),
          title: '',
          summary: [r.Summary, r.Consequence].filter(Boolean).join(' '),
          remedy: r.Remedy || '',
          urgent: r.parkIt ? 'park' : r.parkOutSide ? 'outside' : '',
        };
      }),
    };
  }

  async function ask(car) {
    if (car.nhtsaVehicleId) {
      try {
        const j = await getJson(`${API}/vehicles/${enc(car.nhtsaVehicleId)}/details?data=recalls,investigations,manufacturercommunications,complaints&productDetail=minimal&name=`);
        const v = j && j.results && j.results[0];
        if (v && v.safetyIssues && Array.isArray(v.safetyIssues.recalls) && sameCar(v, car)) return fromDetails(v);
      } catch (e) {
        /* fall through to the documented recall list */
      }
    }
    const j = await getJson(`${API}/recalls/recallsByVehicle?make=${enc(car.make)}&model=${enc(car.model)}&modelYear=${enc(car.year)}`);
    if (!j || !Array.isArray(j.results)) throw new Error('Unexpected answer from NHTSA');
    return fromRecallList(j.results);
  }

  /* ---------- matching bulletins and complaints to the problems being watched ---------- */
  up.terms = (p) =>
    [p.code, ...String(p.keywords || '').split(',')]
      .map((t) => String(t || '').trim().toLowerCase())
      .filter((t, i, all) => t.length >= 3 && all.indexOf(t) === i);
  const mentions = (text, terms) => {
    const t = String(text || '').toLowerCase();
    return terms.some((k) => t.includes(k));
  };
  /** What NHTSA has that mentions this problem's trouble code or search words. */
  up.related = function (p) {
    const f = YY.state.feed;
    const terms = up.terms(p);
    if (!f || !f.full || !terms.length) return null;
    const bulletins = (f.bulletins || []).filter((b) => mentions(`${b.number} ${b.text}`, terms));
    const hit = f.complaints && f.complaints.match ? f.complaints.match[p.id] : null;
    // the complaint count was worked out at the last check; ignore it if the search words changed since
    const complaints = hit && hit.terms === terms.join('|') ? hit.n : null;
    return bulletins.length || complaints ? { terms, bulletins, complaints } : null;
  };

  /* ---------- folding the answer into the logbook ---------- */
  function merge(got) {
    const s = YY.state;
    const today = U.today();
    const prev = s.feed || {};
    const fresh = { recalls: [], bulletins: 0, investigations: 0 };

    // Recalls: add campaigns that are not in the list yet. Your statuses and notes are never touched.
    const mine = new Map(s.recalls.map((r) => [up.campaignKey(r.campaign), r]));
    for (const r of got.recalls) {
      if (!r.key) continue;
      const have = mine.get(r.key);
      if (have) {
        if ((have.urgent || '') !== r.urgent) have.urgent = r.urgent;
        continue;
      }
      const item = {
        id: 'rc-' + r.key.toLowerCase(),
        campaign: campaignLabel(r.key),
        hondaCode: r.hondaCode,
        date: r.date,
        component: r.component,
        title: r.title || r.component,
        summary: r.summary,
        remedy: r.remedy,
        urgent: r.urgent,
        status: 'unknown',
        note: '',
        seen: today,
        source: 'nhtsa',
      };
      s.recalls.push(item);
      mine.set(r.key, item);
      fresh.recalls.push(item.campaign);
    }

    const feed = { checkedAt: new Date().toISOString(), full: got.full, recallCount: got.recalls.length };
    if (got.full) {
      // The first full check sets the baseline; after that, anything not seen before is marked new.
      const stamp = (list, old) => {
        const known = Array.isArray(old) ? new Map(old.map((x) => [x.id, x])) : null;
        let added = 0;
        for (const x of list) {
          const was = known && known.get(x.id);
          x.seen = was ? was.seen || '' : known ? today : '';
          if (known && !was) added++;
        }
        return added;
      };
      fresh.bulletins = stamp(got.bulletins, prev.bulletins);
      fresh.investigations = stamp(got.investigations, prev.investigations);
      const byNewest = (a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0);
      feed.vehicle = got.vehicle;
      feed.bulletins = got.bulletins.sort(byNewest);
      feed.investigations = got.investigations.sort((a, b) => (!a.closed !== !b.closed ? (a.closed ? 1 : -1) : a.opened < b.opened ? 1 : -1));
      feed.complaints = { total: got.complaints.length, newest: got.complaints.map((c) => c.date).sort().pop() || '', match: {} };
      for (const p of s.problems) {
        const terms = up.terms(p);
        if (terms.length) feed.complaints.match[p.id] = { terms: terms.join('|'), n: got.complaints.filter((c) => mentions(c.text, terms)).length };
      }
    } else {
      // keep what the last full check found
      for (const k of ['vehicle', 'bulletins', 'investigations', 'complaints']) if (prev[k]) feed[k] = prev[k];
      feed.full = !!prev.full;
      feed.partial = true;
    }

    // "New since you last looked" stays until it is dismissed on the Home screen.
    const old = prev.news || { recalls: [], bulletins: 0, investigations: 0 };
    const news = { recalls: [...old.recalls, ...fresh.recalls], bulletins: old.bulletins + fresh.bulletins, investigations: old.investigations + fresh.investigations };
    if (news.recalls.length || news.bulletins || news.investigations) feed.news = news;

    s.feed = feed;
    return { fresh, feed };
  }

  /** Ask NHTSA and fold the answer in. Resolves to { fresh, feed }, or null if NHTSA could not be reached. */
  up.check = async function () {
    if (up.busy) return null;
    up.busy = true;
    try {
      const got = await ask(YY.state.car);
      const res = merge(got);
      YY.store.save();
      return res;
    } catch (e) {
      console.warn('Update check failed', e);
      return null;
    } finally {
      up.busy = false;
    }
  };

  /* ---------- wording ---------- */
  const count = (n, one, many) => `${n} ${n === 1 ? one : many || one + 's'}`;
  up.newsText = function (n) {
    const bits = [];
    if (n.recalls.length) bits.push(`${count(n.recalls.length, 'recall')} (${n.recalls.join(', ')})`);
    if (n.investigations) bits.push(count(n.investigations, 'investigation'));
    if (n.bulletins) bits.push(count(n.bulletins, 'Honda bulletin'));
    return bits.join(', ');
  };
  up.hasNews = (n) => !!(n && (n.recalls.length || n.bulletins || n.investigations));
  up.resultText = function (res) {
    const car = YY.state.car;
    if (up.hasNews(res.fresh)) return `New for the ${car.year} ${car.model}: ${up.newsText(res.fresh)}`;
    return `Checked with NHTSA: nothing new for the ${car.year} ${car.model}.`;
  };

  up.ageDays = function () {
    const f = YY.state.feed;
    const t = f && f.checkedAt ? Date.parse(f.checkedAt) : NaN;
    return isNaN(t) ? null : U.daysBetween(U.ymd(new Date(t)), U.today());
  };
  /** "today at 9:02 AM", "3 days ago", or '' if never checked. */
  up.whenText = function () {
    const age = up.ageDays();
    if (age == null) return '';
    if (age <= 0) return `today at ${new Date(YY.state.feed.checkedAt).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
    return age === 1 ? 'yesterday' : U.relDays(-age);
  };
  up.isNew = (seen) => !!seen && U.daysBetween(seen, U.today()) <= NEW_FOR_DAYS;

  /* ---------- on startup: a quiet check about once a week ---------- */
  up.auto = async function () {
    if (YY.state.settings.autoCheck === false || navigator.onLine === false) return;
    const age = up.ageDays();
    if (age != null && age < AUTO_EVERY_DAYS) return;
    const res = await up.check();
    if (!res) return; // no connection, or NHTSA is down: try again next time, silently
    const typing = document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
    if (!typing) YY.render();
    if (up.hasNews(res.fresh)) YY.ui.toast(up.resultText(res));
  };

  /* ---------- opening a bulletin's PDF ---------- */
  const docCache = new Map();
  function firstDoc(o) {
    if (!o || typeof o !== 'object') return '';
    if (Array.isArray(o.associatedDocuments)) {
      const d = o.associatedDocuments.find((x) => x && typeof x.url === 'string');
      if (d) return d.url;
    }
    for (const v of Object.values(o)) {
      const hit = typeof v === 'object' ? firstDoc(v) : '';
      if (hit) return hit;
    }
    return '';
  }
  up.openDoc = async function (id) {
    const tab = window.open('', '_blank'); // opened now, while the tap still counts, and pointed at the PDF once we know its address
    try {
      let url = docCache.get(id);
      if (!url) {
        url = firstDoc(await getJson(`${API}/safetyIssues/byNhtsaId?nhtsaId=${enc(id)}&filter=issueType&filterValue=manufacturerCommunications`));
        if (!/^https:\/\/([a-z0-9-]+\.)*nhtsa\.gov\//i.test(url)) throw new Error('No document on file');
        docCache.set(id, url);
      }
      if (!tab) return YY.ui.toast('The browser blocked the new tab. Allow pop-ups for Yip Yip and try again.', 'bad');
      tab.opener = null;
      tab.location.replace(url);
    } catch (e) {
      if (tab) tab.close();
      YY.ui.toast('Could not open that document. NHTSA may not have a file for it.', 'bad');
    }
  };
})();
