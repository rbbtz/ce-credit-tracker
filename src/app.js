/* The page. All text goes in through textContent, because names can come from a public server. */
(function () {
  const { RULES, TOPICS, PRACTITIONERS, STATUS, ORDER, buildRoster, evaluate, nextStep, addDays, hours, search, toBundle, toCsv } = window.CE;
  const KEY = 'ce-credit-tracker-v2';
  const $ = (id) => document.getElementById(id);

  function localToday() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  const today = localToday();
  const fresh = () => buildRoster(PRACTITIONERS, today, addDays);

  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY));
      if (Array.isArray(saved) && saved.length && saved.every((c) => RULES[c.license] && Array.isArray(c.credits))) return saved;
    } catch (e) { /* storage blocked or unreadable: use the sample data */ }
    return fresh();
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(roster)); } catch (e) { /* changes last until the page closes */ } }

  let roster = load();
  let filter = 'all';
  let selected = null;

  function el(tag, props, ...children) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (v === undefined || v === null || v === false) continue;
      if (k === 'on') for (const [type, fn] of Object.entries(v)) node.addEventListener(type, fn);
      else if (k === 'text') node.textContent = v;
      else node.setAttribute(k, v === true ? '' : v);
    }
    node.append(...children.filter((c) => c !== null && c !== undefined && c !== false));
    return node;
  }
  const niceDate = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  const dueText = (n) => n < 0 ? `${-n} ${n === -1 ? 'day' : 'days'} past renewal` : n === 0 ? 'Renews today' : `Renews in ${n} ${n === 1 ? 'day' : 'days'}`;

  function track(earned, required, expected) {
    const share = required ? Math.min(100, (earned / required) * 100) : 100;
    const bar = el('i'); bar.style.width = `${share}%`;
    const t = el('span', { class: 'track', 'aria-hidden': 'true' }, bar);
    if (expected !== undefined && required) { const tick = el('u'); tick.style.left = `${Math.min(99.5, (expected / required) * 100)}%`; t.append(tick); }
    return t;
  }

  const evaluated = () => roster.map((c) => ({ c, rule: RULES[c.license], r: evaluate(RULES[c.license], c, c.credits, today) }))
    .sort((a, b) => ORDER.indexOf(a.r.status) - ORDER.indexOf(b.r.status) || a.r.daysLeft - b.r.daysLeft);

  function render() {
    const all = evaluated();
    if (!all.some((x) => x.c.id === selected)) selected = all[0].c.id;

    const needs = all.filter((x) => ['overdue', 'risk', 'topic', 'behind'].includes(x.r.status)).length;
    $('headline').textContent = needs
      ? `${needs} of ${all.length} clinicians need attention to keep their licenses current`
      : `All ${all.length} clinicians are ready or on pace to renew`;

    const present = ORDER.filter((s) => all.some((x) => x.r.status === s));
    if (filter !== 'all' && !present.includes(filter)) filter = 'all';
    $('filters').replaceChildren(...['all', ...present].map((s) => el('button', {
      type: 'button', 'aria-pressed': String(filter === s), 'data-filter': s,
      text: s === 'all' ? `All ${all.length}` : `${STATUS[s]} ${all.filter((x) => x.r.status === s).length}`,
      on: { click: () => { filter = s; render(); document.querySelector(`[data-filter="${s}"]`).focus(); } }
    })));

    $('rows').replaceChildren(...all.filter((x) => filter === 'all' || x.r.status === filter).map(({ c, rule, r }) => el('li', {},
      el('button', { type: 'button', class: 'row', 'aria-pressed': String(c.id === selected), 'data-id': c.id, on: { click: () => choose(c.id) } },
        el('b', { text: c.name }), el('span', { class: `status s-${r.status}`, text: STATUS[r.status] }),
        el('span', { class: 'lic', text: rule.label }), el('span', { class: 'due', text: dueText(r.daysLeft) }),
        r.total.required ? track(r.total.earned, r.total.required, r.expected) : null,
        el('span', { class: 'need', text: r.total.required ? `${r.total.earned} of ${hours(r.total.required)}. ${nextStep(r)}.` : `Exempt from the hour total this period. ${nextStep(r)}.` })))));

    renderDetail(all.find((x) => x.c.id === selected));
  }

  function choose(id) {
    selected = id; render();
    if (window.matchMedia('(max-width: 860px)').matches) $('detail').focus();
    else document.querySelector(`[data-id="${CSS.escape(id)}"]`)?.focus({ preventScroll: true });
  }

  function requirement(label, earned, required, missing, note, expected) {
    return el('div', { class: 'req' },
      el('div', { class: 'top' }, el('span', { text: label }), el('span', { class: missing ? 'short' : 'met', text: missing ? `${earned} of ${required}, ${missing} short` : `${earned} of ${required}, met` })),
      track(earned, required, expected), note ? el('p', { text: note }) : null);
  }

  function renderDetail({ c, rule, r }) {
    const excluded = new Map(r.excluded.map((x) => [x.credit.id, x.reason]));
    const credits = [...c.credits].sort((a, b) => b.date.localeCompare(a.date));
    const notes = [];
    if (r.carried) notes.push(`Includes ${hours(r.carried)} carried forward from the last period.`);
    for (const cap of r.capped) notes.push(`${hours(cap.over)} not counted: only ${cap.max} ${cap.label} hours are allowed.`);

    $('detail').replaceChildren(
      el('h2', { text: c.name }),
      el('p', { text: rule.label }),
      el('p', { class: 'fine', text: `Renewal period: ${niceDate(r.start)} to ${niceDate(r.renewal)}` }),
      el('p', { class: 'verdict' }, el('strong', { class: `s-${r.status}`, text: STATUS[r.status] }), `${nextStep(r)}. ${dueText(r.daysLeft)}.`),
      el('h3', { text: 'Requirements' }),
      r.total.required ? requirement('All hours', r.total.earned, r.total.required, r.total.missing, notes.join(' '), r.expected)
        : el('div', { class: 'req' }, el('p', { text: 'Exempt from the hour total this period.' })),
      ...r.requirements.map((q) => requirement(q.label, q.earned, q.required, q.missing, q.note)),
      ...(Object.keys(rule.flags).length ? [el('h3', { text: 'This clinician' }), el('div', { class: 'flags' }, ...Object.entries(rule.flags).map(([key, label]) =>
        el('label', {}, el('input', { type: 'checkbox', checked: c.flags.includes(key), 'data-flag': key, on: { change: (e) => {
          c.flags = e.target.checked ? [...c.flags, key] : c.flags.filter((f) => f !== key);
          save(); render(); document.querySelector(`[data-flag="${key}"]`).focus({ preventScroll: true });
        } } }), label)))] : []),
      el('h3', { text: 'Check by hand' }),
      el('ul', { class: 'hand fine' }, ...rule.byHand.map((t) => el('li', { text: t }))),
      el('p', { class: 'fine' }, 'Rule source: ', el('a', { href: rule.source, target: '_blank', rel: 'noopener', text: rule.board }), `, checked ${niceDate(rule.checked)}.`),
      el('h3', { text: 'Course records' }),
      ...(credits.length ? credits.map((k) => el('div', { class: `credit${excluded.has(k.id) ? ' out' : ''}` },
        el('span', { text: k.title }), el('b', { text: hours(k.hours) }),
        el('button', { type: 'button', class: 'quiet', 'aria-label': `Remove ${k.title}`, text: 'Remove', on: { click: () => { c.credits = c.credits.filter((x) => x.id !== k.id); save(); render(); $('detail').focus({ preventScroll: true }); } } }),
        el('span', { class: 'meta', text: excluded.has(k.id) ? `${niceDate(k.date)}. Not counted: ${excluded.get(k.id).toLowerCase()}.`
          : [niceDate(k.date), k.formal ? 'formal' : 'informal', k.live ? 'live' : 'self-study', ...k.topics.map((t) => TOPICS[t].toLowerCase())].join(', ') })))
        : [el('p', { class: 'fine', text: 'No courses yet. Add the first one below.' })]),
      el('h3', { text: 'Add a course' }), addForm(c),
      el('h3', { text: 'Audit file' }),
      el('p', { class: 'fine', text: rule.recordYears ? `This board requires proof to be kept for ${rule.recordYears} years.` : 'This board can request proof in a random audit.' }),
      el('div', { class: 'exports' },
        el('button', { type: 'button', text: 'Download CSV', on: { click: () => download(c, 'csv', 'text/csv', toCsv(c, rule, r, TOPICS)) } }),
        el('button', { type: 'button', text: 'Download FHIR', on: { click: () => download(c, 'json', 'application/fhir+json', JSON.stringify(toBundle(c, rule, r), null, 2)) } }))
    );
  }

  function addForm(c) {
    const field = (id, label, props, wide) => el('div', { class: `field${wide ? ' wide' : ''}` }, el('label', { for: id, text: label }), el('input', { id, ...props }));
    const check = (name, value, label, checked) => el('label', {}, el('input', { type: 'checkbox', name, value, checked }), label);
    return el('form', { class: 'add', on: { submit: (e) => {
      e.preventDefault();
      const f = e.target;
      const n = Number(f.elements['c-hours'].value);
      const title = f.elements['c-title'].value.trim();
      if (!title || !(n > 0)) return;
      const on = (name) => [...f.querySelectorAll(`[name="${name}"]:checked`)].map((x) => x.value);
      c.credits.push({ id: `added-${Date.now()}`, title, date: f.elements['c-date'].value, hours: n, formal: on('kind').includes('formal'), live: on('kind').includes('live'), topics: on('topic') });
      save(); render(); $('detail').focus();
    } } },
      field('c-title', 'Course', { required: true, maxlength: 120, autocomplete: 'off' }, true),
      field('c-date', 'Completed', { type: 'date', required: true, max: today, value: today }),
      field('c-hours', 'Hours', { type: 'number', required: true, min: 0.25, max: 100, step: 0.25 }),
      el('fieldset', { class: 'checks wide' }, el('legend', { text: 'Type' }), check('kind', 'formal', 'Formal (Category 1)', true), check('kind', 'live', 'Live')),
      el('fieldset', { class: 'checks wide' }, el('legend', { text: 'Topics' }), ...Object.entries(TOPICS).map(([v, l]) => check('topic', v, l))),
      el('div', { class: 'wide' }, el('button', { text: 'Add course' })));
  }

  function download(c, ext, type, text) {
    const url = URL.createObjectURL(new Blob([text], { type }));
    const name = c.name.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').toLowerCase() || 'clinician';
    const a = el('a', { href: url, download: `${name}-ce-record.${ext}` });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  $('lookup').addEventListener('submit', async (e) => {
    e.preventDefault();
    const out = $('found');
    out.replaceChildren(el('p', { text: 'Searching the test server' }));
    try {
      const people = await search({ name: $('q').value.trim(), _count: 8 });
      if (!people.length) { out.replaceChildren(el('p', { text: 'No clinician by that name. Try a last name such as Schroeder or Reichert.' })); return; }
      out.replaceChildren(...people.map((p, i) => {
        if (roster.some((c) => c.id === p.id)) return el('div', { class: 'result' }, el('b', { text: p.name }), el('span', { text: 'Already on the roster' }));
        const lic = el('select', { id: `l-${i}` }, ...Object.entries(RULES).map(([k, v]) => el('option', { value: k, text: v.label })));
        const due = el('input', { type: 'date', id: `d-${i}`, value: addDays(today, 365), required: true });
        return el('div', { class: 'result' }, el('b', { text: p.name }),
          el('div', {}, el('label', { for: `l-${i}`, text: 'License' }), lic), el('div', {}, el('label', { for: `d-${i}`, text: 'Renews' }), due),
          el('button', { type: 'button', text: 'Add', on: { click: () => {
            if (!due.value) { due.focus(); return; }
            roster.push({ id: p.id, name: p.name, license: lic.value, renewal: due.value, flags: [], carriedIn: 0, credits: [] });
            save(); filter = 'all'; out.replaceChildren(el('p', { text: `${p.name} added` })); choose(p.id);
          } } }));
      }));
    } catch (err) {
      out.replaceChildren(el('p', { class: 'error', text: 'The test server could not be reached. The roster above still works. Try the search again in a minute.' }));
    }
  });
  $('reset').addEventListener('click', () => { try { localStorage.removeItem(KEY); } catch (e) { /* nothing saved */ } roster = fresh(); filter = 'all'; selected = null; render(); });

  render();
})();
