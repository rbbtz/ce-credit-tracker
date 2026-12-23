/* Reads clinicians from a FHIR R4 server and writes a tracker record back out as FHIR. */
((root) => {
  const BASE = 'https://r4.smarthealthit.org';
  const HOURS_URL = 'https://rbbtz.github.io/ce-credit-tracker/fhir/credit-hours';

  // The sandbox is open to anyone, so names are untrusted. Keep plain text, drop control characters, limit length.
  function displayName(practitioner) {
    const n = (practitioner.name || []).find((x) => x.use === 'official') || (practitioner.name || [])[0];
    if (!n) return 'Name not recorded';
    const text =
      n.family || n.given ? [...(n.given || []), n.family].filter(Boolean).join(' ') : n.text || '';
    return (
      String(text)
        .replace(/[\u0000-\u001f\u007f]/g, '')
        .trim()
        .slice(0, 80) || 'Name not recorded'
    );
  }

  async function search(params, fetchFn = root.fetch) {
    const url = `${BASE}/Practitioner?${new URLSearchParams(params)}`;
    const res = await fetchFn(url, { headers: { Accept: 'application/fhir+json' } });
    if (!res.ok) throw new Error(`The FHIR server answered with status ${res.status}`);
    const bundle = await res.json();
    if (bundle.resourceType !== 'Bundle') throw new Error('The FHIR server did not return a Bundle');
    return (bundle.entry || [])
      .map((e) => e.resource)
      .filter((r) => r && r.resourceType === 'Practitioner')
      .map((r) => ({ id: String(r.id), name: displayName(r) }));
  }

  /*
   * R4 has no resource for continuing education credit. The license fits Practitioner.qualification.
   * Each certificate is a document, so it becomes a DocumentReference with the hours in an extension.
   */
  function toBundle(clinician, rule, result) {
    const [given, family] = [clinician.name.split(' ').slice(0, -1), clinician.name.split(' ').slice(-1)[0]];
    const who = `Practitioner/${clinician.id}`;
    return {
      resourceType: 'Bundle',
      type: 'collection',
      entry: [
        {
          fullUrl: `${BASE}/${who}`,
          resource: {
            resourceType: 'Practitioner',
            id: clinician.id,
            name: [{ family, given: given.length ? given : undefined }],
            qualification: [
              {
                code: { text: rule.label },
                period: { start: result.start, end: result.renewal },
                issuer: { display: rule.board },
              },
            ],
          },
        },
        ...result.counted.map((c) => ({
          fullUrl: `${BASE}/DocumentReference/${c.id}`,
          resource: {
            resourceType: 'DocumentReference',
            id: c.id,
            extension: [{ url: HOURS_URL, valueDecimal: c.hours }],
            status: 'current',
            type: { text: 'Continuing education certificate' },
            subject: { reference: who },
            description: c.title,
            content: [{ attachment: { title: c.title, creation: c.date } }],
          },
        })),
      ],
    };
  }

  // Cells that start with = + - @ can run as formulas in a spreadsheet, so they get a leading apostrophe.
  function csvCell(value) {
    let s = String(value);
    if (typeof value === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }
  function toCsv(clinician, rule, result, topics) {
    const rows = [
      [
        'Clinician',
        'License',
        'Activity',
        'Completed',
        'Hours',
        'Format',
        'Type',
        'Topics',
        'In this period',
      ],
    ];
    const add = (c, status) =>
      rows.push([
        clinician.name,
        rule.label,
        c.title,
        c.date,
        c.hours,
        c.live ? 'Live' : 'Self-study',
        c.formal ? 'Formal' : 'Informal',
        (c.topics || []).map((t) => topics[t]).join('; '),
        status,
      ]);
    result.counted.forEach((c) => add(c, 'Yes'));
    result.excluded.forEach((x) => add(x.credit, `No: ${x.reason}`));
    return `${rows.map((r) => r.map(csvCell).join(',')).join('\r\n')}\r\n`;
  }

  // Reads back the same columns this tracker exports: Activity, Completed, Hours, Format, Type, Topics.
  function fromCsv(text, topics) {
    const rows = [[]];
    let cell = '',
      q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) {
        if (c === '"' && text[i + 1] === '"') {
          cell += '"';
          i++;
        } else if (c === '"') q = false;
        else cell += c;
      } else if (c === '"') q = true;
      else if (c === ',') {
        rows[rows.length - 1].push(cell.trim());
        cell = '';
      } else if (c === '\n') {
        rows[rows.length - 1].push(cell.trim());
        cell = '';
        rows.push([]);
      } else if (c !== '\r') cell += c;
    }
    rows[rows.length - 1].push(cell.trim());
    const [head, ...body] = rows,
      col = (re) => head.findIndex((h) => re.test(h)),
      A = col(/activity|course|title/i),
      D = col(/completed|date/i),
      H = col(/hours|credits/i),
      F = col(/format/i),
      K = col(/^type/i),
      T = col(/topic/i);
    if (A < 0 || D < 0 || H < 0)
      return { error: 'The file needs columns for the activity, the date completed and the hours.' };
    const names = Object.entries(topics);
    let skipped = 0;
    const credits = body
      .filter((r) => r.some(Boolean))
      .flatMap((r) => {
        const hours = Number(r[H]),
          title = (r[A] || '').replace(/^'(?=[=+\-@])/, '').slice(0, 120);
        if (!title || !/^\d{4}-\d{2}-\d{2}$/.test(r[D] || '') || !(hours > 0 && hours <= 100)) {
          skipped++;
          return [];
        }
        return [
          {
            title,
            date: r[D],
            hours,
            live: F >= 0 && /^live/i.test(r[F] || ''),
            formal: K < 0 || !/^informal/i.test(r[K] || ''),
            topics:
              T < 0
                ? []
                : (r[T] || '')
                    .split(';')
                    .map((x) => x.trim().toLowerCase())
                    .flatMap((x) => names.filter(([, l]) => l.toLowerCase() === x).map(([k]) => k)),
          },
        ];
      });
    return { credits, skipped };
  }

  const api = { fromCsv, FHIR_BASE: BASE, displayName, search, toBundle, toCsv, csvCell };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.CE = Object.assign(root.CE || {}, api);
})(typeof globalThis !== 'undefined' ? globalThis : this);
