const test = require('node:test');
const assert = require('node:assert/strict');
const { RULES, TOPICS } = require('../src/rules.js');
const { evaluate, nextStep, addMonths, addDays } = require('../src/engine.js');
const { displayName, toBundle, toCsv, csvCell, search } = require('../src/fhir.js');
const { PRACTITIONERS } = require('../data/practitioners.js');
const { buildRoster } = require('../data/demo.js');

const TODAY = '2026-06-30';
let n = 0;
const credit = (hours, extra = {}) => ({
  id: `c${++n}`,
  title: 'Course',
  date: '2026-01-15',
  hours,
  formal: true,
  live: false,
  topics: [],
  ...extra,
});
const run = (key, credits, license = {}, today = TODAY) =>
  evaluate(RULES[key], { renewal: '2026-12-31', ...license }, credits, today);
const req = (r, id) => r.requirements.find((x) => x.id === id);

test('months clamp to the end of shorter months, leap years included', () => {
  assert.equal(addMonths('2026-08-31', -6), '2026-02-28');
  assert.equal(addMonths('2024-08-31', -6), '2024-02-29');
});

test('the period includes its first and last day and nothing outside', () => {
  const r = run(
    'CA-RN',
    [
      credit(1, { date: '2024-12-31' }),
      credit(2, { date: '2025-01-01' }),
      credit(4, { date: '2026-12-31' }),
      credit(8, { date: '2027-01-01' }),
    ],
    {},
    '2027-01-05',
  );
  assert.equal(r.start, '2025-01-01');
  assert.equal(r.total.earned, 6);
  assert.equal(r.excluded.length, 2);
});

test('future courses do not count yet', () =>
  assert.equal(run('CA-RN', [credit(30, { date: '2026-08-01' })]).total.earned, 0));

test('California physician needs 50 hours; geriatric applies only when flagged', () => {
  assert.equal(run('CA-MD', [credit(49.75)]).total.missing, 0.25);
  assert.equal(run('CA-MD', [credit(50)]).complete, true);
  const r = run('CA-MD', [credit(50)], { flags: ['olderPatients'] });
  assert.equal(r.status, 'topic');
  assert.equal(req(r, 'geriatric').missing, 10);
});

test('new California nurse is exempt from 30 hours and still owes implicit bias', () => {
  const r = run('CA-RN', [], { flags: ['newLicense'] });
  assert.equal(r.total.required, 0);
  assert.equal(nextStep(r), 'Needs 1 hour of implicit bias');
  assert.equal(
    run('CA-RN', [credit(1, { topics: ['implicit-bias'] })], { flags: ['newLicense'] }).complete,
    true,
  );
});

test('New York pharmacist: self-study past 22 hours does not count', () => {
  const r = run('NY-RPH', [
    credit(40, { topics: ['med-errors', 'compounding'] }),
    credit(10, { live: true }),
  ]);
  assert.equal(r.total.earned, 32);
  assert.equal(r.capped[0].over, 18);
  assert.equal(req(r, 'live').missing, 13);
  assert.equal(
    run('NY-RPH', [credit(22, { topics: ['med-errors', 'compounding'] }), credit(23, { live: true })])
      .complete,
    true,
  );
});

test('Texas physician: informal hours stop at 24 and never satisfy a topic', () => {
  const r = run('TX-MD', [credit(30, { formal: false, topics: ['pain'] }), credit(20)], {
    flags: ['painDue'],
  });
  assert.equal(r.total.earned, 44);
  assert.equal(req(r, 'formal').missing, 4);
  assert.equal(req(r, 'pain').missing, 2);
});

test('Texas physician: a pain course also satisfies ethics', () => {
  const r = run('TX-MD', [credit(46), credit(2, { topics: ['pain'] })], { flags: ['painDue'] });
  assert.equal(r.complete, true);
});

test('Texas physician: an ethics course does not satisfy pain', () => {
  const r = run('TX-MD', [credit(46), credit(2, { topics: ['ethics'] })], { flags: ['painDue'] });
  assert.equal(r.status, 'topic');
  assert.equal(nextStep(r), 'Needs 2 hours of pain and opioid prescribing');
});

test('New York pharmacist owes compounding as well as medication errors', () => {
  const r = run('NY-RPH', [credit(45, { live: true, topics: ['med-errors'] })]);
  assert.equal(nextStep(r), 'Needs 3 hours of pharmaceutical compounding');
});

test('Texas pain course is owed only when it is due', () => {
  const credits = [credit(48, { topics: ['ethics'] })];
  assert.equal(run('TX-MD', credits).complete, true);
  assert.equal(req(run('TX-MD', credits, { flags: ['painDue'] }), 'pain').missing, 2);
});

test('new Texas topics start with licenses that expire May 31, 2027', () => {
  const credits = [credit(48, { topics: ['ethics'] })];
  const flags = ['emergencyCare'];
  assert.equal(run('TX-MD', credits, { renewal: '2027-05-30', flags }).complete, true);
  const r = run('TX-MD', credits, { renewal: '2027-05-31', flags });
  assert.equal(req(r, 'nutrition').missing, 1);
  assert.equal(req(r, 'forensic').missing, 2);
});

test('carried hours add to the Texas total only, and nowhere else', () => {
  const r = run('TX-MD', [], { carriedIn: 60 });
  assert.equal(r.total.earned, 48);
  assert.equal(req(r, 'formal').earned, 0);
  assert.equal(run('NY-RPH', [], { carriedIn: 10 }).total.earned, 0);
});

