/* Yip Yip: the screens. Each view returns an HTML string built from YY.state. */
(function () {
  'use strict';
  const YY = (window.YY = window.YY || {});
  const U = YY.util;
  const calc = YY.calc;
  const { esc, icon, fmtDate, fmtMiles, fmtMoney } = U;
  const V = (YY.views = {});

  /* ---------- small building blocks ---------- */
  const pill = (label, tone = 'muted', ic) => `<span class="pill ${tone}">${ic ? icon(ic) : ''}${esc(label)}</span>`;
  const dataAttrs = (d = {}) =>
    Object.entries(d)
      .map(([k, v]) => ` data-${k}="${esc(v)}"`)
      .join('');
  const btn = (label, action, o = {}) =>
    `<button type="button" class="btn ${o.cls || ''}" data-action="${action}"${dataAttrs(o.data)}>${o.icon ? icon(o.icon) : ''}<span>${esc(label)}</span></button>`;
  const iconBtn = (label, action, ic, data) =>
    `<button type="button" class="icon-btn" data-action="${action}"${dataAttrs(data)} aria-label="${esc(label)}" title="${esc(label)}">${icon(ic)}</button>`;
  const pageHead = (title, lede, actions = '') =>
    `<header class="page-head"><div><h1>${esc(title)}</h1>${lede ? `<p class="lede">${lede}</p>` : ''}</div>${actions ? `<div class="actions">${actions}</div>` : ''}</header>`;
  const empty = (text, actions = '') => `<div class="empty"><p>${text}</p>${actions ? `<div class="actions">${actions}</div>` : ''}</div>`;
  const card = (title, body, o = {}) =>
    `<section class="card ${o.cls || ''}">${title ? `<header class="card-head"><h2>${esc(title)}</h2>${o.actions ? `<div class="actions">${o.actions}</div>` : ''}</header>` : ''}${body}</section>`;
  const carLine = (car) => `${car.year} ${car.make} ${car.model}`;
  /** A card that stays shut until tapped, for reference material. */
  const foldCard = (title, body, o = {}) =>
    `<details class="card fold"><summary><h2>${o.icon ? icon(o.icon) : ''}${esc(title)}${o.count != null ? ` <span class="count">${o.count}</span>` : ''}</h2></summary>${body}</details>`;
  /** One line saying where the logbook is kept and, with sync on, how the online copy is doing.
      where: '' (Home, More), 'export' (the page that has the sync buttons) or 'side' (the Mac's sidebar). */
  YY.savedLine = (where = '') => {
    const st = YY.sync.status();
    const mac = YY.store.mode !== 'local';
    const link = (text) => (where === 'export' ? '' : ` <a href="#/export">${text}</a>`);
    if (st.state === 'error') return `${icon('alert')}<span>${where === 'side' ? 'Sync has stopped.' : `Sync has stopped: ${esc(st.text)}`}${link('Sort it out')}</span>`;
    if (st.state !== 'off') return `${icon(st.state === 'busy' ? 'refresh' : 'check')}<span>${esc(where === 'side' ? st.text.replace('Saved on this device and in your online copy. ', '') : st.text)}</span>`;
    if (where === 'side') return mac ? `${icon('check')}<span>Saved on this Mac in <code>data/appa.json</code></span>` : `${icon('info')}<span>Saved in this browser only.${link('Back it up')}</span>`;
    if (mac) return `${icon('check')}<span>Everything you log saves by itself on this Mac, in <code>data/appa.json</code>.${link('Turn on sync')}</span>`;
    const last = YY.state.settings.lastBackup;
    return `${icon('check')}<span>Everything you log saves by itself, on this device only. ${last ? `Last backup ${esc(fmtDate(last, { month: 'short', day: 'numeric' }))}.` : 'Not backed up yet.'}${link('Turn on sync')}</span>`;
  };
  const savedNote = (where = '') => `<p class="saved-note" data-sync-line="${where}" data-state="${YY.sync.status().state}">${YY.savedLine(where)}</p>`;
  const STATUS_LABEL = { overdue: 'Overdue', soon: 'Due soon', ok: 'On track', unknown: 'No record' };
  const STATUS_TONE = { overdue: 'bad', soon: 'warn', ok: 'ok', unknown: 'muted' };

  const progress = (d) => {
    if (d.pct == null) return '';
    const w = Math.max(3, Math.min(100, Math.round(d.pct * 100)));
    return `<div class="progress ${STATUS_TONE[d.status]}" role="img" aria-label="${w}% of the interval used"><i style="width:${w}%"></i></div>`;
  };

  const lastText = (d) => {
    if (!d.last) return d.assumed ? 'No record, so this assumes it has never been done' : '';
    const bits = [];
    if (d.last.date) bits.push(fmtDate(d.last.date));
    if (d.last.miles != null) bits.push(`${fmtMiles(d.last.miles)} mi`);
    return 'Last done ' + bits.join(' at ');
  };

  /* =====================================================================
     DASHBOARD
     ===================================================================== */
  V.dashboard = function () {
    const s = YY.state;
    const car = s.car;
    const odo = calc.odometer();
    const up = calc.upcoming();
    const known = up.filter((d) => d.status !== 'unknown');
    const attention = up.filter((d) => d.status === 'overdue' || d.status === 'soon');
    const active = s.problems.filter((p) => p.status !== 'resolved');
    const recallsTodo = s.recalls.filter((r) => r.status === 'unknown' || r.status === 'open');
    const ins = s.insurance;
    const today = U.today();
    const papers = calc.papers();
    const papersDue = papers.filter((p) => p.status !== 'ok');
    const todo = attention.length + papersDue.length;

    let mood;
    if (odo.value == null) mood = `Add ${esc(car.nickname)}'s odometer reading to start the schedule.`;
    else if (odo.stale) mood = `The odometer was last read in ${fmtDate(odo.actualDate, { month: 'short', year: 'numeric' })}. Update it so the schedule is right.`;
    else if (todo) mood = `${todo} ${todo === 1 ? 'item needs' : 'items need'} attention.`;
    else if (!known.length) mood = 'Log a past service to start the maintenance clock.';
    else mood = 'Everything is on track. Yip yip!';

    const odoCard =
      odo.value == null
        ? `<div class="odo-card"><span class="odo-label">Odometer</span><div class="odo-num dim">— — —</div>${btn('Set odometer', 'odo:add', { cls: 'light small', icon: 'gauge' })}</div>`
        : `<div class="odo-card">
            <span class="odo-label">Odometer${odo.stale ? ' (rough guess)' : odo.estimated ? ' (estimated)' : ''}</span>
            <div class="odo-num">${fmtMiles(odo.value)}<small>mi</small></div>
            <span class="odo-note">${odo.estimated ? `Last read ${fmtMiles(odo.actual)} on ${fmtDate(odo.actualDate, odo.stale ? undefined : { month: 'short', day: 'numeric' })}` : `Read ${odo.since === 0 ? 'today' : U.relDays(-odo.since)}`}</span>
            ${btn('Update', 'odo:add', { cls: 'light small', icon: 'gauge' })}
          </div>`;

    const hero = `<section class="hero">
      <img class="hero-logo" src="assets/logo.svg" alt="${esc(car.nickname)} the sky bison in flight" width="116" height="116">
      <div class="hero-main">
        <p class="hero-eyebrow">${esc(carLine(car))} · ${esc(car.trimShort || car.trim || '')}</p>
        <h1>${esc(car.nickname)}</h1>
        <p class="hero-sub">${mood}</p>
      </div>
      ${odoCard}
    </section>`;

    // the four things logged most often; an incident is added from the Insurance screen
    const lit = active.filter((p) => p.code || p.events.some((e) => e.type === 'light_on'));
    const quick = `<div class="quick">
      ${btn('Log a service', 'service:add', { cls: 'primary', icon: 'wrench' })}
      ${btn('Fill-up', 'fuel:add', { icon: 'fuel' })}
      ${btn('Car wash', 'wash:add', { icon: 'drop' })}
      ${
        lit.length
          ? btn('Light came on', 'light:add', { icon: 'alert', data: lit.length === 1 && active.length === 1 ? { problem: lit[0].id } : {} })
          : active.length
            ? btn('Problem event', 'event:add', { icon: 'alert' })
            : btn('Report a problem', 'problem:add', { icon: 'alert' })
      }
    </div>`;

    /* tiles */
    const next = known[0];
    const tileNext = next
      ? `<a class="tile ${STATUS_TONE[next.status]}" href="#/maintenance">
          <span class="tile-label">${icon('wrench')}Next service</span>
          <strong>${esc(next.item.title)}</strong>
          <span class="tile-note">${esc(calc.dueText(next))}${next.assumed ? ' (no record yet)' : ''}</span>
        </a>`
      : `<a class="tile muted" href="#/maintenance">
          <span class="tile-label">${icon('wrench')}Next service</span>
          <strong>Schedule not started</strong>
          <span class="tile-note">Log past services to start it</span>
        </a>`;

    const lastEvent = active
      .flatMap((p) => p.events)
      .map((e) => e.date)
      .sort()
      .pop();
    const tileWatch = `<a class="tile ${active.length ? 'warn' : 'ok'}" href="#/problems">
        <span class="tile-label">${icon('eye')}Watch list</span>
        <strong>${active.length ? `${active.length} ${active.length === 1 ? 'problem' : 'problems'}${active.some((p) => p.code) ? ': ' + esc(active.map((p) => p.code).filter(Boolean).join(', ')) : ''}` : 'Nothing to watch'}</strong>
        <span class="tile-note">${active.length ? (lastEvent ? `Last event ${U.relDays(U.daysBetween(today, lastEvent))}` : 'No events logged yet') : 'No open problems'}</span>
      </a>`;

    const tileRecalls = `<a class="tile ${recallsTodo.some((r) => r.status === 'open') ? 'bad' : recallsTodo.length ? 'warn' : 'ok'}" href="#/problems/recalls">
        <span class="tile-label">${icon('info')}Recalls</span>
        <strong>${recallsTodo.length ? `${recallsTodo.length} of ${s.recalls.length} to check` : 'All sorted'}</strong>
        <span class="tile-note">${recallsTodo.length ? 'Look up the VIN, then mark each one' : `${s.recalls.length} campaigns reviewed`}</span>
      </a>`;

    const news = s.feed && s.feed.news;
    const newsStrip = YY.updates.hasNews(news)
      ? `<div class="banner news">${icon('info')}<p>New from NHTSA for the ${esc(String(car.year))} ${esc(car.model)}: ${esc(YY.updates.newsText(news))}.</p>
          <a class="btn small" href="#/problems/${news.recalls.length ? 'recalls' : 'updates'}"><span>Have a look</span></a>${iconBtn('Dismiss', 'updates:seen', 'x')}</div>`
      : '';

    const paper = papers[0];
    const paperTone = !paper ? 'muted' : paper.status === 'overdue' ? 'bad' : paper.status === 'soon' ? 'warn' : 'ok';
    const tilePaper = `<a class="tile ${paperTone}" href="#/insurance">
        <span class="tile-label">${icon('shield')}Paperwork</span>
        <strong>${paper ? esc(calc.paperText(paper)) : ins.company ? esc(ins.company) : 'Add your insurance'}</strong>
        <span class="tile-note">${paper ? U.relDays(paper.days) : ins.company ? 'Add the renewal date for a reminder' : 'Keep the card one tap away'}</span>
      </a>`;

    /* coming up: only what is overdue or due soon. Anything recently done stays off this list. */
    const shortlist = attention.slice(0, 3);
    const paperRows = papersDue
      .map(
        (p) => `<li class="row">
          <span class="dot ${p.status === 'overdue' ? 'bad' : 'warn'}" aria-hidden="true"></span>
          <div class="row-main">
            <strong>${esc(calc.paperText(p))}</strong>
            <span class="meta">${esc(U.relDays(p.days))}${p.id === 'insurance' && ins.company ? ' · ' + esc(ins.company) : ''}</span>
          </div>
          ${btn('Renewed', 'paper:renew', { cls: 'small', icon: 'check', data: { id: p.id } })}
        </li>`
      )
      .join('');
    const serviceRows = shortlist
      .map(
        (d) => `<li class="row">
          <span class="dot ${STATUS_TONE[d.status]}" aria-hidden="true"></span>
          <div class="row-main">
            <strong>${esc(d.item.title)}</strong>
            <span class="meta">${esc(calc.dueText(d))}${d.assumed ? ' · no record, so assumed never done' : ''}</span>
            ${progress(d)}
          </div>
          ${btn('Done', 'service:add', { cls: 'small', icon: 'check', data: { schedule: d.item.id } })}
        </li>`
      )
      .join('');
    const moreDue = attention.length - shortlist.length;
    const scheduleLink = `<p class="card-foot"><a href="#/maintenance">${moreDue > 0 ? `${moreDue} more due, and the whole schedule` : `All ${up.length} scheduled items`}${icon('chevron')}</a></p>`;
    const comingUp =
      paperRows || serviceRows
        ? `<ul class="rows">${paperRows}${serviceRows}</ul>${scheduleLink}`
        : known.length
          ? `<p class="all-clear">${icon('check')}<span>Nothing is due soon.</span></p>${scheduleLink}`
          : empty(
              `Nothing is being tracked yet. ${esc(car.nickname)}'s schedule has ${up.length} items waiting for a starting point.`,
              btn('Open the schedule', 'go', { data: { href: '#/maintenance' }, icon: 'calendar' })
            );

    /* activity */
    const feed = calc.activity(5);
    const activity = feed.length
      ? `<ol class="feed">${feed
          .map(
            (a) => `<li>
              <span class="feed-ic ${a.tone}">${icon(a.icon)}</span>
              <a class="feed-main" href="${a.route}"><strong>${esc(a.title)}</strong>${a.sub ? `<span class="meta">${esc(a.sub)}</span>` : ''}</a>
              <span class="feed-when">${fmtDate(a.date, { month: 'short', day: 'numeric', year: '2-digit' })}${U.num(a.miles) != null ? `<small>${fmtMiles(a.miles)} mi</small>` : ''}</span>
            </li>`
          )
          .join('')}</ol>`
      : empty('Nothing logged yet. Your services, problem notes and odometer checks will show up here.');

    /* the phone copy keeps its own logbook, so it needs loading once and backing up now and then */
    const local = YY.store.mode === 'local';
    const sinceBackup = s.settings.lastBackup ? U.daysBetween(s.settings.lastBackup, today) : null;
    const phoneStrip = !local
      ? ''
      : !car.vin && !s.settings.hideRestoreHint
        ? `<div class="banner news">${icon('upload')}<p>This copy starts with a blank logbook. If you turned on sync before, connect again and ${esc(car.nickname)}'s whole logbook comes back. Otherwise restore a backup file.</p>
            ${YY.sync.cfg ? '' : btn('Get my online copy', 'sync:setup', { cls: 'small primary' })}${btn('Restore a backup', 'backup:restore', { cls: 'small' })}${iconBtn('Dismiss', 'hint:hide', 'x')}</div>`
        : !YY.sync.cfg && sinceBackup != null && sinceBackup > 30
          ? `<div class="banner">${icon('download')}<p>The logbook on this device was last backed up ${esc(U.relDays(-sinceBackup))}. It is the only copy of what you logged here.</p>
              ${btn('Back up now', 'export:backup', { cls: 'small', data: { files: '1' } })}</div>`
          : '';

    const syncTrouble =
      YY.sync.status().state === 'error'
        ? `<div class="banner">${icon('alert')}<p>Sync has stopped, so new entries are only on this device for now. ${esc(YY.sync.status().text)}</p><a class="btn small" href="#/export"><span>Sort it out</span></a></div>`
        : '';

    return `${hero}${quick}${syncTrouble}${phoneStrip}${newsStrip}
      <div class="tiles">${tileNext}${tileWatch}${tileRecalls}${tilePaper}</div>
      ${feed.length ? `<div class="cols">${card('Coming up', comingUp)}${card('Recent activity', activity)}</div>` : card('Coming up', comingUp)}
      ${local || YY.sync.cfg ? savedNote() : ''}`;
  };

  /* =====================================================================
     ABOUT (passport)
     ===================================================================== */
  V.about = function () {
    const s = YY.state;
    const car = s.car;
    const mrz = (str) => (str.toUpperCase().replace(/[^A-Z0-9<]/g, '<') + '<'.repeat(44)).slice(0, 44);
    const field = (label, value) => `<div class="pp-field"><span>${esc(label)}</span><strong>${esc(value || '—')}</strong></div>`;

    const passport = `<section class="passport" aria-label="${esc(car.nickname)}'s passport">
      <header class="pp-head">
        <span>Passport</span>
        <span class="pp-arrow" aria-hidden="true"></span>
        <span>Sky bison registry</span>
      </header>
      <div class="pp-body">
        <img class="pp-photo" src="assets/logo.svg" alt="" width="132" height="132">
        <div class="pp-fields">
          ${field('Name', car.nickname)}
          ${field('Species', carLine(car))}
          ${field('Trim', car.trim)}
          ${field('Born in', car.plant)}
          ${field('Engine', car.engineShort)}
          ${field('Gearbox and drive', car.driveShort)}
          ${field('Plate', [car.plate, car.plateState].filter(Boolean).join(' · '))}
          ${field('Coat', [car.color, car.interior ? car.interior + ' interior' : ''].filter(Boolean).join(', '))}
        </div>
      </div>
      <div class="pp-vin">
        <span>VIN</span>
        <code>${esc(car.vin)}</code>
        <button type="button" class="icon-btn" data-action="vin:copy" aria-label="Copy VIN" title="Copy VIN">${icon('copy')}</button>
      </div>
      <pre class="pp-mrz" aria-hidden="true">${esc(mrz(`V<USA<${car.model}<<${car.nickname}`))}\n${esc(mrz(`${car.vin}<${car.year}<${(car.trimCode || '').replace(/[^A-Za-z0-9]/g, '')}<AWD`))}</pre>
    </section>`;

    const vinParts = (car.vinParts || []).length
      ? foldCard('Reading the VIN', `<ol class="vin-parts">${car.vinParts.map((p) => `<li><code>${esc(p.chars)}</code><span>${esc(p.label)}</span></li>`).join('')}</ol>`)
      : '';

    const storyItems = [...(car.story || [])].sort((a, b) => ((a.date || '') < (b.date || '') ? -1 : 1));
    const story = card(
      `${car.nickname}'s story so far`,
      storyItems.length
        ? `<ol class="timeline story">${storyItems
            .map(
              (it) => `<li class="info">
                <span class="tl-ic">${icon(it.icon || 'pin')}</span>
                <div class="tl-main">
                  <strong>${esc(it.title)}</strong>
                  <span class="meta">${esc(it.when || fmtDate(it.date))}${U.num(it.miles) != null ? ` · ${fmtMiles(it.miles)} mi` : ''}</span>
                  ${it.note ? `<p>${U.multiline(it.note)}</p>` : ''}
                  ${it.source ? `<p class="meta">Source: ${esc(it.source)}</p>` : ''}
                </div>
                ${iconBtn('Edit checkpoint', 'story:edit', 'edit', { id: it.id })}
              </li>`
            )
            .join('')}</ol>
            ${car.storyGaps ? `<p class="footnote">${esc(car.storyGaps)}</p>` : ''}`
        : empty('No checkpoints yet.'),
      { actions: btn('Add a checkpoint', 'story:add', { cls: 'small', icon: 'plus' }) }
    );

    // plate, colour and interior are on the passport above, so they are not repeated here
    const detailRows = [
      ['Bought on', car.purchaseDate ? fmtDate(car.purchaseDate) : ''],
      ['Odometer when bought', U.num(car.purchaseMiles) != null ? fmtMiles(car.purchaseMiles) + ' mi' : ''],
      ['First sold new', car.inServiceDate ? fmtDate(car.inServiceDate) : ''],
      ['Registration renews', car.registrationDue ? fmtDate(car.registrationDue) : ''],
      ['Tires on the car now', car.tireModel],
      ['Tires fitted', [car.tireDate ? fmtDate(car.tireDate) : '', U.num(car.tireMiles) != null ? fmtMiles(car.tireMiles) + ' mi' : ''].filter(Boolean).join(' at ')],
      ['Notes', car.notes],
    ];
    const filled = detailRows.filter((r) => r[1]);
    const unset = detailRows.filter((r) => !r[1]).map((r) => r[0].toLowerCase());
    if (!car.plate) unset.unshift('plate');
    const details = card(
      'My details',
      `${filled.length ? `<dl class="kv">${filled.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${U.multiline(v)}</dd></div>`).join('')}</dl>` : ''}
       ${unset.length ? `<p class="meta">Not filled in yet: ${esc(unset.join(', '))}. All optional.</p>` : ''}`,
      { actions: btn('Edit', 'car:edit', { cls: 'small', icon: 'edit' }) }
    );

    const groups = [];
    for (const sp of car.specs) {
      let g = groups.find((x) => x.name === sp.group);
      if (!g) groups.push((g = { name: sp.group, rows: [] }));
      g.rows.push(sp);
    }
    const specs = groups
      .map((g) =>
        foldCard(
          g.name,
          `<dl class="kv specs">${g.rows
            .map(
              (r) => `<div>
                <dt>${esc(r.label)}</dt>
                <dd>${U.multiline(r.value)}${r.note ? `<small>${esc(r.note)}</small>` : ''}</dd>
                ${iconBtn(`Edit ${r.label}`, 'spec:edit', 'edit', { id: r.id })}
              </div>`
            )
            .join('')}</dl>`,
          { count: g.rows.length }
        )
      )
      .join('');

    return `${pageHead(`About ${car.nickname}`, `The essentials of your ${esc(carLine(car))}, so you never have to dig for a part number again.`)}
      <div class="cols wide-left">
        ${passport}
        <div class="stack">${details}${vinParts}</div>
      </div>
      ${story}
      <section class="group">
        <h2>Specs and part numbers</h2>
        <p class="meta">Fluids, capacities, sizes and part numbers. Tap a group to open it.</p>
        <div class="cols">${specs}</div>
        <p class="actions">${btn('Add a spec', 'spec:add', { cls: 'small', icon: 'plus' })}</p>
        ${car.specsSource ? `<p class="footnote">${esc(car.specsSource)}</p>` : ''}
      </section>`;
  };

  /* =====================================================================
     MAINTENANCE
     ===================================================================== */
  function dueRow(d) {
    const it = d.item;
    const unknown = d.status === 'unknown';
    const urgent = d.status === 'overdue' || d.status === 'soon';
    const facts = [calc.intervalText(it), lastText(d)].filter(Boolean).join(' · ');
    return `<li class="due ${STATUS_TONE[d.status]}">
      <div class="due-main">
        <h3>${esc(it.title)}</h3>
        <p class="due-text">${unknown ? esc(calc.intervalText(it) || 'No record yet') : esc(calc.dueText(d))}${d.assumed ? ' <span class="meta">(assumed)</span>' : ''}</p>
        ${progress(d)}
        <details class="due-more">
          <summary>Details</summary>
          <p class="meta">${esc(facts)}${it.code ? ` <span class="code">${esc(it.code)}</span>` : ''}</p>
          ${it.notes ? `<p class="due-notes">${U.multiline(it.notes)}</p>` : ''}
        </details>
      </div>
      <div class="due-actions">
        ${urgent ? pill(STATUS_LABEL[d.status], STATUS_TONE[d.status]) : ''}
        <div class="actions">
          ${btn(unknown ? 'Log it' : 'Done', 'service:add', { cls: 'small', icon: 'check', data: { schedule: it.id } })}
          ${iconBtn(`Edit ${it.title}`, 'schedule:edit', 'edit', { id: it.id })}
        </div>
      </div>
    </li>`;
  }

  V.maintenance = function (sub) {
    const s = YY.state;
    const tab = sub === 'history' ? 'history' : 'upcoming';
    const up = calc.upcoming();
    const odo = calc.odometer();
    const head = pageHead(
      'Maintenance',
      'What has been done, and what is coming.',
      btn('Log a service', 'service:add', { cls: 'primary', icon: 'plus' }) + btn('Car wash', 'wash:add', { icon: 'drop' })
    );
    const tabs = `<nav class="tabs" aria-label="Maintenance views">
      <a href="#/maintenance" class="${tab === 'upcoming' ? 'active' : ''}">Upcoming<span class="count">${up.filter((d) => d.status === 'overdue' || d.status === 'soon').length || ''}</span></a>
      <a href="#/maintenance/history" class="${tab === 'history' ? 'active' : ''}">History<span class="count">${s.services.length || ''}</span></a>
    </nav>`;

    let body;
    if (tab === 'upcoming') {
      const attention = up.filter((d) => d.status === 'overdue' || d.status === 'soon');
      const ok = up.filter((d) => d.status === 'ok');
      const unknown = up.filter((d) => d.status === 'unknown');
      const rows = (list) => `<ul class="dues">${list.map(dueRow).join('')}</ul>`;
      const group = (title, list) => (list.length ? `<section class="group"><h2>${esc(title)} <span class="count">${list.length}</span></h2>${rows(list)}</section>` : '');
      const assumed = up.some((d) => d.assumed);
      body = `${
        odo.value == null
          ? `<div class="banner">${icon('gauge')}<p>Add ${esc(s.car.nickname)}'s current odometer reading so mileage-based items can be worked out.</p>${btn('Set odometer', 'odo:add', { cls: 'small primary' })}</div>`
          : ''
      }
      ${group('Needs attention', attention)}
      ${group('On track', ok)}
      ${
        unknown.length
          ? `<details class="group fold"><summary><h2>No record yet <span class="count">${unknown.length}</span></h2></summary>
              <p class="meta">Tap “Log it” for anything you know was done, even roughly, and its clock starts from there.</p>${rows(unknown)}</details>`
          : ''
      }
      <p class="footnote">${assumed ? '“Assumed” means there is no record, so Yip Yip counts from new. Tap Done once it has been done and the date resets. ' : ''}Honda does not publish fixed intervals for this car (the dashboard Maintenance Minder decides), so these are typical ones. Change any of them with the pencil.</p>
      <p class="actions">${btn('Add a reminder', 'schedule:add', { icon: 'plus' })}</p>`;
    } else {
      const list = [...s.services].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : (b.miles || 0) - (a.miles || 0)));
      if (!list.length) {
        body = empty(
          `Nothing logged yet. No service records came with ${esc(s.car.nickname)}: free public sources do not carry them. A Honda dealer can usually print the service history from the VIN, and a Carfax or AutoCheck report often lists past services. Add what you find or remember; rough dates are fine.`,
          btn('Log a service', 'service:add', { cls: 'primary', icon: 'plus' }) + `<a class="btn" href="#/about"><span>What is known about ${esc(s.car.nickname)}’s past</span></a>`
        );
      } else {
        const used = [...new Set(list.map((v) => v.category))];
        const chips = `<div class="filters" role="group" aria-label="Filter history">
          <button type="button" class="chip active" data-filter="all">All</button>
          ${used.map((t) => `<button type="button" class="chip" data-filter="${esc(t)}">${esc(calc.serviceType(t).label)}</button>`).join('')}
          <label class="search">${icon('search')}<input type="search" id="hist-search" placeholder="Search history" aria-label="Search history"></label>
        </div>`;
        const years = [];
        for (const v of list) {
          const y = (v.date || '').slice(0, 4) || 'Undated';
          let g = years.find((x) => x.y === y);
          if (!g) years.push((g = { y, rows: [], total: 0 }));
          g.rows.push(v);
          g.total += U.num(v.cost) || 0;
        }
        const c = calc.costs();
        const spent = c.all
          ? `<div class="stat-pair spent"><div><span class="stat-label">Spent in ${c.year}</span><strong class="stat-num">${fmtMoney(c.ytd) || '$0'}</strong></div><div><span class="stat-label">All logged</span><strong class="stat-num">${fmtMoney(c.all)}</strong></div></div>`
          : '';
        body = `${spent}${chips}${years
          .map(
            (g) => `<section class="group hist-year">
              <h2>${esc(g.y)} <span class="count">${g.rows.length}</span>${g.total ? `<span class="year-total">${fmtMoney(g.total)}</span>` : ''}</h2>
              <ul class="hist">${g.rows
                .map(
                  (v) => `<li data-cat="${esc(v.category)}">
                    <button type="button" class="hist-row" data-action="service:edit" data-id="${esc(v.id)}">
                      <span class="hist-date"><b>${fmtDate(v.date, { month: 'short', day: 'numeric' })}</b><small>${U.num(v.miles) != null ? fmtMiles(v.miles) + ' mi' : ''}</small></span>
                      <span class="hist-ic ${v.category === 'wash' ? 'wash' : ''}">${icon(v.category === 'wash' ? 'drop' : v.category === 'repair' ? 'alert' : 'wrench')}</span>
                      <span class="hist-main">
                        <b>${esc(v.title)}</b>
                        <small>${esc(calc.serviceType(v.category).label)} · ${v.by === 'self' ? 'Done by me' : esc(v.shop || 'Shop')}${v.source ? ' · ' + esc(v.source) : ''}</small>
                        ${v.notes ? `<small class="hist-notes">${esc(v.notes)}</small>` : ''}
                      </span>
                      <span class="hist-cost">${fmtMoney(v.cost)}</span>
                    </button>
                  </li>`
                )
                .join('')}</ul>
            </section>`
          )
          .join('')}
          <p class="empty" id="hist-none" hidden>No entries match.</p>`;
      }
    }
    return head + tabs + body;
  };

  /* =====================================================================
     PROBLEMS
     ===================================================================== */
  const plural = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;
  const newPill = (seen) => (YY.updates.isNew(seen) ? ' ' + pill('New', 'info') : '');
  const bulletinRow = (b) => `<li>
      <div class="tsb-main">
        <strong>${esc(b.number || 'Bulletin')}${newPill(b.seen)}</strong>
        <span class="meta">${esc(b.kind)} · ${fmtDate(b.date)}${b.component ? ` · ${esc(b.component)}` : ''}</span>
        <p>${esc(b.text)}</p>
      </div>
      ${btn('PDF', 'updates:doc', { cls: 'small', icon: 'file', data: { id: b.id } })}
    </li>`;

  /** A line across the last months with a dot for each day the light came on, so the rhythm shows. */
  function lightStrip(ll, today) {
    const ons = ll.spells.filter((x) => x.on);
    if (ons.length < 2) return '';
    const DAY = 86400000;
    const end = U.parse(today).getTime();
    const start = Math.max(Math.min(U.parse(ons[0].on.date).getTime() - 5 * DAY, end - 60 * DAY), end - 366 * DAY);
    const pos = (t) => Math.max(0, Math.min(100, ((t - start) / (end - start)) * 100));
    const x = (d) => pos(U.parse(d).getTime()).toFixed(1);
    const shown = ons.filter((sp) => U.parse(sp.on.date).getTime() >= start);
    const dots = shown
      .map((sp) => `${sp.off ? `<span class="ll-span" style="left:${x(sp.on.date)}%;width:${Math.max(0, x(sp.off.date) - x(sp.on.date)).toFixed(1)}%"></span>` : ''}<i style="left:${x(sp.on.date)}%"></i>`)
      .join('');
    const months = [];
    const m = new Date(start);
    m.setHours(0, 0, 0, 0);
    m.setDate(1);
    m.setMonth(m.getMonth() + 1);
    while (m.getTime() < end) {
      months.push(new Date(m));
      m.setMonth(m.getMonth() + 1);
    }
    const every = months.length > 8 ? 3 : months.length > 4 ? 2 : 1;
    const ticks = months.map((d) => `<b style="left:${pos(d.getTime()).toFixed(1)}%"></b>`).join('');
    const labels = months
      .map((d, i) => (i % every === 0 && pos(d.getTime()) < 86 ? `<span style="left:${pos(d.getTime()).toFixed(1)}%">${d.toLocaleDateString('en-US', { month: 'short' })}</span>` : ''))
      .join('');
    return `<div class="ll-strip" role="img" aria-label="The light came on ${shown.length} times between ${esc(fmtDate(U.ymd(new Date(start))))} and today">
      <div class="ll-track">${ticks}${dots}</div>
      <div class="ll-axis">${labels}<span class="now">today</span></div>
    </div>`;
  }

  function problemCard(p) {
    const st = calc.problemStatus(p.status);
    const live = p.status !== 'resolved';
    const events = [...p.events].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
    const count = (t) => p.events.filter((e) => e.type === t).length;
    const today = U.today();
    const first = [p.firstNoticed ? fmtDate(p.firstNoticed) : '', U.num(p.firstMiles) != null ? `${fmtMiles(p.firstMiles)} mi` : ''].filter(Boolean).join(' at ');
    const day = (d) => fmtDate(d, d.slice(0, 4) === today.slice(0, 4) ? { month: 'short', day: 'numeric' } : undefined);

    /* The warning light gets its own log: one problem, many dates. Shown for anything with a trouble code. */
    const ll = calc.lightLog(p);
    const hasLight = !!p.code || ll.spells.length > 0;
    const isLight = (e) => e.type === 'light_on' || e.type === 'light_off';
    const edit = (e, label, cls = '') => `<button type="button" class="ll-chip ${cls}" data-action="event:edit" data-problem="${esc(p.id)}" data-id="${esc(e.id)}">${esc(label)}</button>`;
    const chip = (sp) => `<li>${sp.on ? edit(sp.on, day(sp.on.date)) : ''}${sp.off ? edit(sp.off, `off ${day(sp.off.date)}`, 'off') : ''}</li>`;
    const spells = [...ll.spells].reverse();
    const KEEP = 10;
    const gapText = ll.gap > 0 ? (ll.gap < 14 ? plural(ll.gap, 'day') : U.relDays(ll.gap).replace(/^in /, '')) : '';
    const lightSum = ll.count
      ? `<strong>${plural(ll.count, 'time')}</strong> so far. Last came on ${esc(day(ll.last.on.date))}, ${esc(U.relDays(U.daysBetween(today, ll.last.on.date)))}${ll.last.off ? `, and went off ${esc(day(ll.last.off.date))}` : ''}.${gapText ? ` About every ${esc(gapText)}.` : ''}`
      : live
        ? 'No dates yet. Tap the button each time the light comes on and the dates collect here, under this one problem.'
        : 'No dates were logged.';
    const lightLog = hasLight
      ? `<section class="lightlog">
          <div class="ll-head">
            <h3>${icon('alert')}Warning light</h3>
            ${
              live
                ? `<div class="actions">
                    ${btn('Light came on', 'light:add', { cls: 'small primary', icon: 'plus', data: { problem: p.id, type: 'light_on' } })}
                    ${ll.open ? btn('Went off', 'light:add', { cls: 'small', icon: 'check', data: { problem: p.id, type: 'light_off' } }) : ''}
                  </div>`
                : ''
            }
          </div>
          <p class="ll-sum">${lightSum}</p>
          ${lightStrip(ll, today)}
          ${
            spells.length
              ? `<ul class="ll-dates" aria-label="Dates the light came on, newest first">${spells.slice(0, KEEP).map(chip).join('')}</ul>${
                  spells.length > KEEP ? `<details class="fold older"><summary><h3>${spells.length - KEEP} earlier ${spells.length - KEEP === 1 ? 'date' : 'dates'}</h3></summary><ul class="ll-dates">${spells.slice(KEEP).map(chip).join('')}</ul></details>` : ''
                }`
              : ''
          }
        </section>`
      : '';

    // without a light to count, a few plain numbers once there are entries
    const stats =
      !hasLight && events.length
        ? `<div class="pstats">
            <div><strong>${events.length}</strong><span>${events.length === 1 ? 'entry' : 'entries'} logged</span></div>
            <div><strong>${U.daysBetween(events[0].date, today)}</strong><span>days since the last one</span></div>
            <div><strong>${count('symptom')}</strong><span>symptoms noted</span></div>
            <div><strong>${count('measure')}</strong><span>measures taken</span></div>
          </div>`
        : '';

    const quick = `<h3 class="sub">${hasLight ? 'Log something else' : 'Log what happened'}</h3>
      <div class="quick small">
        ${YY.EVENT_TYPES.filter((t) => t.short && !(hasLight && /^light_/.test(t.value)))
          .map((t) => btn(t.short, 'event:add', { cls: 'small', icon: t.icon, data: { problem: p.id, type: t.value } }))
          .join('')}
        ${btn('Other', 'event:add', { cls: 'small', icon: 'plus', data: { problem: p.id, type: 'note' } })}
      </div>`;

    const entry = (e) => {
      const t = calc.eventType(e.type);
      return `<li class="${t.tone}">
        <span class="tl-ic">${icon(t.icon)}</span>
        <div class="tl-main">
          <strong>${esc(t.label)}</strong>
          <span class="meta">${fmtDate(e.date)}${U.num(e.miles) != null ? ` · ${fmtMiles(e.miles)} mi` : ''}</span>
          ${e.note ? `<p>${U.multiline(e.note)}</p>` : ''}
        </div>
        ${iconBtn('Edit entry', 'event:edit', 'edit', { problem: p.id, id: e.id })}
      </li>`;
    };
    // light dates live in the light log above, so here they only appear when they carry a note
    const listed = hasLight ? events.filter((e) => !isLight(e) || e.note) : events;
    const SHOW = 4;
    const older = listed.length - SHOW;
    const timeline = listed.length
      ? `<ol class="timeline">${listed.slice(0, SHOW).map(entry).join('')}</ol>${
          older > 0 ? `<details class="fold older"><summary><h3>${older} older ${older === 1 ? 'entry' : 'entries'}</h3></summary><ol class="timeline">${listed.slice(SHOW).map(entry).join('')}</ol></details>` : ''
        }`
      : hasLight
        ? ''
        : `<p class="meta">${live ? 'Nothing logged yet. Tap a button whenever something happens, even small things: patterns only show up once they are written down.' : 'Nothing was logged.'}</p>`;

    // background reading stays folded away until wanted
    const fold = (title, ic, body) => `<details class="fold pfold"><summary><h3>${icon(ic)}<span>${esc(title)}</span></h3></summary>${body}</details>`;
    const rel = YY.updates.related(p);
    const words = rel ? rel.terms.map((t) => (t === String(p.code || '').toLowerCase() ? p.code : t)).join(' or ') : '';
    const relBits = rel ? [rel.bulletins.length ? plural(rel.bulletins.length, 'Honda bulletin') : '', rel.complaints ? plural(rel.complaints, 'owner complaint') : ''].filter(Boolean) : [];
    const folds = [
      p.description || p.tips
        ? fold(
            'What it is',
            'info',
            `${p.description ? `<p class="prose">${U.multiline(p.description)}</p>` : ''}${p.tips ? `<div class="callout tip"><h3>${icon('bulb')}Good to know</h3><p>${U.multiline(p.tips)}</p></div>` : ''}`
          )
        : '',
      p.plan || p.watch
        ? fold(
            'My plan, and when to stop',
            'eye',
            `<div class="notes-2">
              ${p.plan ? `<div class="callout plan"><h3>${icon('eye')}My plan</h3><p>${U.multiline(p.plan)}</p></div>` : ''}
              ${p.watch ? `<div class="callout stop"><h3>${icon('alert')}Stop monitoring and repair if</h3><p>${U.multiline(p.watch)}</p></div>` : ''}
            </div>`
          )
        : '',
      relBits.length
        ? fold(
            `NHTSA has ${relBits.join(' and ')}`,
            'search',
            `<p class="meta">Mentioning ${esc(words)}, counted across all ${esc(String(YY.state.car.year))} ${esc(YY.state.car.model)}s at the last online check. Change the search words under Edit.</p>
             ${rel.bulletins.length ? `<ul class="tsbs">${rel.bulletins.map(bulletinRow).join('')}</ul>` : ''}`
          )
        : '',
    ].join('');

    return `<article class="card problem ${st.tone}" id="p-${esc(p.id)}">
      <header class="card-head">
        <div>
          <h2>${esc(p.title)}${p.code ? ` <span class="code">${esc(p.code)}</span>` : ''}</h2>
          <p class="meta">${first ? `First noticed ${esc(first)}` : 'Add when you first noticed it'}</p>
        </div>
        <div class="actions">${pill(st.label, st.tone)}${btn('Edit', 'problem:edit', { cls: 'small', icon: 'edit', data: { id: p.id } })}</div>
      </header>
      ${lightLog}
      ${stats}
      ${live ? quick : ''}
      ${timeline}
      ${folds ? `<div class="pfolds">${folds}</div>` : ''}
    </article>`;
  }

  V.problems = function (sub) {
    const s = YY.state;
    const tab = sub === 'recalls' || sub === 'updates' ? sub : 'mine';
    const active = s.problems.filter((p) => p.status !== 'resolved');
    const resolved = s.problems.filter((p) => p.status === 'resolved');
    const todo = s.recalls.filter((r) => r.status === 'unknown' || r.status === 'open').length;

    const upd = YY.updates;
    const feed = s.feed || {};
    const checked = upd.whenText();
    const model = `${esc(String(s.car.year))} ${esc(s.car.make)} ${esc(s.car.model)}`;
    const checkBtn = `<button type="button" class="btn${upd.busy ? ' busy' : ''}" data-action="updates:check"${upd.busy ? ' disabled' : ''}>${icon('refresh')}<span>${upd.busy ? 'Checking…' : 'Check for updates'}</span></button>`;
    const autoLine = `<label class="check-line"><input type="checkbox" data-change="updates:auto"${s.settings.autoCheck === false ? '' : ' checked'}><span>Check NHTSA for updates about once a week when Yip Yip is open</span></label>`;
    const checkedLine = `<p class="meta upd-line">${checked ? `Checked with NHTSA ${esc(checked)}.` : 'Not checked online yet.'} Only “${model}” is sent, never the VIN.</p>`;

    const head = pageHead('Problems', 'Your own watch list, safety recalls, and what is known about this model.', tab === 'mine' ? btn('New problem', 'problem:add', { cls: 'primary', icon: 'plus' }) : checkBtn);
    const tabs = `<nav class="tabs" aria-label="Problem views">
      <a href="#/problems" class="${tab === 'mine' ? 'active' : ''}">My problems<span class="count">${active.length || ''}</span></a>
      <a href="#/problems/recalls" class="${tab === 'recalls' ? 'active' : ''}">Recalls<span class="count">${todo || ''}</span></a>
      <a href="#/problems/updates" class="${tab === 'updates' ? 'active' : ''}">Known issues</a>
    </nav>`;

    if (tab === 'mine') {
      return `${head}${tabs}
        ${active.length ? active.map(problemCard).join('') : empty('No open problems. If something starts acting up, add it here and log what you see.')}
        ${resolved.length ? `<section class="group"><h2>Resolved <span class="count">${resolved.length}</span></h2>${resolved.map(problemCard).join('')}</section>` : ''}`;
    }

    if (tab === 'recalls') {
      const newestFirst = [...s.recalls].sort((x, y) => (x.date < y.date ? 1 : x.date > y.date ? -1 : 0));
      return `${head}${tabs}
        <section class="card">
          <header class="card-head">
            <div><h2>Safety recalls</h2><p class="meta">${s.recalls.length} campaigns cover ${esc(String(s.car.year))} ${esc(s.car.model)}s in general${todo ? `; ${todo} still to check for ${esc(s.car.nickname)}` : ''}.</p></div>
          </header>
          <p class="prose">Recall repairs are free at any Honda dealer. This list is for every ${esc(String(s.car.year))} ${esc(s.car.model)}, so the VIN lookup is what tells you which ones are open on ${esc(s.car.nickname)}. Look it up, then set each status here.</p>
          <p class="actions">
            <a class="btn small" href="https://www.nhtsa.gov/recalls" target="_blank" rel="noopener">${icon('link')}<span>NHTSA VIN lookup</span></a>
            <a class="btn small" href="https://mygarage.honda.com/s/recall-search?brand=honda" target="_blank" rel="noopener">${icon('link')}<span>Honda VIN lookup</span></a>
            ${btn('Copy VIN', 'vin:copy', { cls: 'small', icon: 'copy' })}
          </p>
          <ul class="recalls">${newestFirst
            .map((r) => {
              const st = calc.recallStatus(r.status);
              const urgent = r.urgent === 'park' ? ' ' + pill('NHTSA says: do not drive', 'bad') : r.urgent === 'outside' ? ' ' + pill('NHTSA says: park outside', 'bad') : '';
              return `<li class="${st.tone}">
                <details>
                  <summary>
                    <span class="rc-title"><strong>${esc(r.title || r.component)}${newPill(r.seen)}${urgent}</strong><span class="meta">${esc(r.campaign)}${r.hondaCode ? ` · Honda ${esc(r.hondaCode)}` : ''} · ${fmtDate(r.date, { month: 'short', year: 'numeric' })}</span></span>
                  </summary>
                  <div class="rc-body">
                    <p>${esc(r.summary)}</p>
                    ${r.remedy ? `<p><strong>Fix:</strong> ${esc(r.remedy)}</p>` : ''}
                    ${r.applies ? `<p class="meta">${esc(r.applies)}</p>` : ''}
                    ${r.source === 'nhtsa' ? `<p class="meta">Added by the online check${r.seen ? ` on ${fmtDate(r.seen)}` : ''}, in NHTSA's own words.</p>` : ''}
                    ${r.note ? `<p><strong>My note:</strong> ${U.multiline(r.note)}</p>` : ''}
                    ${btn(r.note ? 'Edit note' : 'Add a note', 'recall:note', { cls: 'small', icon: 'note', data: { id: r.id } })}
                  </div>
                </details>
                <select class="rc-status ${st.tone}" data-change="recall:status" data-id="${esc(r.id)}" aria-label="Status of recall ${esc(r.campaign)}">
                  ${YY.RECALL_STATUS.map((o) => `<option value="${o.value}"${o.value === r.status ? ' selected' : ''}>${esc(o.label)}</option>`).join('')}
                </select>
              </li>`;
            })
            .join('')}</ul>
          ${checkedLine}
        </section>
        ${autoLine}`;
    }

    /* what NHTSA knows about this model beyond recalls */
    const invs = feed.investigations || [];
    const tsbs = feed.bulletins || [];
    const investigations = invs.length
      ? `<h3 class="sub">Defect investigations <span class="count">${invs.length}</span></h3>
         <p class="meta">NHTSA looking into a possible defect. Not a recall yet, but it can become one.</p>
         <ul class="recalls">${invs
           .map(
             (i) => `<li class="${i.closed ? '' : 'warn'}">
               <details>
                 <summary><span class="rc-title"><strong>${esc(i.subject || i.id)}${newPill(i.seen)}</strong><span class="meta">${esc(i.id)} · ${esc(upd.investigationType(i.type))} · opened ${fmtDate(i.opened, { month: 'short', year: 'numeric' })}${i.component ? ` · ${esc(i.component)}` : ''}</span></span></summary>
                 <div class="rc-body"><p>${U.multiline(i.text)}</p></div>
               </details>
               ${i.closed ? pill(`Closed ${fmtDate(i.closed, { month: 'short', year: 'numeric' })}`) : pill('Open', 'warn')}
             </li>`
           )
           .join('')}</ul>`
      : '';
    const bulletins = tsbs.length
      ? `<details class="fold tsb-fold">
           <summary><h3>Honda service bulletins <span class="count">${tsbs.length}</span></h3></summary>
           <p class="meta">What Honda has told its dealers about this model: known faults, fixes and warranty extensions. A bulletin is not a free repair unless it says so.</p>
           <label class="search wide">${icon('search')}<input type="search" id="tsb-search" placeholder="Search, e.g. brake, A/C, P0741" aria-label="Search Honda bulletins"></label>
           <ul class="tsbs" id="tsb-list">${tsbs.map(bulletinRow).join('')}</ul>
           <p class="empty" id="tsb-none" hidden>No bulletins match.</p>
         </details>`
      : '';
    const cmp = feed.complaints;
    const known =
      invs.length || tsbs.length
        ? `<section class="card known">
            <header class="card-head">
              <div><h2>Known issues on the ${esc(String(s.car.year))} ${esc(s.car.model)}</h2><p class="meta">From NHTSA, for the whole model line. Some of it applies only to other trims or transmissions.</p></div>
            </header>
            ${investigations}
            ${bulletins}
            ${cmp ? `<p class="meta upd-line">${cmp.total.toLocaleString('en-US')} owner complaints are on file with NHTSA for this model${cmp.newest ? `, the newest from ${fmtDate(cmp.newest)}` : ''}.</p>` : ''}
            ${checkedLine}
          </section>`
        : empty('Nothing loaded yet. “Check for updates” brings in NHTSA’s defect investigations and Honda’s service bulletins for this model.');
    return `${head}${tabs}${known}${autoLine}`;
  };

  /* =====================================================================
     MILEAGE
     ===================================================================== */
  function niceStep(span) {
    for (const st of [100, 250, 500, 1000, 2500, 5000, 10000, 25000, 50000, 100000]) if (span / st <= 5) return st;
    return 200000;
  }

  function mileageChart(r, odo) {
    if (r.length < 2) return empty('Add a second reading and a chart of your mileage appears here.');
    const W = 720;
    const H = 250;
    const m = { l: 58, r: 18, t: 14, b: 30 };
    const today = U.today();
    const t0 = U.parse(r[0].date).getTime();
    const t1 = Math.max(U.parse(today).getTime(), U.parse(r[r.length - 1].date).getTime());
    const minM = Math.min(...r.map((x) => x.miles));
    const maxM = Math.max(odo.value || 0, ...r.map((x) => x.miles));
    const step = niceStep(Math.max(1, maxM - minM));
    const lo = Math.floor(minM / step) * step;
    const hi = Math.max(lo + step, Math.ceil(maxM / step) * step);
    const x = (t) => m.l + ((t - t0) / (t1 - t0 || 1)) * (W - m.l - m.r);
    const y = (v) => H - m.b - ((v - lo) / (hi - lo)) * (H - m.t - m.b);
    const pts = r.map((p) => [x(U.parse(p.date).getTime()), y(p.miles)]);
    const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
    const area = `${line} L${pts[pts.length - 1][0].toFixed(1)} ${H - m.b} L${pts[0][0].toFixed(1)} ${H - m.b} Z`;
    let grid = '';
    for (let v = lo; v <= hi + 1; v += step) {
      grid += `<line x1="${m.l}" x2="${W - m.r}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" class="grid"/><text x="${m.l - 8}" y="${(y(v) + 4).toFixed(1)}" text-anchor="end">${fmtMiles(v)}</text>`;
    }
    const spanDays = (t1 - t0) / 86400000;
    const fmt = spanDays > 400 ? { month: 'short', year: 'numeric' } : { month: 'short', day: 'numeric' };
    let xl = '';
    for (let i = 0; i <= 3; i++) {
      const t = t0 + ((t1 - t0) * i) / 3;
      xl += `<text x="${x(t).toFixed(1)}" y="${H - 8}" text-anchor="${i === 0 ? 'start' : i === 3 ? 'end' : 'middle'}">${new Date(t).toLocaleDateString('en-US', fmt)}</text>`;
    }
    const last = pts[pts.length - 1];
    const proj = odo.estimated ? `<line x1="${last[0].toFixed(1)}" y1="${last[1].toFixed(1)}" x2="${x(U.parse(today).getTime()).toFixed(1)}" y2="${y(odo.value).toFixed(1)}" class="proj"/><circle cx="${x(U.parse(today).getTime()).toFixed(1)}" cy="${y(odo.value).toFixed(1)}" r="5" class="proj-dot"/>` : '';
    return `<figure class="chart">
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Odometer readings over time, from ${fmtMiles(r[0].miles)} to ${fmtMiles(odo.value)} miles">
        ${grid}${xl}
        <path d="${area}" class="area"/>
        <path d="${line}" class="line"/>
        ${proj}
        ${pts.map((p, i) => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${i === pts.length - 1 ? 5 : 3.5}" class="pt"><title>${fmtDate(r[i].date)}: ${fmtMiles(r[i].miles)} mi</title></circle>`).join('')}
      </svg>
      <figcaption>${odo.estimated ? 'Solid line: real readings. Dashed: estimate up to today.' : 'Each dot is a reading.'}</figcaption>
    </figure>`;
  }

  V.mileage = function () {
    const s = YY.state;
    const r = calc.readings();
    const odo = calc.odometer();
    const perYear = odo.perDay ? odo.perDay * 365 : null;
    const head = pageHead('Mileage', `Every reading you log anywhere in Yip Yip lands here, and ${esc(s.car.nickname)}'s current mileage is estimated in between.`, btn('Add a reading', 'odo:add', { cls: 'primary', icon: 'plus' }));

    const stats = `<div class="tiles">
      <div class="tile ${odo.value == null ? 'muted' : 'info'}"><span class="tile-label">${icon('gauge')}Odometer now</span><strong class="big">${odo.value == null ? '—' : fmtMiles(odo.value)}</strong><span class="tile-note">${odo.value == null ? 'No readings yet' : odo.estimated ? `Estimated from ${fmtMiles(odo.actual)} on ${fmtDate(odo.actualDate, { month: 'short', day: 'numeric' })}` : 'From your latest reading'}</span></div>
      <div class="tile muted"><span class="tile-label">${icon('wind')}Pace</span><strong class="big">${odo.perDay ? fmtMiles(odo.perDay * 30.4) : '—'}</strong><span class="tile-note">${odo.perDay ? 'miles a month lately' : 'Needs two readings two weeks apart'}</span></div>
      <div class="tile muted"><span class="tile-label">${icon('calendar')}Per year</span><strong class="big">${perYear ? fmtMiles(perYear) : '—'}</strong><span class="tile-note">${perYear ? 'at the current pace' : 'Shown once there is a pace'}</span></div>
      <div class="tile muted"><span class="tile-label">${icon('clock')}Readings</span><strong class="big">${r.length}</strong><span class="tile-note">${r.length ? `since ${fmtDate(r[0].date, { month: 'short', year: 'numeric' })}` : 'Add the first one'}</span></div>
    </div>`;

    const rows = [...r].reverse();
    const table = rows.length
      ? `<div class="table-wrap"><table class="table">
          <thead><tr><th>Date</th><th class="num">Odometer</th><th class="num">Since previous</th><th>From</th><th></th></tr></thead>
          <tbody>${rows
            .map((x, i) => {
              const prev = rows[i + 1];
              const diff = prev ? x.miles - prev.miles : null;
              return `<tr>
                <td>${fmtDate(x.date)}</td>
                <td class="num"><b>${fmtMiles(x.miles)}</b></td>
                <td class="num ${diff != null && diff < 0 ? 'bad-text' : ''}">${diff == null ? '' : (diff >= 0 ? '+' : '') + fmtMiles(diff)}</td>
                <td>${esc(x.source)}</td>
                <td class="num">${x.kind === 'odo' ? iconBtn('Edit reading', 'odo:edit', 'edit', { id: x.id }) : ''}</td>
              </tr>`;
            })
            .join('')}</tbody>
        </table></div>`
      : empty('No readings yet. Glance at the dashboard next time you park and add the number.', btn('Add a reading', 'odo:add', { cls: 'primary', icon: 'plus' }));

    const ways = ((YY.content && YY.content.mileageOptions) || [])
      .map((o) => `<li><h3>${esc(o.title)} ${o.tag ? pill(o.tag, o.tone || 'muted') : ''}</h3><p>${esc(o.body)}</p></li>`)
      .join('');

    return `${head}${stats}
      ${card('Odometer over time', mileageChart(r, odo))}
      ${card('Readings', table)}
      ${ways ? foldCard('Ways to keep the odometer current', `<ul class="ways">${ways}</ul>`) : ''}`;
  };

  /* =====================================================================
     GAS
     ===================================================================== */
  V.gas = function () {
    const g = calc.fuel();
    const add = btn('Add a fill-up', 'fuel:add', { cls: 'primary', icon: 'plus' });
    const head = pageHead('Gas', 'What you spend at the pump, and how far a tank takes you.', add);
    if (!g.rows.length) return head + empty('No fill-ups yet. Log the total each time you fill up. Add the gallons and the odometer too, and Yip Yip works out your miles per gallon.', add);

    const whole = (n) => fmtMoney(Math.round(n)) || '$0';
    const tiles = `<div class="tiles">
      <div class="tile info"><span class="tile-label">${icon('dollar')}This month</span><strong class="big">${whole(g.thisMonth.total)}</strong><span class="tile-note">${plural(g.thisMonth.count, 'fill-up')}${g.lastMonth.total ? ` · ${whole(g.lastMonth.total)} last month` : ''}</span></div>
      <div class="tile muted"><span class="tile-label">${icon('calendar')}${esc(g.year.key)} so far</span><strong class="big">${whole(g.year.total)}</strong><span class="tile-note">${plural(g.year.count, 'fill-up')}</span></div>
      <div class="tile muted"><span class="tile-label">${icon('gauge')}Miles per gallon</span><strong class="big">${g.mpg ? g.mpg.toFixed(1) : '—'}</strong><span class="tile-note">${g.mpg ? (g.mpgRecent ? `${g.mpgRecent.toFixed(1)} over the last 3 tanks` : `from ${plural(g.tanks, 'tank')}`) : 'Needs two full tanks with gallons and odometer'}</span></div>
      <div class="tile muted"><span class="tile-label">${icon('fuel')}Price paid</span><strong class="big">${g.lastPrice ? U.fmtPrice(g.lastPrice) : '—'}</strong><span class="tile-note">${g.lastPrice ? `a gallon last time${g.perMile ? ` · about ${Math.round(g.perMile * 100)}¢ a mile` : ''}` : 'Add the gallons to see the price'}</span></div>
    </div>`;

    const max = Math.max(...g.months.map((m) => m.total));
    const chart =
      max > 0
        ? `<div class="gas-bars" role="img" aria-label="Gas spending by month: ${g.months.map((m) => `${m.label} ${whole(m.total)}`).join(', ')}">${g.months
            .map((m, i) => `<div class="gas-bar${i === g.months.length - 1 ? ' now' : ''}"><div class="gas-col" style="--h:${m.total ? Math.max(3, Math.round((m.total / max) * 82)) : 0}%"><span class="gas-val">${m.total ? whole(m.total) : ''}</span><i></i></div><span class="gas-lab">${m.label}</span></div>`)
            .join('')}</div>`
        : '';

    const item = (r) => `<li>
      <button type="button" class="hist-row" data-action="fuel:edit" data-id="${esc(r.f.id)}">
        <span class="hist-date"><b>${fmtDate(r.f.date, { month: 'short', day: 'numeric' })}</b><small>${r.miles != null ? fmtMiles(r.miles) + ' mi' : esc(r.f.date.slice(0, 4))}</small></span>
        <span class="hist-ic">${icon('fuel')}</span>
        <span class="hist-main">
          <b>${r.gallons ? `${r.gallons} gal${r.price ? ` at ${U.fmtPrice(r.price)}` : ''}` : 'Fill-up'}${r.f.full === 'no' ? ' (partial)' : ''}</b>
          <small>${[r.f.station, r.mpg ? `${r.mpg.toFixed(1)} mpg` : '', r.f.note].filter(Boolean).map(esc).join(' · ')}</small>
        </span>
        <span class="hist-cost">${fmtMoney(r.total)}</span>
      </button>
    </li>`;
    const rows = [...g.rows].reverse();
    const SHOW = 8;
    const list = `<ul class="hist">${rows.slice(0, SHOW).map(item).join('')}</ul>${
      rows.length > SHOW ? `<details class="fold older"><summary><h3>${rows.length - SHOW} earlier ${rows.length - SHOW === 1 ? 'fill-up' : 'fill-ups'}</h3></summary><ul class="hist">${rows.slice(SHOW).map(item).join('')}</ul></details>` : ''
    }`;

    return `${head}${tiles}
      ${chart ? card('Last six months', chart) : ''}
      ${card('Fill-ups', list)}
      <p class="footnote">Miles per gallon is measured from one full tank to the next, so it needs the gallons and the odometer both times. ${fmtMoney(g.all.total) ? `${fmtMoney(Math.round(g.all.total))} logged in all, over ${plural(g.all.count, 'fill-up')}.` : ''}</p>`;
  };

  /* =====================================================================
     INSURANCE & INCIDENTS
     ===================================================================== */
  V.insurance = function () {
    const s = YY.state;
    const ins = s.insurance;
    const car = s.car;
    const today = U.today();
    const has = !!(ins.company || ins.policyNumber);
    const days = ins.expires ? U.daysBetween(today, ins.expires) : null;
    const call = (label, phone, ic = 'phone') =>
      phone ? `<a class="btn call" href="${esc(U.telHref(phone))}">${icon(ic)}<span><small>${esc(label)}</small>${esc(phone)}</span></a>` : '';

    const idCard = has
      ? `<section class="ins-card">
          <header><span>${esc(ins.company || 'Insurance')}</span>${days != null ? pill(days < 0 ? 'Expired' : days <= 30 ? `Renews ${U.relDays(days)}` : 'Active', days < 0 ? 'bad' : days <= 30 ? 'warn' : 'ok') : ''}</header>
          <div class="ins-grid">
            <div><span>Policy number</span><strong class="mono">${esc(ins.policyNumber || '—')}</strong></div>
            <div><span>Named insured</span><strong>${U.multiline(String(ins.insured || '—').replace(/\s*,\s*/g, '\n'))}</strong></div>
            <div><span>Effective</span><strong>${ins.effective ? fmtDate(ins.effective) : '—'}</strong></div>
            <div><span>Expires</span><strong>${ins.expires ? fmtDate(ins.expires) : '—'}</strong></div>
            <div><span>Vehicle</span><strong>${esc(carLine(car))}</strong></div>
            <div><span>VIN</span><strong class="mono">${esc(car.vin)}</strong></div>
            ${car.plate ? `<div><span>Plate</span><strong class="mono">${esc(car.plate)}${car.plateState ? ' · ' + esc(car.plateState) : ''}</strong></div>` : ''}
            ${ins.naic ? `<div><span>NAIC number</span><strong class="mono">${esc(ins.naic)}</strong></div>` : ''}
            ${ins.agentName ? `<div><span>Agent</span><strong>${esc(ins.agentName)}</strong></div>` : ''}
          </div>
          ${ins.coverage ? `<div class="ins-cov"><span>Coverage</span><p>${U.multiline(ins.coverage)}</p></div>` : ''}
          ${ins.notes ? `<div class="ins-cov"><span>Notes</span><p>${U.multiline(ins.notes)}</p></div>` : ''}
        </section>`
      : empty(
          'Add your insurance card details once and they are here whenever you need them: policy number, who to call, what is covered.',
          btn('Add my insurance', 'insurance:edit', { cls: 'primary', icon: 'plus' })
        );

    const calls = [call('Claims', ins.claimsPhone), call('Roadside help', ins.roadsidePhone), call('Customer service', ins.servicePhone), call('Agent', ins.agentPhone), ...((YY.content && YY.content.roadside) || []).map((x) => call(x.label, x.phone))].filter(Boolean).join('');

    /* renewals: the two dates that run out */
    const due = calc.papers();
    const paperRow = (id, label) => {
      const p = due.find((x) => x.id === id);
      const tone = !p ? '' : p.status === 'overdue' ? 'bad' : p.status === 'soon' ? 'warn' : 'ok';
      return `<li class="row">
        <span class="dot ${tone}" aria-hidden="true"></span>
        <div class="row-main">
          <strong>${label}</strong>
          <span class="meta">${p ? `${p.days < 0 ? 'Ran out' : 'Until'} ${fmtDate(p.date)} · ${esc(U.relDays(p.days))}` : 'No date yet'}</span>
        </div>
        ${btn(!p ? 'Add date' : p.status === 'ok' ? 'Change' : 'Renewed', 'paper:renew', { cls: 'small', icon: p && p.status !== 'ok' ? 'check' : 'edit', data: { id } })}
      </li>`;
    };
    const renewals = card(
      'Renewal reminders',
      `<ul class="rows">${paperRow('insurance', 'Insurance')}${paperRow('registration', 'Registration')}</ul>
       <p class="meta renew-note">Home flags insurance 30 days ahead and registration 60 days ahead. For an alert even when Yip Yip is closed, put both in your calendar; it reminds you 30 and 7 days before.</p>
       <p class="actions">${btn('Add to my calendar', 'paper:calendar', { cls: 'small', icon: 'calendar' })}</p>`
    );

    const photo = (side, label) => {
      const id = side === 'front' ? ins.cardFront : ins.cardBack;
      return id
        ? `<figure class="card-photo"><img data-file-img="${esc(id)}" alt="Insurance card, ${label}"><figcaption>${label} ${iconBtn('Remove photo', 'card:remove', 'trash', { side })}</figcaption></figure>`
        : `<button type="button" class="card-photo add" data-action="card:upload" data-side="${side}">${icon('upload')}<span>Add photo of the ${label}</span></button>`;
    };

    const incidents = [...s.incidents].sort((a, b) => (a.date < b.date ? 1 : -1));
    const incList = incidents.length
      ? `<ul class="incidents">${incidents
          .map(
            (i) => `<li>
              <button type="button" class="hist-row" data-action="incident:edit" data-id="${esc(i.id)}">
                <span class="hist-date"><b>${fmtDate(i.date, { month: 'short', day: 'numeric' })}</b><small>${esc((i.date || '').slice(0, 4))}</small></span>
                <span class="hist-ic bad">${icon('shield')}</span>
                <span class="hist-main">
                  <b>${esc(i.title || i.type)}</b>
                  <small>${esc(i.type)}${i.location ? ' · ' + esc(i.location) : ''}${i.claimNumber ? ' · Claim ' + esc(i.claimNumber) : ''}${i.atFault ? ' · At fault: ' + esc(i.atFault) : ''}</small>
                  ${i.description ? `<small class="hist-notes">${esc(i.description)}</small>` : ''}
                </span>
                <span class="hist-cost">${pill(i.status || 'Open', i.status === 'Closed' ? 'ok' : 'warn')}${fmtMoney(i.cost) ? `<small>${fmtMoney(i.cost)}</small>` : ''}</span>
              </button>
            </li>`
          )
          .join('')}</ul>`
      : empty(`Nothing recorded. Collisions, break-ins, cracked windshields, tows, tickets: anything reportable goes here so ${esc(car.nickname)}'s story is complete.`);

    const steps = (YY.content && YY.content.crashChecklist) || [];
    const checklist = steps.length
      ? `<details class="card fold"><summary><h2>${icon('alert')}If something happens on the road</h2></summary><ol class="steps">${steps.map((t) => `<li>${esc(t)}</li>`).join('')}</ol></details>`
      : '';

    return `${pageHead('Insurance', 'Your card and who to call, plus a record of anything that has happened.', btn(has ? 'Edit insurance' : 'Add insurance', 'insurance:edit', { icon: 'edit' }) + `<a class="btn" href="#/glovebox">${icon('printer')}<span>Glovebox card</span></a>`)}
      <div class="cols wide-left">
        <div class="stack">
          ${idCard}
          ${calls ? `<div class="calls">${calls}</div>` : ''}
        </div>
        <div class="stack">
          ${renewals}
          ${card('Card photos', `<div class="card-photos">${photo('front', 'front')}${photo('back', 'back')}</div>`)}
        </div>
      </div>
      ${checklist}
      ${card('Incidents', incList, { actions: btn('Add an incident', 'incident:add', { cls: 'small primary', icon: 'plus' }) })}`;
  };

  /* =====================================================================
     MANUALS & RESOURCES
     ===================================================================== */
  V.manuals = function () {
    const s = YY.state;
    const groups = [];
    const order = YY.RESOURCE_GROUPS;
    for (const r of s.resources) {
      const name = r.category || 'Other';
      let g = groups.find((x) => x.name === name);
      if (!g) groups.push((g = { name, rows: [] }));
      g.rows.push(r);
    }
    groups.sort((a, b) => (order.indexOf(a.name) + 1 || 99) - (order.indexOf(b.name) + 1 || 99));

    const row = (r) => {
      const isFile = !!r.fileId;
      const main = isFile
        ? `<button type="button" class="res-link" data-action="file:open" data-id="${esc(r.fileId)}"><strong>${esc(r.title)}</strong><span class="meta">${esc(r.fileName || 'File')}${r.size ? ' · ' + U.fmtSize(r.size) : ''}</span></button>`
        : r.kind === 'phone'
          ? `<a class="res-link" href="${esc(U.telHref(r.phone))}"><strong>${esc(r.title)}</strong><span class="meta">${esc(r.phone)}</span></a>`
          : `<a class="res-link" href="${esc(r.url)}" target="_blank" rel="noopener"><strong>${esc(r.title)}</strong><span class="meta">${esc(String(r.url).replace(/^https?:\/\/(www\.)?/, '').split('/')[0])}</span></a>`;
      return `<li>
        <span class="res-ic">${icon(isFile ? 'file' : r.kind === 'phone' ? 'phone' : 'link')}</span>
        <div class="res-main">${main}${r.note ? `<p class="meta">${esc(r.note)}</p>` : ''}</div>
        ${iconBtn(`Edit ${r.title}`, 'resource:edit', 'edit', { id: r.id })}
      </li>`;
    };

    return `${pageHead('Manuals and resources', `The owner's manual, how-to guides and your own PDFs, in one place.`, btn('Add a link', 'resource:add', { icon: 'link' }) + btn('Add a PDF or photo', 'resource:file', { cls: 'primary', icon: 'upload' }))}
      ${groups.length ? groups.map((g) => card(g.name, `<ul class="resources">${g.rows.map(row).join('')}</ul>`)).join('') : empty('No resources yet.')}`;
  };

  /* =====================================================================
     MORE (the screens that do not fit in the phone's tab bar)
     ===================================================================== */
  V.more = function () {
    const links = YY.NAV.filter((n) => n.more)
      .map(
        (n) => `<li><a class="more-link" href="#/${n.id}">
          <span class="more-ic">${icon(n.icon)}</span>
          <span class="more-main"><strong>${esc(n.label())}</strong><small>${esc(n.hint)}</small></span>
          ${icon('chevron')}
        </a></li>`
      )
      .join('');
    return `${pageHead('More')}<ul class="more-list">${links}</ul>${savedNote()}`;
  };

  /* =====================================================================
     BACKUP & EXPORT
     ===================================================================== */
  V.export = function () {
    const s = YY.state;
    const server = YY.store.mode === 'server';
    const n = (k) => s[k].length;
    const exportBtn = (label, kind, count) => `<button type="button" class="export-row" data-action="export:csv" data-kind="${kind}">${icon('download')}<span><strong>${esc(label)}</strong><small>${count} ${count === 1 ? 'row' : 'rows'} · CSV for Excel, Numbers or Google Sheets</small></span></button>`;

    const cfg = YY.sync.cfg;
    const syncCard = card(
      'Online copy and sync',
      cfg
        ? `${savedNote('export')}
           <p class="prose">Kept in your private GitHub repository <code>${esc(cfg.repo)}</code>${cfg.key ? ', locked with your passphrase' : ''}. Every device you connect shares this one logbook. If the app is removed from the phone, or the phone is replaced, connecting again brings everything back.</p>
           <p class="actions">${btn('Sync now', 'sync:now', { icon: 'refresh' })}${btn('Disconnect this device', 'sync:off', { cls: 'ghost' })}</p>`
        : `<p class="prose">Keep a permanent copy of ${esc(s.car.nickname)}'s logbook in a private place online, and let the phone and the Mac share it. If the app is ever removed from the phone, or the phone is replaced, connecting again brings everything back.</p>
           <p class="actions">${btn('Turn on sync', 'sync:setup', { cls: 'primary', icon: 'refresh' })}</p>`
    );
    const online = cfg ? ` With sync on, a copy also goes to your own private GitHub repository${cfg.key ? ', scrambled with your passphrase before it leaves the device' : ''}; nowhere else.` : '';

    return `${pageHead('Backup and export', 'Your data is yours. Keep a copy safe, and take it out in a format anything can open.')}
      ${syncCard}
      <div class="cols">
        ${card(
          'Spreadsheets',
          `<div class="export-list">
            ${exportBtn('Maintenance history', 'services', n('services'))}
            ${exportBtn('Upcoming maintenance', 'upcoming', s.schedule.filter((i) => i.enabled !== false).length)}
            ${exportBtn('Problem log', 'problems', s.problems.reduce((a, p) => a + 1 + p.events.length, 0))}
            ${exportBtn('Gas fill-ups', 'fuel', n('fuel'))}
            ${exportBtn('Mileage readings', 'mileage', calc.readings().length)}
            ${exportBtn('Incidents', 'incidents', n('incidents'))}
            ${exportBtn('Recalls', 'recalls', n('recalls'))}
          </div>`
        )}
        <div class="stack">
          ${card(
            'Full backup',
            `<p class="prose">One file with everything in Yip Yip. Keep a copy somewhere safe, or use it to move ${esc(s.car.nickname)}'s log between the Mac and your phone. Restoring replaces the whole log on the device you restore to, so treat one device as the main copy.</p>
             <p class="actions">${btn('Download backup', 'export:backup', { cls: 'primary', icon: 'download' })}${btn('Backup with attachments', 'export:backup', { icon: 'download', data: { files: '1' } })}</p>
             <p class="actions">${btn('Restore from a backup', 'backup:restore', { icon: 'upload' })}</p>`
          )}
          ${card(
            'Printable report',
            `<p class="prose">A clean summary of ${esc(s.car.nickname)}'s passport, service history, problems and incidents. Handy for a mechanic, an insurer or a future buyer. Choose “Save as PDF” in the print dialog to keep a copy.</p>
             <p class="actions"><a class="btn" href="#/report">${icon('printer')}<span>Open the report</span></a></p>`
          )}
        </div>
      </div>
      ${card(
        'Where your data lives',
        `<p class="prose">${
          server
            ? `Everything is saved on this Mac in the <code>yip-yip/data</code> folder: the logbook is <code>appa.json</code>, attachments are in <code>files</code>, and a daily copy is kept in <code>backups</code> for 30 days.${cfg ? online : ' Nothing you enter is sent anywhere.'} The one thing Yip Yip looks up online is NHTSA's public list of recalls and bulletins for the ${esc(String(s.car.year))} ${esc(s.car.make)} ${esc(s.car.model)}; the VIN is not part of that request.`
            : `This copy of Yip Yip keeps everything on this device, inside the app itself. ${cfg ? online.trim() : 'Nothing you enter is uploaded. Save a backup now and then (to Files, or AirDrop it to your Mac), or turn on sync: removing the app from the home screen, or clearing website data, erases what is on the device.'}${
                s.settings.lastBackup ? ` Last backup: ${fmtDate(s.settings.lastBackup)}.` : ''
              } The one thing it looks up online is NHTSA's public list of recalls and bulletins for the ${esc(String(s.car.year))} ${esc(s.car.make)} ${esc(s.car.model)}.`
        }</p>
         <details class="danger-zone"><summary>Start over</summary>
           <p class="prose">Erases everything you have logged on this device and goes back to the starting data for ${esc(s.car.nickname)}. Download a backup first. If sync is on, this device is disconnected first, so the online copy is left alone.</p>
           <p class="actions">${btn('Erase my log and start over', 'data:reset', { cls: 'danger' })}</p>
         </details>`
      )}`;
  };

  /* =====================================================================
     GLOVEBOX CARD (one page to print or save to your phone)
     ===================================================================== */
  V.glovebox = function () {
    const s = YY.state;
    const car = s.car;
    const ins = s.insurance;
    const C = YY.content || {};
    const row = (k, v) => (v ? `<div><span>${esc(k)}</span><strong>${U.multiline(v)}</strong></div>` : '');
    const phones = [
      ['Insurance claims', ins.claimsPhone],
      ['Insurance roadside', ins.roadsidePhone],
      ['Insurance customer service', ins.servicePhone],
      [ins.agentName ? `Agent: ${ins.agentName}` : 'Agent', ins.agentPhone],
      ...(C.roadside || []).map((x) => [x.label, x.phone]),
    ].filter((x) => x[1]);
    return `<div class="report glovebox">
      <div class="report-bar no-print">
        <a class="btn" href="#/insurance">${icon('chevron', 'flip')}<span>Back</span></a>
        ${btn('Print or save as PDF', 'print', { cls: 'primary', icon: 'printer' })}
      </div>
      <p class="meta no-print">Save this as a PDF and send it to your phone (AirDrop, then “Save to Files”), or print it for the glovebox. It works with no signal.</p>
      <header class="report-head">
        <img src="assets/logo.svg" alt="" width="64" height="64">
        <div><h1>${esc(car.nickname)}: glovebox card</h1><p>${esc(carLine(car))} ${esc(car.trim || '')} · updated ${fmtDate(U.today())}</p></div>
      </header>
      <h2>Vehicle</h2>
      <div class="ins-grid">
        ${row('VIN', car.vin)}
        ${row('Plate', [car.plate, car.plateState].filter(Boolean).join(' · '))}
        ${row('Colour', car.color)}
        ${row('Tire size', (car.specs.find((x) => x.id === 'seed-sp-tire') || {}).value)}
      </div>
      <h2>Insurance</h2>
      ${
        ins.company || ins.policyNumber
          ? `<div class="ins-grid">
              ${row('Company', ins.company)}
              ${row('Policy number', ins.policyNumber)}
              ${row('NAIC number', ins.naic)}
              ${row('Named insured', ins.insured)}
              ${row('Valid', [ins.effective ? fmtDate(ins.effective) : '', ins.expires ? fmtDate(ins.expires) : ''].filter(Boolean).join(' to '))}
              ${row('Coverage', ins.coverage)}
            </div>`
          : '<p>Not filled in yet. Add your policy on the Insurance page and it appears here.</p>'
      }
      <h2>Who to call</h2>
      ${phones.length ? `<div class="ins-grid">${phones.map(([k, v]) => `<div><span>${esc(k)}</span><strong><a href="${esc(U.telHref(v))}">${esc(v)}</a></strong></div>`).join('')}</div>` : '<p>No numbers saved yet.</p>'}
      <p class="meta">Emergencies: 911.</p>
      ${(C.crashChecklist || []).length ? `<h2>If something happens</h2><ol class="steps">${C.crashChecklist.map((t) => `<li>${esc(t)}</li>`).join('')}</ol>` : ''}
    </div>`;
  };

  /* =====================================================================
     PRINTABLE REPORT
     ===================================================================== */
  V.report = function () {
    const s = YY.state;
    const car = s.car;
    const odo = calc.odometer();
    const services = [...s.services].sort((a, b) => (a.date < b.date ? 1 : -1));
    const up = calc.upcoming();
    const gas = calc.fuel();
    const tr = (cells, tag = 'td') => `<tr>${cells.map((c) => `<${tag}>${c ?? ''}</${tag}>`).join('')}</tr>`;
    return `<div class="report">
      <div class="report-bar no-print">
        <a class="btn" href="#/export">${icon('chevron', 'flip')}<span>Back</span></a>
        ${btn('Print or save as PDF', 'print', { cls: 'primary', icon: 'printer' })}
      </div>
      <header class="report-head">
        <img src="assets/logo.svg" alt="" width="64" height="64">
        <div><h1>${esc(car.nickname)}: vehicle report</h1><p>${esc(carLine(car))} ${esc(car.trim || '')} · VIN ${esc(car.vin)} · printed ${fmtDate(U.today())}</p></div>
      </header>

      <h2>Vehicle</h2>
      <table class="table">${[
        ['Odometer', odo.value == null ? 'Not recorded' : `${fmtMiles(odo.value)} mi${odo.estimated ? ` (estimated; last read ${fmtMiles(odo.actual)} on ${fmtDate(odo.actualDate)})` : ''}`],
        ['Engine', esc(car.engineShort)],
        ['Gearbox and drive', esc(car.driveShort)],
        ['Built in', esc(car.plant)],
        ['Plate', esc([car.plate, car.plateState].filter(Boolean).join(' · ') || '—')],
        ['Colour', esc(car.color || '—')],
      ]
        .map((r) => tr([`<b>${r[0]}</b>`, r[1]]))
        .join('')}</table>

      <h2>Service history (${services.length})</h2>
      ${
        services.length
          ? `<table class="table"><thead>${tr(['Date', 'Odometer', 'Service', 'Done by', 'Cost', 'Notes'], 'th')}</thead><tbody>${services
              .map((v) => tr([fmtDate(v.date), U.num(v.miles) != null ? fmtMiles(v.miles) : '', esc(v.title), v.by === 'self' ? 'Owner (DIY)' : esc(v.shop || 'Shop'), fmtMoney(v.cost), esc(v.notes)]))
              .join('')}</tbody></table>`
          : '<p>No services logged.</p>'
      }

      <h2>Upcoming maintenance</h2>
      <table class="table"><thead>${tr(['Item', 'Interval', 'Last done', 'Due', 'Status'], 'th')}</thead><tbody>${up
        .map((d) => tr([esc(d.item.title), esc(calc.intervalText(d.item)), d.last ? esc(lastText(d).replace('Last done ', '')) : '—', d.status === 'unknown' ? '—' : esc(calc.dueText(d)), STATUS_LABEL[d.status]]))
        .join('')}</tbody></table>

      ${
        gas.rows.length
          ? `<h2>Gas</h2><p>${plural(gas.all.count, 'fill-up')} logged, ${fmtMoney(Math.round(gas.all.total)) || '$0'} in all${gas.mpg ? `, averaging ${gas.mpg.toFixed(1)} miles per gallon` : ''}.</p>`
          : ''
      }

      <h2>Problems</h2>
      ${
        s.problems.length
          ? s.problems
              .map(
                (p) => `<h3>${esc(p.title)}${p.code ? ` (${esc(p.code)})` : ''}: ${esc(calc.problemStatus(p.status).label)}</h3>
                ${p.description ? `<p>${U.multiline(p.description)}</p>` : ''}
                ${p.plan ? `<p><b>Plan:</b> ${U.multiline(p.plan)}</p>` : ''}
                ${
                  p.events.length
                    ? `<table class="table"><thead>${tr(['Date', 'Odometer', 'Entry', 'Details'], 'th')}</thead><tbody>${[...p.events]
                        .sort((a, b) => (a.date < b.date ? 1 : -1))
                        .map((e) => tr([fmtDate(e.date), U.num(e.miles) != null ? fmtMiles(e.miles) : '', esc(calc.eventType(e.type).label), U.multiline(e.note)]))
                        .join('')}</tbody></table>`
                    : '<p>No log entries.</p>'
                }`
              )
              .join('')
          : '<p>None recorded.</p>'
      }

      <h2>Recalls</h2>
      <table class="table"><thead>${tr(['Campaign', 'Component', 'Status'], 'th')}</thead><tbody>${s.recalls.map((r) => tr([esc(r.campaign), esc(r.title || r.component), esc(calc.recallStatus(r.status).label)])).join('')}</tbody></table>

      <h2>Incidents (${s.incidents.length})</h2>
      ${
        s.incidents.length
          ? `<table class="table"><thead>${tr(['Date', 'Type', 'What happened', 'Claim', 'Status'], 'th')}</thead><tbody>${[...s.incidents]
              .sort((a, b) => (a.date < b.date ? 1 : -1))
              .map((i) => tr([fmtDate(i.date), esc(i.type), esc([i.title, i.description].filter(Boolean).join('. ')), esc(i.claimNumber), esc(i.status)]))
              .join('')}</tbody></table>`
          : '<p>None recorded.</p>'
      }
    </div>`;
  };
})();
