/* Yip Yip: a permanent copy online, and the phone and the Mac kept in step.

   The copy lives in a private GitHub repository that belongs to you ("yip-yip-data"). Each device
   talks to GitHub directly, using an access key you paste in once. The key stays on that device:
   it is never part of the logbook, a backup file, or the published app.

   How one sync goes:
   1. Fetch the online logbook. If no other device changed it since this one last looked, upload
      ours (only if something changed here).
   2. If another device did change it, combine the two item by item, keep the result here, and
      upload it. An edit beats a delete; if both devices changed the very same field, the device
      syncing now wins.
   3. Attachments never change once added, so they are simply copied to whichever side lacks them.

   Every upload is a commit, so the repository also keeps every earlier version of the logbook.

   Optional lock: with a passphrase, everything is encrypted on the device (AES-GCM, key from
   PBKDF2) before it is uploaded, so GitHub only ever holds scrambled data.
*/
(function () {
  'use strict';
  const YY = (window.YY = window.YY || {});
  const U = YY.util;
  const S = (YY.sync = { cfg: null, busy: false, api: 'https://api.github.com' });
  // For testing on this computer only: a page opened from localhost may be pointed at a stand-in for GitHub.
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
    try {
      S.api = localStorage.getItem('yipyip.sync.api') || S.api;
    } catch (e) {
      /* no storage: use the real one */
    }
  }

  const CFG_KEY = 'yipyip.sync';
  const SAFETY_KEY = 'yipyip.before-sync';
  const REPO_NAME = 'yip-yip-data';
  const DOC_PATH = 'logbook.json';
  const LOCAL_ONLY = ['feed', 'rev', 'savedAt']; // refetched or bookkeeping: not worth syncing
  const LOCAL_SETTINGS = ['lastBackup', 'hideRestoreHint'];
  const MAX_FILE = 30 * 1024 * 1024;
  const WHO = { name: 'Yip Yip', email: 'yip-yip@users.noreply.github.com' };
  S.REPO_NAME = REPO_NAME;
  S.KEY_URL =
    'https://github.com/settings/personal-access-tokens/new?name=Yip+Yip+sync&description=Lets+the+Yip+Yip+app+keep+its+logbook+in+' + REPO_NAME + '&expires_in=none&contents=write';

  /* ---------- small helpers ---------- */
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
  const sortKeys = (v) => {
    if (Array.isArray(v)) return v.map(sortKeys);
    if (!isObj(v)) return v;
    const o = {};
    for (const k of Object.keys(v).sort()) o[k] = sortKeys(v[k]);
    return o;
  };
  /** The same data always gives the same text, whatever order the keys were added in. */
  const canon = (v) => JSON.stringify(sortKeys(v));
  const same = (a, b) => a === b || canon(a) === canon(b);
  const blank = (x) => x === '' || x == null;

  const enc = new TextEncoder();
  const dec = new TextDecoder();
  function b64(bytes) {
    let s = '';
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(s);
  }
  function unb64(str) {
    const bin = atob(String(str).replace(/\s+/g, ''));
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function fail(kind, message) {
    const e = new Error(message);
    e.kind = kind;
    return e;
  }

  /* ---------- this device's settings (kept apart from the logbook) ---------- */
  function loadCfg() {
    try {
      const c = JSON.parse(localStorage.getItem(CFG_KEY) || 'null');
      return c && c.token && c.repo ? c : null;
    } catch (e) {
      return null;
    }
  }
  function saveCfg() {
    try {
      if (S.cfg) localStorage.setItem(CFG_KEY, JSON.stringify(S.cfg));
      else localStorage.removeItem(CFG_KEY);
    } catch (e) {
      /* storage full: the next sync simply starts from a combine */
    }
  }
  const device = () => (YY.store.mode === 'server' ? 'the Mac' : 'the phone');
  S.cfg = loadCfg();

  /* ---------- the part of the logbook that is synced ---------- */
  function doc(state) {
    const d = clone(state);
    for (const k of LOCAL_ONLY) delete d[k];
    if (d.settings) for (const k of LOCAL_SETTINGS) delete d.settings[k];
    return d;
  }
  /** Take a combined logbook as this device's own, keeping what is only ever local. */
  function adopt(merged) {
    const keep = YY.state;
    const next = clone(merged);
    for (const k of LOCAL_ONLY) if (keep[k] !== undefined) next[k] = keep[k];
    next.settings = Object.assign({}, next.settings);
    for (const k of LOCAL_SETTINGS) if (keep.settings && keep.settings[k] !== undefined) next.settings[k] = keep.settings[k];
    YY.state = YY.store.normalize(next);
    applying = true;
    YY.store.save();
    applying = false;
    arrived = true;
  }

  /* ---------- combining two copies ----------
     base = what both sides last agreed on, mine = this device, theirs = the online copy. */
  const idList = (a) => Array.isArray(a) && a.every((x) => isObj(x) && x.id != null);
  const flatList = (a) => Array.isArray(a) && a.every((x) => !x || typeof x !== 'object');
  function merge3(base, mine, theirs) {
    if (same(mine, theirs)) return clone(mine);
    if (same(mine, base)) return clone(theirs);
    if (same(theirs, base)) return clone(mine);

    // both sides changed it
    if (isObj(mine) && isObj(theirs)) {
      const b = isObj(base) ? base : {};
      const out = {};
      for (const k of new Set([...Object.keys(mine), ...Object.keys(theirs)])) {
        const inM = k in mine;
        const inT = k in theirs;
        if (inM && inT) out[k] = merge3(b[k], mine[k], theirs[k]);
        else if (inM) {
          if (!(k in b) || !same(mine[k], b[k])) out[k] = clone(mine[k]);
        } else if (!(k in b) || !same(theirs[k], b[k])) out[k] = clone(theirs[k]);
      }
      return out;
    }
    if (Array.isArray(mine) && Array.isArray(theirs)) {
      const b = Array.isArray(base) ? base : [];
      if (idList(mine) && idList(theirs) && idList(b)) {
        const index = (list) => new Map(list.map((x) => [x.id, x]));
        const B = index(b);
        const M = index(mine);
        const T = index(theirs);
        const out = [];
        for (const m of mine) {
          const t = T.get(m.id);
          const was = B.get(m.id);
          if (t) out.push(merge3(was, m, t));
          else if (!was || !same(m, was)) out.push(clone(m)); // new here, or edited here while deleted there
        }
        for (const t of theirs) {
          if (M.has(t.id)) continue;
          const was = B.get(t.id);
          if (!was || !same(t, was)) out.push(clone(t)); // new there, or edited there while deleted here
        }
        return out;
      }
      if (flatList(mine) && flatList(theirs) && flatList(b)) {
        const out = mine.filter((x) => theirs.includes(x) || !b.includes(x));
        for (const x of theirs) if (!out.includes(x) && !b.includes(x)) out.push(x);
        return out;
      }
    }
    // a plain value changed on both sides: a filled-in one beats an empty one, otherwise this device wins
    return clone(blank(mine) && !blank(theirs) ? theirs : mine);
  }
  S.merge3 = merge3;

  /* ---------- the optional lock ---------- */
  let cryptoKey = null;
  const canLock = () => !!(window.crypto && crypto.subtle);
  async function deriveKey(pass, salt) {
    const material = await crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: unb64(salt), iterations: 250000, hash: 'SHA-256' }, material, { name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
    return b64(new Uint8Array(await crypto.subtle.exportKey('raw', key)));
  }
  async function theKey() {
    if (!cryptoKey) cryptoKey = await crypto.subtle.importKey('raw', unb64(S.cfg.key), 'AES-GCM', false, ['encrypt', 'decrypt']);
    return cryptoKey;
  }
  async function seal(bytes) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const data = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await theKey(), bytes));
    const out = new Uint8Array(12 + data.length);
    out.set(iv);
    out.set(data, 12);
    return out;
  }
  async function unseal(bytes) {
    try {
      return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.subarray(0, 12) }, await theKey(), bytes.subarray(12)));
    } catch (e) {
      throw fail('pass', 'The passphrase on this device does not open your online copy.');
    }
  }

  async function packDoc(d) {
    if (!S.cfg.key) return JSON.stringify(d, null, 1) + '\n';
    return JSON.stringify({ yipyip: 'locked', v: 1, salt: S.cfg.salt, data: b64(await seal(enc.encode(JSON.stringify(d)))) }) + '\n';
  }
  async function unpackDoc(text) {
    let j;
    try {
      j = JSON.parse(text);
    } catch (e) {
      throw fail('data', 'The online copy could not be read.');
    }
    if (j && j.yipyip === 'locked') {
      if (!S.cfg.key || S.cfg.salt !== j.salt) throw fail('pass', 'Your online copy is locked with a passphrase this device does not have. Disconnect and connect again with it.');
      j = JSON.parse(dec.decode(await unseal(unb64(j.data))));
    } else if (S.cfg.key) {
      throw fail('pass', 'Your online copy is not locked, but this device expects a passphrase. Disconnect and connect again.');
    }
    if (!j || !j.car || !Array.isArray(j.services)) throw fail('data', 'The online copy is not a Yip Yip logbook.');
    return j;
  }

  /* Attachments go up in a small wrapper so the kind of file (photo, PDF) survives the trip:
     "YYF1", one byte (1 = locked), one byte for the length of the type, the type, then the file. */
  async function packFile(blob) {
    const type = enc.encode((blob.type || '').slice(0, 120));
    let body = new Uint8Array(await blob.arrayBuffer());
    if (S.cfg.key) body = await seal(body);
    const out = new Uint8Array(6 + type.length + body.length);
    out.set(enc.encode('YYF1'));
    out[4] = S.cfg.key ? 1 : 0;
    out[5] = type.length;
    out.set(type, 6);
    out.set(body, 6 + type.length);
    return out;
  }
  async function unpackFile(bytes) {
    if (dec.decode(bytes.subarray(0, 4)) !== 'YYF1') throw fail('data', 'An attachment in the online copy could not be read.');
    const type = dec.decode(bytes.subarray(6, 6 + bytes[5]));
    let body = bytes.subarray(6 + bytes[5]);
    if (bytes[4] === 1) {
      if (!S.cfg.key) throw fail('pass', 'An attachment is locked with a passphrase this device does not have.');
      body = await unseal(body);
    }
    return new Blob([body], { type });
  }

  /* ---------- talking to GitHub ---------- */
  async function gh(method, path, body) {
    let r;
    try {
      r = await fetch(S.api + path, {
        method,
        cache: 'no-store', // GitHub lets browsers reuse answers for a minute, which would hide the other device's changes
        headers: Object.assign({ Authorization: 'Bearer ' + S.cfg.token, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' }, body ? { 'Content-Type': 'application/json' } : {}),
        body: body ? JSON.stringify(body) : undefined,
      });
    } catch (e) {
      throw fail('offline', 'No connection to GitHub.');
    }
    if (r.status === 401) throw Object.assign(fail('key', 'GitHub no longer accepts this device’s access key (it may have expired or been removed). Make a new one and connect again.'), { status: 401 });
    if (r.status === 403 || r.status === 429) {
      if (r.headers.get('x-ratelimit-remaining') === '0' || r.headers.get('retry-after')) throw fail('wait', 'GitHub asked for a short pause. Syncing will pick up again by itself.');
      throw fail('key', 'This access key is not allowed to change ' + REPO_NAME + '. It needs “Contents: Read and write” for that repository.');
    }
    if (r.status >= 500) throw fail('wait', 'GitHub is having trouble right now. Syncing will try again later.');
    return r;
  }
  const repoPath = (rest) => `/repos/${S.cfg.repo}${rest}`;
  const filePath = (id) => repoPath('/contents/files/' + encodeURIComponent(id));

  async function fetchDoc() {
    const r = await gh('GET', repoPath('/contents/' + DOC_PATH));
    if (r.status === 404) return null;
    if (!r.ok) throw fail('http', `GitHub answered ${r.status} when reading the online copy.`);
    const j = await r.json();
    let content = j.content;
    if (!content || j.encoding !== 'base64') content = (await blobOf(j.sha)).content; // over 1 MB it comes separately
    return { sha: j.sha, text: dec.decode(unb64(content)) };
  }
  async function blobOf(sha) {
    const r = await gh('GET', repoPath('/git/blobs/' + sha));
    if (!r.ok) throw fail('http', `GitHub answered ${r.status} when fetching a file.`);
    return r.json();
  }
  async function putDoc(d, sha) {
    const text = await packDoc(d);
    const body = { message: `Sync from ${device()}`, content: b64(enc.encode(text)), committer: WHO, author: WHO };
    if (sha) body.sha = sha;
    const r = await gh('PUT', repoPath('/contents/' + DOC_PATH), body);
    if (r.status === 409 || r.status === 422) throw fail('raced', 'Another device synced at the same moment.');
    if (!r.ok) throw fail('http', `GitHub answered ${r.status} when saving the online copy.`);
    return (await r.json()).content.sha;
  }

  /* ---------- one sync ---------- */
  let applying = false; // true while a sync itself is saving, so that save does not ask for another sync
  let arrived = false; // something came in from the other device: the screen needs redrawing
  let connecting = false; // the setup form is the one open: nothing in it can be overwritten
  const formOpen = () => {
    const d = document.getElementById('dlg');
    return !connecting && !!(d && d.open);
  };
  const seedDoc = () => doc(YY.store.normalize(clone(YY.seedBase || YY.seed)));

  async function once() {
    const c = S.cfg;
    const remote = await fetchDoc();
    const theirs = remote ? await unpackDoc(remote.text) : null;
    // From here to "adopt" nothing waits, so an edit cannot slip in between reading the logbook and replacing it.
    if (formOpen()) throw fail('later', 'Waiting for the open form.');
    const mine = doc(YY.state);

    if (!remote) {
      c.sha = await putDoc(mine, null);
      c.base = JSON.stringify(mine);
    } else if (remote.sha === c.sha && c.base) {
      if (!same(mine, JSON.parse(c.base))) {
        c.sha = await putDoc(mine, remote.sha);
        c.base = JSON.stringify(mine);
      }
    } else {
      // First sync on this device, or another device got there first: combine.
      // With nothing agreed on yet, the starting data is what both copies grew from.
      const first = !c.base;
      const merged = merge3(first ? seedDoc() : JSON.parse(c.base), mine, theirs);
      if (!same(merged, mine)) {
        if (first) {
          try {
            localStorage.setItem(SAFETY_KEY, JSON.stringify({ at: new Date().toISOString(), data: YY.state }));
          } catch (e) {
            /* no room for the safety copy: carry on */
          }
        }
        adopt(merged);
      }
      const final = doc(YY.state);
      c.sha = same(final, theirs) ? remote.sha : await putDoc(final, remote.sha);
      c.base = JSON.stringify(final);
    }
    saveCfg();
    await syncFiles();
  }

  const wantedFiles = (s) => [...s.resources.map((r) => r.fileId), s.insurance.cardFront, s.insurance.cardBack].filter(Boolean);
  async function syncFiles() {
    const c = S.cfg;
    c.files = c.files || {};
    const want = new Set(wantedFiles(YY.state));
    const todo = [...want].filter((id) => !c.files[id]);
    const gone = Object.keys(c.files).filter((id) => !want.has(id));
    if (!todo.length && !gone.length) return;

    const r = await gh('GET', repoPath('/contents/files'));
    const listing = r.status === 404 ? [] : await r.json();
    const online = new Map((Array.isArray(listing) ? listing : []).filter((x) => x.type === 'file').map((x) => [x.name, x.sha]));
    S.skipped = 0;

    for (const id of todo) {
      const local = await YY.files.blob(id).catch(() => null);
      if (online.has(id)) {
        if (!local) {
          const blob = await unpackFile(unb64((await blobOf(online.get(id))).content));
          await YY.files.put(id, blob);
          arrived = true;
        }
        c.files[id] = 1;
      } else if (local) {
        if (local.size > MAX_FILE) {
          S.skipped++;
          continue;
        }
        const up = await gh('PUT', filePath(id), { message: `Attachment from ${device()}`, content: b64(await packFile(local)), committer: WHO, author: WHO });
        if (!up.ok && up.status !== 422) throw fail('http', `GitHub answered ${up.status} when saving an attachment.`);
        c.files[id] = 1;
      }
      saveCfg();
    }
    // attachments that were removed from the logbook, here or on the other device
    for (const id of gone) {
      if (online.has(id)) {
        const del = await gh('DELETE', filePath(id), { message: `Attachment removed on ${device()}`, sha: online.get(id), committer: WHO, author: WHO });
        if (!del.ok && del.status !== 404 && del.status !== 409) throw fail('http', `GitHub answered ${del.status} when removing an attachment.`);
      }
      YY.files.del(id);
      delete c.files[id];
      saveCfg();
    }
  }

  let again = false;
  let timer = null; // set while a sync is waiting to start
  const later = (ms) => {
    clearTimeout(timer);
    timer = setTimeout(S.run, ms);
  };
  S.run = async function () {
    clearTimeout(timer);
    timer = null;
    if (!S.cfg) return;
    if (S.busy) {
      again = true;
      return;
    }
    if (navigator.onLine === false) return paint();
    S.busy = true;
    arrived = false;
    again = false;
    const trouble = S.cfg.errorKind || '';
    paint();
    let retry = 0;
    try {
      for (let tries = 0; ; tries++) {
        try {
          await once();
          break;
        } catch (e) {
          if (e.kind !== 'raced' || tries >= 3) throw e;
        }
      }
      if (S.cfg) Object.assign(S.cfg, { at: new Date().toISOString(), error: '', errorKind: '', pending: again });
    } catch (e) {
      const quiet = e.kind === 'offline' || e.kind === 'later' || e.kind === 'wait';
      if (S.cfg) Object.assign(S.cfg, { error: quiet ? '' : e.message || 'Something went wrong while syncing.', errorKind: quiet ? '' : e.kind || 'http' });
      if (e.kind === 'later') retry = 5000;
      if (e.kind === 'wait' || e.kind === 'raced') retry = 120000;
    }
    S.busy = false;
    if (!S.cfg) return paint(); // disconnected while this sync was running
    saveCfg();
    const typing = document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
    // redraw when entries arrived from the other device, or when sync just broke or recovered (Home says so)
    if ((arrived || trouble !== (S.cfg.errorKind || '')) && !formOpen() && !typing) YY.render();
    else paint();
    if (again) {
      again = false;
      later(1500);
    } else if (retry) {
      later(retry);
    }
  };

  /** Called after every save: sync shortly afterwards, once the taps have stopped. */
  S.touch = function () {
    if (!S.cfg || applying) return;
    if (S.busy) again = true; // this change may have missed the upload in progress
    if (!S.cfg.pending) {
      S.cfg.pending = true;
      saveCfg();
    }
    later(1500);
    paint();
  };

  /* ---------- turning it on and off ---------- */
  S.connect = async function ({ token, pass }) {
    token = String(token || '').trim();
    pass = String(pass || '');
    if (!token) throw fail('key', 'Paste the access key first.');
    if (pass && !canLock()) throw fail('pass', 'A passphrase needs a secure page. Open Yip Yip at its usual address and try again.');
    const before = S.cfg;
    const c = (S.cfg = { token, repo: '', files: {} });
    cryptoKey = null;
    try {
      const who = await gh('GET', '/user');
      if (!who.ok) throw fail('key', 'GitHub did not accept that key. Copy it again, all of it.');
      c.repo = `${(await who.json()).login}/${REPO_NAME}`;
      const rr = await gh('GET', repoPath(''));
      if (rr.status === 404) throw fail('repo', `This key cannot open ${REPO_NAME}. When making the key, choose “Only select repositories” and pick ${REPO_NAME}.`);
      if (!rr.ok) throw fail('http', `GitHub answered ${rr.status}.`);
      const info = await rr.json();
      if (info.private !== true) throw fail('repo', `${REPO_NAME} is not private, so Yip Yip will not put your logbook in it.`);
      if (info.permissions && info.permissions.push === false) throw fail('key', 'This key can read the storage but not write to it. It needs “Contents: Read and write”.');

      const remote = await fetchDoc();
      let head = null;
      try {
        head = remote && JSON.parse(remote.text);
      } catch (e) {
        throw fail('data', 'The online copy could not be read.');
      }
      if (head && head.yipyip === 'locked') {
        if (!pass) throw fail('pass', 'Your online copy is locked. Type its passphrase.');
        if (!canLock()) throw fail('pass', 'Opening a locked copy needs a secure page. Open Yip Yip at its usual address and try again.');
        c.salt = head.salt;
        c.key = await deriveKey(pass, head.salt);
        try {
          await unseal(unb64(head.data));
        } catch (e) {
          throw fail('pass', 'That passphrase does not open your online copy.');
        }
      } else if (head && pass) {
        throw fail('pass', 'Your online copy was set up without a passphrase, so leave that box empty.');
      } else if (pass) {
        c.salt = b64(crypto.getRandomValues(new Uint8Array(16)));
        c.key = await deriveKey(pass, c.salt);
      }
    } catch (e) {
      S.cfg = before;
      cryptoKey = null;
      if (e.status === 401) throw fail('key', 'GitHub did not accept that key. Copy it again, all of it, and paste it here.');
      throw e;
    }
    saveCfg();
    connecting = true;
    try {
      await S.run();
    } finally {
      connecting = false;
    }
    if (S.cfg && S.cfg.error) throw fail(S.cfg.errorKind, S.cfg.error);
  };

  S.disconnect = function () {
    clearTimeout(timer);
    timer = null;
    S.cfg = null;
    cryptoKey = null;
    saveCfg();
    paint();
  };

  /** After a restore, forget what was agreed on, so the next sync combines instead of deleting what the backup lacks. */
  S.forget = function () {
    if (!S.cfg) return;
    delete S.cfg.base;
    delete S.cfg.sha;
    saveCfg();
  };

  /* ---------- what to show ---------- */
  function ago(iso) {
    const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
    if (mins < 1) return 'just now';
    if (mins < 60) return `${mins} min ago`;
    if (mins < 60 * 24) return `${Math.round(mins / 60)} h ago`;
    return U.fmtDate(iso.slice(0, 10), { month: 'short', day: 'numeric' });
  }
  /** off | busy | error | offline | waiting | ok */
  S.status = function () {
    const c = S.cfg;
    if (!c) return { state: 'off', text: '' };
    if (S.busy) return { state: 'busy', text: 'Syncing…' };
    if (c.error) return { state: 'error', text: c.error };
    if (navigator.onLine === false) return { state: 'offline', text: 'Saved on this device. It will sync when you are back online.' };
    if (c.pending || !c.at) return { state: 'waiting', text: 'Saved on this device. Waiting to sync with your online copy.' };
    return { state: 'ok', text: `Saved on this device and in your online copy. Synced ${ago(c.at)}.${S.skipped ? ` ${S.skipped} attachment${S.skipped === 1 ? ' is' : 's are'} over 30 MB and stayed on this device.` : ''}` };
  };
  function paint() {
    const state = S.status().state;
    document.querySelectorAll('[data-sync-line]').forEach((el) => {
      el.dataset.state = state;
      el.innerHTML = YY.savedLine ? YY.savedLine(el.dataset.syncLine) : '';
    });
  }
  S.paint = paint;

  /* ---------- startup ---------- */
  S.start = function () {
    const wake = () => {
      if (!S.cfg || document.visibilityState === 'hidden') return;
      if (!S.cfg.at || Date.now() - new Date(S.cfg.at).getTime() > 30000) S.run();
    };
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        if (timer && S.cfg && !S.busy) S.run(); // leaving the app with a change not yet sent: try now
      } else wake();
    });
    window.addEventListener('online', () => S.cfg && S.run());
    window.addEventListener('offline', paint);
    if (S.cfg) S.run();
  };
})();