test('status follows the calendar', () => {
  assert.equal(run('CA-RN', [credit(28)]).status, 'pace');
  assert.equal(run('CA-RN', [credit(5)]).status, 'behind');
  assert.equal(run('CA-RN', [credit(28)], {}, '2026-10-02').status, 'risk');
  assert.equal(run('CA-RN', [credit(28)], {}, '2026-10-01').status, 'pace');
  assert.equal(run('CA-RN', [credit(28)], {}, '2026-12-31').status, 'risk');
  assert.equal(run('CA-RN', [credit(28)], {}, '2027-01-01').status, 'overdue');
  assert.equal(run('CA-RN', [credit(30)], {}, '2027-01-01').status, 'ready');
});

test('the sample roster shows every status on any date', () => {
  for (const today of ['2026-12-22', '2028-02-29', '2027-08-31']) {
    const seen = new Set(
      buildRoster(PRACTITIONERS, today, addDays).map(
        (c) => evaluate(RULES[c.license], c, c.credits, today).status,
      ),
    );
    assert.deepEqual([...seen].sort(), ['behind', 'overdue', 'pace', 'ready', 'risk', 'topic']);
  }
});

test('every rule names a source and a date', () => {
  for (const r of Object.values(RULES)) {
    for (const q of r.requirements) {
      for (const f of [q.when, q.unless].filter(Boolean)) assert.ok(r.flags[f], f);
      for (const t of q.match.topics || []) assert.ok(TOPICS[t], t);
    }
    assert.match(r.source, /^https:\/\//);
    assert.match(r.checked, /^\d{4}-\d\d-\d\d$/);
  }
});

test('names from the server handle missing parts', () => {
  assert.equal(displayName({}), 'Name not recorded');
  assert.equal(displayName({ name: [{ text: 'Dr. Ana Ruiz' }] }), 'Dr. Ana Ruiz');
  assert.equal(displayName({ name: [{ given: ['Ana'], family: 'Ruiz' }] }), 'Ana Ruiz');
});

test('search keeps Practitioner resources and reports server errors', async () => {
  const ok = async () => ({
    ok: true,
    json: async () => ({
      resourceType: 'Bundle',
      entry: [
        { resource: { resourceType: 'OperationOutcome' } },
        { resource: { resourceType: 'Practitioner', id: '1', name: [{ family: 'Ruiz' }] } },
      ],
    }),
  });
  assert.deepEqual(await search({ name: 'ruiz' }, ok), [{ id: '1', name: 'Ruiz' }]);
  await assert.rejects(
    search({}, async () => ({ ok: false, status: 503 })),
    /503/,
  );
});

test('exports: CSV cells cannot run as formulas, FHIR holds every counted course', () => {
  assert.equal(csvCell('=1+1'), "'=1+1");
  assert.equal(csvCell('a "b", c'), '"a ""b"", c"');
  const c = { id: 'p1', name: 'Ana Ruiz' };
  const r = run('CA-RN', [credit(5), credit(3, { date: '2020-01-01' })]);
  assert.equal(toCsv(c, RULES['CA-RN'], r, TOPICS).trim().split('\r\n').length, 3);
  const b = toBundle(c, RULES['CA-RN'], r);
  assert.equal(b.entry.length, 2);
  assert.equal(b.entry[1].resource.extension[0].valueDecimal, 5);
});

const E = require('../src/engine.js'),
  F = require('../src/fhir.js');
test('the suggested courses finish the renewal for everyone on the sample roster', () => {
  for (const c of buildRoster(PRACTITIONERS, TODAY, addDays)) {
    const rule = RULES[c.license],
      p = E.plan(rule, c, c.credits, TODAY),
      r = evaluate(rule, c, [...c.credits, ...p], TODAY);
    assert.ok(r.complete, c.name);
    if (evaluate(rule, c, c.credits, TODAY).complete) assert.equal(p.length, 0);
  }
});
test('the plan never asks for more hours than the largest single shortfall needs', () => {
  const p = E.plan(RULES['TX-MD'], { renewal: '2026-12-31', flags: ['painDue'] }, [], TODAY),
    sum = p.reduce((a, c) => a + c.hours, 0);
  assert.equal(sum, 48);
});
test('an exported record can be read back in', () => {
  const c = {
      id: 'x',
      name: 'Ana Ruiz',
      license: 'TX-MD',
      renewal: '2026-12-31',
      flags: [],
      credits: [
        credit(2, { title: '=Pain, "safely"', topics: ['pain', 'ethics'], live: true }),
        credit(3, { formal: false }),
      ],
    },
    rule = RULES['TX-MD'],
    r = evaluate(rule, c, c.credits, TODAY),
    back = F.fromCsv(toCsv(c, rule, r, TOPICS), TOPICS);
  assert.equal(back.skipped, 0);
  assert.deepEqual(
    back.credits,
    c.credits.map(({ title, date, hours, live, formal, topics }) => ({
      title,
      date,
      hours,
      live,
      formal,
      topics,
    })),
  );
  assert.ok(F.fromCsv('a,b\n1,2', TOPICS).error);
});
test('the calendar entry lands on the renewal date', () => {
  const c = { id: 'x', name: 'Ana, Ruiz', renewal: '2026-12-31', credits: [] };
  const s = E.icsFor(c, RULES['CA-MD'], evaluate(RULES['CA-MD'], c, [], TODAY));
  assert.ok(s.includes('DTSTART;VALUE=DATE:20261231') && s.includes('SUMMARY:Ana\\, Ruiz'));
});
