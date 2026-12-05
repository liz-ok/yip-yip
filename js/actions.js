/* Yip Yip: everything that happens when you tap a button (forms, saving, exporting). */
(function () {
  'use strict';
  const YY = window.YY;
  const U = YY.util;
  const ui = YY.ui;
  const calc = YY.calc;
  const { esc, fmtMiles, fmtDate } = U;
  const A = (YY.actions = {});
  const C = (YY.changes = {});

  const commit = (msg) => {
    YY.store.save();
    YY.render();
    if (msg) ui.toast(msg);
  };
  const byId = (list, id) => list.find((x) => x.id === id);
  const removeFrom = (list, id) => {
    const i = list.findIndex((x) => x.id === id);
    if (i >= 0) list.splice(i, 1);
    if (String(id).startsWith('seed-')) YY.state.removedSeedIds.push(id); // so it does not come back
  };
  const name = () => YY.state.car.nickname;

  /* ---------- navigation helpers ---------- */
  A.go = (d) => {
    location.hash = d.href;
  };
  A.print = () => window.print();

  A['vin:copy'] = async () => {
    const vin = YY.state.car.vin;
    try {
      await navigator.clipboard.writeText(vin);
    } catch (e) {
      const t = document.createElement('textarea');
      t.value = vin;
      document.body.appendChild(t);
      t.select();
      document.execCommand('copy');
      t.remove();
    }
    ui.toast('VIN copied');
  };

  /* ---------- odometer ---------- */
  function odoForm(entry) {
    const s = YY.state;
    const odo = calc.odometer();
    let intro = '';
    if (!entry) {
      intro =
        odo.value == null
          ? `What does ${esc(name())}'s odometer say?`
          : `Last real reading: ${fmtMiles(odo.actual)} mi on ${fmtDate(odo.actualDate)}.${odo.estimated ? ` My guess for today is about ${fmtMiles(odo.value)}.` : ''}`;
    }
    ui.form({
      title: entry ? 'Edit reading' : 'Odometer reading',
      intro,
      fields: [
        { name: 'miles', label: 'Odometer (miles)', type: 'number', step: '1', required: true, half: true },
        { name: 'date', label: 'Date', type: 'date', required: true, half: true },
        { name: 'note', label: 'Note', type: 'text', placeholder: 'Fill-up, road trip, parked at home…' },
      ],
      values: Object.assign({ date: U.today(), miles: '', note: '' }, entry),
      onSubmit(v) {
        const lower = !entry && odo.actual != null && v.miles < odo.actual && v.date >= odo.actualDate;
        if (entry) Object.assign(entry, v);
        else s.odometer.push(Object.assign({ id: YY.uid('o-') }, v));
        commit(lower ? `Saved, but ${fmtMiles(v.miles)} is lower than the last reading (${fmtMiles(odo.actual)}). Edit it under Mileage if that was a typo.` : `Odometer: ${fmtMiles(v.miles)} mi`);
      },
      onDelete: entry
        ? () => {
            removeFrom(s.odometer, entry.id);
            commit('Reading deleted');
          }
        : null,
    });
  }
  A['odo:add'] = () => odoForm(null);
  A['odo:edit'] = (d) => odoForm(byId(YY.state.odometer, d.id));

  /* ---------- gas ---------- */
  function fuelForm(entry) {
    const s = YY.state;
    const odo = calc.odometer();
    const stations = [...new Set(s.fuel.map((f) => f.station).filter(Boolean))];
    const lastStation = [...s.fuel].sort((a, b) => (a.date < b.date ? 1 : -1)).map((f) => f.station).find(Boolean) || '';
    ui.form({
      title: entry ? 'Edit fill-up' : 'Gas fill-up',
      fields: [
        { name: 'total', label: 'Total paid ($)', type: 'number', step: '0.01', required: true, half: true, keep: true },
        { name: 'gallons', label: 'Gallons', type: 'number', step: '0.001', half: true, keep: true },
        { name: 'date', label: 'Date', type: 'date', required: true, half: true, keep: true },
        { name: 'miles', label: 'Odometer', type: 'number', step: '1', half: true, keep: true, placeholder: odo.value != null ? `about ${fmtMiles(odo.value)}` : '' },
        { name: 'full', label: 'Tank', type: 'segmented', options: [{ value: 'yes', label: 'Filled up' }, { value: 'no', label: 'Partial' }], hint: 'Gallons and the odometer are optional. With both, on full tanks, Yip Yip works out your miles per gallon.' },
        { name: 'station', label: 'Station or note', type: 'text', placeholder: 'Costco, Chevron on 5th…', list: stations },
      ],
      values: Object.assign({ total: '', gallons: '', date: U.today(), miles: '', full: 'yes', station: entry ? '' : lastStation }, entry),
      onSubmit(v) {
        let id;
        if (entry) Object.assign(entry, v), (id = entry.id);
        else s.fuel.push(Object.assign({ id: (id = YY.uid('g-')) }, v));
        const row = calc.fuel().rows.find((r) => r.f.id === id);
        commit(entry ? 'Fill-up updated' : row && row.mpg ? `Logged: ${row.mpg.toFixed(1)} mpg on that tank` : 'Fill-up logged');
      },
      onDelete: entry
        ? () => {
            removeFrom(s.fuel, entry.id);
            commit('Fill-up deleted');
          }
        : null,
    });
  }
  A['fuel:add'] = () => fuelForm(null);
  A['fuel:edit'] = (d) => fuelForm(byId(YY.state.fuel, d.id));

  /* ---------- services ---------- */
  function serviceForm(svc, preset) {
    const s = YY.state;
    const odo = calc.odometer();
    const v = Object.assign({ date: U.today(), miles: '', title: '', category: 'maintenance', by: 'self', shop: '', cost: '', notes: '', scheduleIds: [] }, preset, svc);
    const shops = [...new Set(s.services.map((x) => x.shop).filter(Boolean))];
    const titles = [...new Set([...s.schedule.map((i) => i.title), ...s.services.map((x) => x.title), 'Hand wash', 'Automatic car wash', 'Wash and wax', 'Interior detail', 'Brake pads and rotors', 'New tires', 'Wheel alignment', 'Battery replacement'])];
    ui.form({
      title: svc ? 'Edit service' : v.category === 'wash' ? 'Log a car wash' : 'Log a service',
      fields: [
        { name: 'title', label: 'What was done', type: 'text', required: true, placeholder: 'Oil and filter change', list: titles },
        { name: 'date', label: 'Date', type: 'date', required: true, half: true },
        { name: 'miles', label: 'Odometer (miles)', type: 'number', step: '1', half: true, placeholder: odo.value != null ? `about ${fmtMiles(odo.value)}` : '' },
        { name: 'category', label: 'Type', type: 'select', options: YY.SERVICE_TYPES, half: true },
        { name: 'cost', label: 'Cost ($)', type: 'number', step: '0.01', half: true },
        { name: 'by', label: 'Who did it', type: 'segmented', options: [{ value: 'self', label: 'Me (DIY)' }, { value: 'shop', label: 'A shop or dealer' }] },
        { name: 'shop', label: 'Where', type: 'text', placeholder: 'Shop or dealer name, city', list: shops, showIf: { by: 'shop' } },
        { name: 'notes', label: 'Parts and notes', type: 'textarea', placeholder: 'Parts used, part numbers, torque specs, what you noticed…' },
        {
          name: 'scheduleIds',
          label: 'Resets the clock on',
          type: 'checks',
          options: s.schedule.filter((i) => i.enabled !== false).map((i) => ({ value: i.id, label: i.title })),
          hint: 'Tick every scheduled item this visit covered, so its next due date moves forward.',
        },
      ],
      values: v,
      onSubmit(vals) {
        if (vals.by === 'self') vals.shop = '';
        if (svc) Object.assign(svc, vals);
        else s.services.push(Object.assign({ id: YY.uid('s-') }, vals));
        commit(svc ? 'Service updated' : 'Logged. Nice work.');
      },
      onDelete: svc
        ? () => {
            removeFrom(s.services, svc.id);
            commit('Service deleted');
          }
        : null,
    });
  }
  A['service:add'] = (d) => {
    const item = d.schedule ? byId(YY.state.schedule, d.schedule) : null;
    serviceForm(null, item ? { title: item.title, scheduleIds: [item.id], category: item.kind === 'wash' ? 'wash' : item.category || 'maintenance' } : {});
  };
  A['service:edit'] = (d) => serviceForm(byId(YY.state.services, d.id));
  A['wash:add'] = () => {
    const wash = YY.state.schedule.find((i) => i.kind === 'wash');
    serviceForm(null, { title: 'Car wash', category: 'wash', scheduleIds: wash ? [wash.id] : [] });
  };

  /* ---------- schedule items ---------- */
  function scheduleForm(item) {
    const s = YY.state;
    const v = Object.assign({ title: '', code: '', everyMiles: '', everyN: '', unit: 'months', lastDate: '', lastMiles: '', notes: '' }, item);
    if (item) {
      v.everyN = item.everyDays || item.everyMonths || '';
      v.unit = item.everyDays ? 'days' : 'months';
    }
    ui.form({
      title: item ? 'Edit reminder' : 'New reminder',
      intro: item ? '' : 'For anything that repeats: by mileage, by time, or whichever comes first.',
      fields: [
        { name: 'title', label: 'What', type: 'text', required: true, placeholder: 'Wheel alignment check' },
        { name: 'everyMiles', label: 'Every (miles)', type: 'number', step: '1', half: true, placeholder: 'e.g. 7500' },
        { name: 'code', label: 'Label', type: 'text', half: true, placeholder: 'e.g. Minder A' },
        { name: 'everyN', label: 'Or every', type: 'number', step: '1', half: true, placeholder: 'e.g. 12' },
        { name: 'unit', label: 'Unit', type: 'select', half: true, options: [{ value: 'months', label: 'months' }, { value: 'days', label: 'days' }] },
        { name: 'lastDate', label: 'Last done on', type: 'date', half: true },
        { name: 'lastMiles', label: 'Last done at (miles)', type: 'number', step: '1', half: true, hint: 'Only if it was done before you started logging. Services you log here count automatically.' },
        { name: 'notes', label: 'Notes', type: 'textarea', placeholder: 'Parts, specs, things to remember' },
      ],
      values: v,
      onSubmit(vals) {
        const out = { title: vals.title, code: vals.code, everyMiles: vals.everyMiles, everyMonths: vals.unit === 'months' ? vals.everyN : '', everyDays: vals.unit === 'days' ? vals.everyN : '', lastDate: vals.lastDate, lastMiles: vals.lastMiles, notes: vals.notes };
        if (item) Object.assign(item, out);
        else s.schedule.push(Object.assign({ id: YY.uid('m-'), enabled: true }, out));
        commit(item ? 'Reminder updated' : 'Reminder added');
      },
      onDelete: item
        ? () => {
            removeFrom(s.schedule, item.id);
            commit('Reminder removed');
          }
        : null,
      deleteLabel: 'Remove',
    });
  }
  A['schedule:add'] = () => scheduleForm(null);
  A['schedule:edit'] = (d) => scheduleForm(byId(YY.state.schedule, d.id));

  /* ---------- problems ---------- */
  function problemForm(p) {
    const s = YY.state;
    ui.form({
      title: p ? 'Edit problem' : 'New problem',
      fields: [
        { name: 'title', label: 'Problem', type: 'text', required: true, placeholder: 'Rattle from the rear hatch' },
        { name: 'code', label: 'Trouble code', type: 'text', half: true, placeholder: 'e.g. P0741' },
        { name: 'status', label: 'Status', type: 'select', half: true, options: YY.PROBLEM_STATUS },
        { name: 'firstNoticed', label: 'First noticed', type: 'date', half: true },
        { name: 'firstMiles', label: 'At (miles)', type: 'number', step: '1', half: true },
        { name: 'description', label: 'What is going on', type: 'textarea', rows: 4 },
        { name: 'plan', label: 'My plan', type: 'textarea', placeholder: 'Repair, monitor, wait for a part…' },
        { name: 'tips', label: 'Good to know', type: 'textarea', rows: 4, placeholder: 'Bulletins, warranty, quotes, part numbers' },
        { name: 'watch', label: 'Stop monitoring and repair if', type: 'textarea', rows: 4, placeholder: 'The signs that mean it is getting worse' },
        { name: 'keywords', label: 'Search words for online updates', type: 'text', placeholder: 'e.g. torque converter', hint: 'Separate with commas. Used with the trouble code to find matching Honda bulletins and owner complaints.' },
      ],
      values: Object.assign({ title: '', code: '', status: 'monitoring', firstNoticed: '', firstMiles: '', description: '', plan: '', tips: '', watch: '', keywords: '' }, p),
      onSubmit(v) {
        if (p) Object.assign(p, v);
        else s.problems.push(Object.assign({ id: YY.uid('p-'), events: [] }, v));
        commit(p ? 'Problem updated' : 'Problem added. Log what you see as it happens.');
      },
      onDelete: p
        ? () => {
            removeFrom(s.problems, p.id);
            commit('Problem deleted');
          }
        : null,
    });
  }
  A['problem:add'] = () => problemForm(null);
  A['problem:edit'] = (d) => problemForm(byId(YY.state.problems, d.id));

  function eventForm(problemId, ev, preset) {
    const s = YY.state;
    const open = s.problems.filter((p) => p.status !== 'resolved');
    const p = byId(s.problems, problemId) || open[0] || s.problems[0];
    if (!p) return problemForm(null);
    const odo = calc.odometer();
    // "the light came on" needs only a date, so that form is kept to the bare minimum
    const light = !ev && preset && preset.light ? preset.type : '';
    const fields = [];
    const pick = !ev && !problemId && open.length > 1;
    if (pick) fields.push({ name: 'problemId', label: 'Which problem', type: 'select', options: open.map((x) => ({ value: x.id, label: x.title + (x.code ? ` (${x.code})` : '') })) });
    if (!light) fields.push({ name: 'type', label: 'What happened', type: 'select', options: YY.EVENT_TYPES });
    fields.push(
      { name: 'date', label: light ? (light === 'light_off' ? 'Went off on' : 'Came on') : 'Date', type: 'date', required: true, half: true, keep: !!light },
      { name: 'miles', label: light ? 'Odometer' : 'Odometer (miles)', type: 'number', step: '1', half: true, keep: !!light, placeholder: odo.value != null ? `about ${fmtMiles(odo.value)}` : '' },
      light
        ? { name: 'note', label: 'Note', type: 'textarea', rows: 2, placeholder: 'Optional: what you were doing, anything you noticed' }
        : { name: 'note', label: 'Details', type: 'textarea', rows: 4, placeholder: 'Speed, weather, engine warm or cold, what it felt like, what you did…' }
    );
    const what = p.code || p.title;
    const lightTitle = light === 'light_off' ? 'Light went off' : 'Light came on';
    ui.form({
      title: ev ? 'Edit entry' : light ? (pick ? lightTitle : `${what}: ${lightTitle.toLowerCase()}`) : `${what}: new entry`,
      intro: light === 'light_on' ? 'Adds a date to this problem’s light log. Change the date if it was not today.' : '',
      focus: light ? 'save' : '',
      fields,
      values: Object.assign({ problemId: p.id, type: 'light_on', date: U.today(), miles: '', note: '' }, preset && preset.type ? { type: preset.type } : null, ev),
      onSubmit(v) {
        const target = byId(s.problems, v.problemId) || p;
        delete v.problemId;
        if (light) v.type = light;
        if (ev) Object.assign(ev, v);
        else target.events.push(Object.assign({ id: YY.uid('e-') }, v));
        commit(ev ? 'Entry updated' : light === 'light_on' ? `Light logged for ${fmtDate(v.date, { month: 'short', day: 'numeric' })}` : 'Logged');
      },
      onDelete: ev
        ? () => {
            removeFrom(p.events, ev.id);
            commit('Entry deleted');
          }
        : null,
    });
  }
  A['event:add'] = (d) => eventForm(d.problem, null, d.type ? { type: d.type } : {});
  A['light:add'] = (d) => eventForm(d.problem, null, { type: d.type === 'light_off' ? 'light_off' : 'light_on', light: true });
  A['event:edit'] = (d) => {
    const p = byId(YY.state.problems, d.problem);
    if (p) eventForm(p.id, byId(p.events, d.id));
  };

  /* ---------- recalls ---------- */
  C['recall:status'] = (d, value) => {
    const r = byId(YY.state.recalls, d.id);
    if (!r) return;
    r.status = value;
    commit();
  };
  A['recall:note'] = (d) => {
    const r = byId(YY.state.recalls, d.id);
    if (!r) return;
    ui.form({
      title: `Recall ${r.campaign}`,
      fields: [
        { name: 'status', label: 'Status', type: 'select', options: YY.RECALL_STATUS },
        { name: 'note', label: 'My note', type: 'textarea', rows: 4, placeholder: 'Date done, which dealer, repair order number…' },
      ],
      values: r,
      onSubmit(v) {
        Object.assign(r, v);
        commit('Recall updated');
      },
    });
  };

  /* ---------- online updates (NHTSA) ---------- */
  A['updates:check'] = async () => {
    const upd = YY.updates;
    if (upd.busy) return ui.toast('Already checking…');
    if (navigator.onLine === false) return ui.toast('You appear to be offline. Try again when connected.', 'bad');
    const pending = upd.check();
    YY.render(); // shows "Checking…"
    const res = await pending;
    YY.render();
    if (res) ui.toast(upd.resultText(res));
    else ui.toast('Could not reach NHTSA just now. Nothing was changed. Try again later.', 'bad');
  };
  A['updates:seen'] = () => {
    if (YY.state.feed) delete YY.state.feed.news;
    commit();
  };
  A['updates:doc'] = (d) => YY.updates.openDoc(d.id);
  C['updates:auto'] = (d, value, el) => {
    YY.state.settings.autoCheck = el.checked;
    commit(el.checked ? 'Automatic checks are on' : 'Automatic checks are off');
  };

  /* ---------- car details, specs, story ---------- */
  A['car:edit'] = () => {
    const car = YY.state.car;
    ui.form({
      title: `${car.nickname}'s details`,
      fields: [
        { name: 'nickname', label: 'Nickname', type: 'text', required: true, half: true },
        { name: 'color', label: 'Exterior colour', type: 'text', half: true },
        { name: 'plate', label: 'Licence plate', type: 'text', half: true },
        { name: 'plateState', label: 'State', type: 'text', half: true, placeholder: 'CA' },
        { name: 'interior', label: 'Interior', type: 'text', half: true, placeholder: 'Gray leather' },
        { name: 'registrationDue', label: 'Registration renews', type: 'date', half: true },
        { name: 'purchaseDate', label: 'Bought on', type: 'date', half: true },
        { name: 'purchaseMiles', label: 'Odometer when bought', type: 'number', step: '1', half: true },
        { name: 'inServiceDate', label: 'First sold new on', type: 'date', hint: 'The original in-service date. A Honda dealer can read it from the VIN. It sets the clock for age-based items and for warranty extensions.' },
        { name: 'tireModel', label: 'Tires on the car now', type: 'text', placeholder: 'Brand and model' },
        { name: 'tireDate', label: 'Tires fitted on', type: 'date', half: true },
        { name: 'tireMiles', label: 'Fitted at (miles)', type: 'number', step: '1', half: true },
        { name: 'notes', label: 'Notes', type: 'textarea' },
      ],
      values: car,
      onSubmit(v) {
        Object.assign(car, v);
        commit('Details saved');
      },
    });
  };

  function specForm(spec) {
    const car = YY.state.car;
    const groups = [...new Set(car.specs.map((x) => x.group))];
    ui.form({
      title: spec ? 'Edit spec' : 'Add a spec',
      fields: [
        { name: 'label', label: 'Name', type: 'text', required: true, placeholder: 'Rear wiper blade' },
        { name: 'value', label: 'Value', type: 'textarea', rows: 2, required: true },
        { name: 'group', label: 'Section', type: 'text', required: true, list: groups },
        { name: 'note', label: 'Note', type: 'text' },
      ],
      values: Object.assign({ label: '', value: '', group: groups[groups.length - 1] || 'My notes', note: '' }, spec),
      onSubmit(v) {
        if (spec) Object.assign(spec, v);
        else car.specs.push(Object.assign({ id: YY.uid('sp-') }, v));
        commit('Saved');
      },
      onDelete: spec
        ? () => {
            removeFrom(car.specs, spec.id);
            commit('Removed');
          }
        : null,
      deleteLabel: 'Remove',
    });
  }
  A['spec:add'] = () => specForm(null);
  A['spec:edit'] = (d) => specForm(byId(YY.state.car.specs, d.id));

  function storyForm(item) {
    const car = YY.state.car;
    ui.form({
      title: item ? 'Edit checkpoint' : 'Add a checkpoint',
      intro: item ? '' : `A milestone in ${esc(car.nickname)}'s life: a change of owner, a move, a big trip, a round number on the odometer.`,
      fields: [
        { name: 'title', label: 'What happened', type: 'text', required: true },
        { name: 'date', label: 'Date', type: 'date', half: true, required: true },
        { name: 'miles', label: 'Odometer (miles)', type: 'number', step: '1', half: true },
        { name: 'note', label: 'Details', type: 'textarea', rows: 4 },
        { name: 'source', label: 'Source', type: 'text', placeholder: 'Where this is known from' },
      ],
      values: Object.assign({ title: '', date: U.today(), miles: '', note: '', source: '' }, item),
      onSubmit(v) {
        v.when = '';
        if (item) Object.assign(item, v);
        else car.story.push(Object.assign({ id: YY.uid('st-') }, v));
        commit('Saved');
      },
      onDelete: item
        ? () => {
            removeFrom(car.story, item.id);
            commit('Removed');
          }
        : null,
      deleteLabel: 'Remove',
    });
  }
  A['story:add'] = () => storyForm(null);
  A['story:edit'] = (d) => storyForm(byId(YY.state.car.story, d.id));

  /* ---------- insurance ---------- */
  A['insurance:edit'] = () => {
    const ins = YY.state.insurance;
    ui.form({
      title: 'Insurance',
      fields: [
        { name: 'company', label: 'Insurance company', type: 'text', required: true },
        { name: 'policyNumber', label: 'Policy number', type: 'text', half: true },
        { name: 'naic', label: 'NAIC number', type: 'text', half: true, placeholder: 'On the card, if shown' },
        { name: 'insured', label: 'Named insured', type: 'text' },
        { name: 'effective', label: 'Effective from', type: 'date', half: true },
        { name: 'expires', label: 'Expires', type: 'date', half: true },
        { name: 'claimsPhone', label: 'Claims phone', type: 'tel', half: true },
        { name: 'roadsidePhone', label: 'Roadside phone', type: 'tel', half: true },
        { name: 'servicePhone', label: 'Customer service phone', type: 'tel', half: true },
        { name: 'agentName', label: 'Agent', type: 'text', half: true },
        { name: 'agentPhone', label: 'Agent phone', type: 'tel', half: true },
        { name: 'coverage', label: 'Coverage', type: 'textarea', rows: 4, placeholder: 'Liability limits, collision and comprehensive deductibles, rental, roadside…' },
        { name: 'notes', label: 'Notes', type: 'textarea', placeholder: 'App login hint, where the paper card is…' },
      ],
      values: ins,
      onSubmit(v) {
        Object.assign(ins, v);
        commit('Insurance saved');
      },
    });
  };

  /* ---------- renewals: insurance and registration ---------- */
  A['paper:renew'] = (d) => {
    const s = YY.state;
    const today = U.today();
    if (d.id === 'registration') {
      const old = s.car.registrationDue;
      const due = old && U.daysBetween(today, old) <= 75; // close enough that "renewed" means the next year
      return ui.form({
        title: old ? (due ? 'Registration renewed' : 'Registration date') : 'Registration date',
        intro: due ? `It was due ${esc(fmtDate(old))}. The new date is on the registration card or sticker.` : 'The date it runs out, from the registration card or the sticker on the plate.',
        fields: [{ name: 'registrationDue', label: 'Registered until', type: 'date', required: true }],
        values: { registrationDue: due ? U.addMonths(old, 12) : old || '' },
        focus: due ? 'save' : '',
        onSubmit(v) {
          s.car.registrationDue = v.registrationDue;
          commit(`Registration: until ${fmtDate(v.registrationDue)}`);
        },
      });
    }
    const ins = s.insurance;
    const due = ins.expires && U.daysBetween(today, ins.expires) <= 45;
    // a renewed policy usually runs for the same length again, starting the day the old one ends
    const term = ins.effective && ins.expires ? Math.max(1, Math.round(U.daysBetween(ins.effective, ins.expires) / 30.4)) : 6;
    ui.form({
      title: due ? 'Insurance renewed' : 'Insurance dates',
      intro: due ? `The current period ends ${esc(fmtDate(ins.expires))}. Check the new dates against the new card.` : 'The policy period, from your insurance card.',
      fields: [
        { name: 'effective', label: 'Effective from', type: 'date', half: true, keep: true },
        { name: 'expires', label: 'Expires', type: 'date', half: true, keep: true, required: true },
        { name: 'policyNumber', label: 'Policy number', type: 'text', hint: 'Usually stays the same at renewal.' },
      ],
      values: due ? { effective: ins.expires, expires: U.addMonths(ins.expires, term), policyNumber: ins.policyNumber } : ins,
      focus: due ? 'save' : '',
      onSubmit(v) {
        Object.assign(ins, v);
        commit(`Insurance: until ${fmtDate(v.expires)}`);
      },
    });
  };

  /** A calendar file with an all-day event on each renewal date and alerts 30 and 7 days before, at 9 in the morning. */
  A['paper:calendar'] = async () => {
    const papers = calc.papers().filter((p) => p.days >= 0);
    if (!papers.length) return ui.toast('Add the dates first, then they can go in your calendar.');
    const txt = (v) => String(v).replace(/\\/g, '\\\\').replace(/([,;])/g, '\\$1').replace(/\n/g, '\\n');
    const day = (v) => v.replace(/-/g, '');
    const now = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Yip Yip//Car logbook//EN', 'CALSCALE:GREGORIAN'];
    for (const p of papers) {
      const title = `${name()}: ${p.id === 'insurance' ? 'car insurance runs out' : 'registration runs out'}`;
      lines.push('BEGIN:VEVENT', `UID:yipyip-${p.id}-${p.date}@yip-yip`, `DTSTAMP:${now}`, `DTSTART;VALUE=DATE:${day(p.date)}`, `DTEND;VALUE=DATE:${day(U.addDays(p.date, 1))}`, `SUMMARY:${txt(title)}`, `DESCRIPTION:${txt('Renew before this date. The details are in Yip Yip.')}`, 'TRANSP:TRANSPARENT');
      for (const before of [30, 7]) if (p.days > before) lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${txt(title)}`, `TRIGGER:-P${before - 1}DT15H`, 'END:VALARM');
      lines.push('END:VEVENT');
    }
    lines.push('END:VCALENDAR');
    const how = await U.download(`${slug()}-renewals.ics`, lines.join('\r\n') + '\r\n', 'text/calendar');
    if (how === 'downloaded') ui.toast('Downloaded. Open the file and Calendar offers to add the reminders.');
  };

  A['card:upload'] = async (d) => {
    const file = await ui.pickFile('image/*');
    if (!file) return;
    if (!file.type.startsWith('image/')) return ui.toast('Please choose a photo (JPG, PNG or HEIC).', 'bad');
    const ins = YY.state.insurance;
    const key = d.side === 'front' ? 'cardFront' : 'cardBack';
    const id = YY.uid('f-');
    try {
      await YY.files.put(id, file);
      if (ins[key]) YY.files.del(ins[key]);
      ins[key] = id;
      commit('Card photo saved');
    } catch (e) {
      ui.toast('That photo could not be saved. ' + e.message, 'bad');
    }
  };
  A['card:remove'] = (d) => {
    const ins = YY.state.insurance;
    const key = d.side === 'front' ? 'cardFront' : 'cardBack';
    if (ins[key]) YY.files.del(ins[key]);
    ins[key] = '';
    commit('Photo removed');
  };

  /* ---------- incidents ---------- */
  function incidentForm(inc) {
    const s = YY.state;
    ui.form({
      title: inc ? 'Edit incident' : 'New incident',
      fields: [
        { name: 'title', label: 'What happened', type: 'text', required: true, placeholder: 'Rear-ended at a stop light' },
        { name: 'type', label: 'Type', type: 'select', options: YY.INCIDENT_TYPES, half: true },
        { name: 'date', label: 'Date', type: 'date', required: true, half: true },
        { name: 'location', label: 'Where', type: 'text', half: true },
        { name: 'miles', label: 'Odometer (miles)', type: 'number', step: '1', half: true },
        { name: 'description', label: 'Details', type: 'textarea', rows: 4, placeholder: 'What happened, damage, injuries, weather, who was driving…' },
        { name: 'otherParty', label: 'Other party', type: 'textarea', rows: 2, placeholder: 'Name, phone, plate, their insurer and policy number' },
        { name: 'policeReport', label: 'Police report number', type: 'text', half: true },
        { name: 'claimNumber', label: 'Claim number', type: 'text', half: true },
        { name: 'atFault', label: 'At fault', type: 'select', half: true, options: ['', 'No', 'Yes', 'Shared', 'Not applicable'] },
        { name: 'cost', label: 'Out of pocket ($)', type: 'number', step: '0.01', half: true },
        { name: 'status', label: 'Status', type: 'segmented', options: [{ value: 'Open', label: 'Open' }, { value: 'Closed', label: 'Closed' }] },
      ],
      values: Object.assign({ title: '', type: YY.INCIDENT_TYPES[0], date: U.today(), location: '', miles: '', description: '', otherParty: '', policeReport: '', claimNumber: '', atFault: '', cost: '', status: 'Open' }, inc),
      onSubmit(v) {
        if (inc) Object.assign(inc, v);
        else s.incidents.push(Object.assign({ id: YY.uid('i-') }, v));
        commit(inc ? 'Incident updated' : 'Incident recorded');
      },
      onDelete: inc
        ? () => {
            removeFrom(s.incidents, inc.id);
            commit('Incident deleted');
          }
        : null,
    });
  }
  A['incident:add'] = () => incidentForm(null);
  A['incident:edit'] = (d) => incidentForm(byId(YY.state.incidents, d.id));

  /* ---------- manuals and files ---------- */
  function resourceForm(res) {
    const s = YY.state;
    const groups = [...new Set([...YY.RESOURCE_GROUPS, ...s.resources.map((r) => r.category).filter(Boolean)])];
    const isFile = !!(res && res.fileId);
    const fields = [{ name: 'title', label: 'Title', type: 'text', required: true }];
    if (!isFile) fields.push({ name: 'url', label: 'Link', type: 'url', required: true, placeholder: 'https://…' });
    fields.push({ name: 'category', label: 'Section', type: 'select', options: groups }, { name: 'note', label: 'Note', type: 'text', placeholder: 'Why it is useful' });
    ui.form({
      title: res ? 'Edit resource' : 'Add a link',
      fields,
      values: Object.assign({ title: '', url: '', category: 'How-to guides', note: '' }, res),
      onSubmit(v) {
        if (res) Object.assign(res, v);
        else s.resources.push(Object.assign({ id: YY.uid('r-') }, v));
        commit('Saved');
      },
      onDelete: res
        ? () => {
            if (res.fileId) YY.files.del(res.fileId);
            removeFrom(s.resources, res.id);
            commit('Removed');
          }
        : null,
      deleteLabel: 'Remove',
    });
  }
  A['resource:add'] = () => resourceForm(null);
  A['resource:edit'] = (d) => resourceForm(byId(YY.state.resources, d.id));
  A['resource:file'] = async () => {
    const file = await ui.pickFile('application/pdf,image/*');
    if (!file) return;
    if (file.size > 40 * 1024 * 1024) return ui.toast('That file is over 40 MB. Try a smaller copy.', 'bad');
    const id = YY.uid('f-');
    try {
      await YY.files.put(id, file);
      YY.state.resources.push({ id: YY.uid('r-'), title: file.name.replace(/\.[^.]+$/, ''), fileId: id, fileName: file.name, size: file.size, category: 'My files', note: '' });
      commit(`Added “${file.name}” to My files`);
    } catch (e) {
      ui.toast('That file could not be saved. ' + e.message, 'bad');
    }
  };
  A['file:open'] = async (d) => {
    if (YY.store.mode === 'server') return window.open('api/files/' + d.id, '_blank', 'noopener');
    const w = window.open('', '_blank'); // opened now, while the tap still counts as a user action
    const url = await YY.files.url(d.id);
    if (url && w) w.location = url;
    else {
      if (w) w.close();
      ui.toast('That file is missing from this browser.', 'bad');
    }
  };

  /* ---------- export, backup, restore ---------- */
  const stamp = () => U.today();
  const slug = () => (name() || 'car').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  A['export:csv'] = async (d) => {
    const fn = YY.exporters[d.kind];
    if (!fn) return;
    const how = await U.download(`${slug()}-${d.kind}-${stamp()}.csv`, fn(), 'text/csv;charset=utf-8');
    if (how === 'downloaded') ui.toast('Downloaded');
  };
  A['export:backup'] = async (d) => {
    ui.toast('Packing the backup…');
    const text = await YY.exporters.backup(!!d.files);
    const how = await U.download(`${slug()}-backup-${stamp()}.json`, text, 'application/json');
    if (how === 'downloaded') ui.toast('Backup downloaded');
    if (how !== 'cancelled') {
      YY.state.settings.lastBackup = U.today();
      YY.store.save();
    }
  };
  A['hint:hide'] = () => {
    YY.state.settings.hideRestoreHint = true;
    commit();
  };
  A['backup:restore'] = async () => {
    const file = await ui.pickFile('.json,application/json');
    if (!file) return;
    const text = await file.text();
    ui.form({
      title: 'Restore this backup?',
      intro: `Everything currently in Yip Yip will be replaced with the contents of <strong>${esc(file.name)}</strong>.`,
      fields: [],
      submitLabel: 'Replace my log',
      async onSubmit() {
        try {
          YY.sync.forget(); // so the next sync combines with the online copy instead of deleting what this backup lacks
          await YY.exporters.restore(text);
          YY.state.settings.lastBackup = U.today(); // this device now matches a backup that exists
          YY.store.save();
          YY.render();
          ui.toast('Backup restored');
        } catch (e) {
          ui.toast(e.message || 'That file could not be read.', 'bad');
        }
      },
    });
  };
  /* ---------- online copy and sync ---------- */
  A['sync:setup'] = () => {
    const repo = YY.sync.REPO_NAME;
    ui.form({
      title: 'Turn on sync',
      intro: `1. Open <a href="${esc(YY.sync.KEY_URL)}" target="_blank" rel="noopener">GitHub’s access key page</a> and sign in.<br>
        2. Under <strong>Repository access</strong> choose <strong>Only select repositories</strong> and pick <strong>${esc(repo)}</strong>. The rest is filled in already.<br>
        3. Tap <strong>Generate token</strong>, copy the key, and paste it below.<br><br>
        Use the same key on your other device, or make another one the same way.
        <span id="sync-err" class="form-error" role="alert" hidden></span>`,
      fields: [
        { name: 'token', label: 'Access key', type: 'password', required: true, placeholder: 'github_pat_…', hint: 'Stays on this device. It is never part of the logbook or a backup.' },
        {
          name: 'pass',
          label: 'Passphrase (optional)',
          type: 'password',
          hint: 'Scrambles the online copy so only devices with this passphrase can read it. Use the same one on every device. If you forget it, a new device cannot open the online copy.',
        },
      ],
      submitLabel: 'Connect',
      onSubmit(v) {
        const dlg = document.getElementById('dlg');
        const go = dlg.querySelector('button[type="submit"]');
        const err = dlg.querySelector('#sync-err');
        go.disabled = true;
        go.textContent = 'Connecting…';
        err.hidden = true;
        YY.sync
          .connect(v)
          .then(() => {
            dlg.close();
            YY.render();
            ui.toast('Sync is on');
          })
          .catch((e) => {
            err.textContent = e.message || 'That did not work. Check the key and try again.';
            err.hidden = false;
            go.disabled = false;
            go.textContent = 'Connect';
          });
        return false; // keep the form open until GitHub has answered
      },
    });
  };
  A['sync:now'] = async () => {
    await YY.sync.run();
    const st = YY.sync.status();
    if (st.state === 'ok') ui.toast('Synced');
    else if (st.state !== 'busy') ui.toast(st.text, st.state === 'error' ? 'bad' : '');
  };
  A['sync:off'] = () => {
    ui.form({
      title: 'Disconnect this device?',
      intro: 'The logbook stays on this device, and the online copy stays where it is. This device just stops syncing until you connect it again.',
      fields: [],
      submitLabel: 'Disconnect',
      onSubmit() {
        YY.sync.disconnect();
        YY.render();
        ui.toast('Disconnected');
      },
    });
  };

  A['data:reset'] = () => {
    ui.form({
      title: 'Erase everything?',
      intro: `This removes every service, problem entry, reading, incident and insurance detail you have added, and goes back to ${esc(name())}'s starting data. It cannot be undone.`,
      fields: [],
      submitLabel: 'Erase and start over',
      onSubmit() {
        YY.sync.disconnect(); // starting over here must not empty the online copy
        YY.store.reset();
        location.hash = '#/dashboard';
        YY.render();
        ui.toast('Started over');
      },
    });
  };
})();
