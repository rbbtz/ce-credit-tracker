/* Pure functions: a license, its credits and a date in, a renewal status out. No DOM, no network. */
(function (root) {
  const DAY = 86400000;
  const parse = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
  const format = (date) => date.toISOString().slice(0, 10);
  const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / DAY);
  const round = (n) => Math.round(n * 100) / 100;

  function addDays(iso, days) { return format(new Date(parse(iso).getTime() + days * DAY)); }

  // Clamps to the last day of the month, so Aug 31 minus 6 months is Feb 28 or 29.
  function addMonths(iso, months) {
    const d = parse(iso);
    const first = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + months, 1));
    const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
    first.setUTCDate(Math.min(d.getUTCDate(), last));
    return format(first);
  }

  function matches(credit, match) {
    if (match.formal !== undefined && Boolean(credit.formal) !== match.formal) return false;
    if (match.live !== undefined && Boolean(credit.live) !== match.live) return false;
    if (match.topics && !match.topics.some((t) => (credit.topics || []).includes(t))) return false;
    return true;
  }
  const sum = (credits) => round(credits.reduce((n, c) => n + c.hours, 0));

  const STATUS = {
    overdue: 'Past due', risk: 'At risk', topic: 'Topic missing', behind: 'Behind', pace: 'On pace', ready: 'Ready'
  };
  const ORDER = Object.keys(STATUS);

  function evaluate(rule, license, credits, today) {
    const flags = license.flags || [];
    const start = addDays(addMonths(license.renewal, -rule.cycleMonths), 1);
    const counted = [], excluded = [];
    for (const c of credits) {
      if (c.date < start) excluded.push({ credit: c, reason: 'Completed before this renewal period' });
      else if (c.date > license.renewal) excluded.push({ credit: c, reason: 'Completed after the renewal date' });
      else if (c.date > today) excluded.push({ credit: c, reason: 'Dated in the future' });
      else counted.push(c);
    }

    // Hours over a cap are real, but the board will not count them toward the total.
    const capped = [];
    let earned = sum(counted);
    for (const cap of rule.caps) {
      const over = round(sum(counted.filter((c) => matches(c, cap.match))) - cap.hours);
      if (over > 0) { earned = round(earned - over); capped.push({ label: cap.label, over, max: cap.hours }); }
    }
    const carried = Math.min(license.carriedIn || 0, rule.carryForwardMax || 0);
    earned = round(earned + carried);

    const required = rule.totalExemptWhen && flags.includes(rule.totalExemptWhen) ? 0 : rule.total;
    const total = { earned, required, missing: round(Math.max(0, required - earned)) };

    const requirements = rule.requirements
      .filter((r) => (!r.when || flags.includes(r.when)) && (!r.unless || !flags.includes(r.unless))
        && (!r.renewalFrom || license.renewal >= r.renewalFrom))
      .map((r) => {
        const got = sum(counted.filter((c) => matches(c, r.match)));
        return { id: r.id, label: r.label, note: r.note, earned: got, required: r.hours, missing: round(Math.max(0, r.hours - got)) };
      });

    const daysLeft = daysBetween(today, license.renewal);
    const length = daysBetween(start, license.renewal);
    const elapsed = Math.min(1, Math.max(0, daysBetween(start, today) / length));
    const expected = round(required * elapsed);
    const topicsMissing = requirements.filter((r) => r.missing > 0);
    const complete = total.missing === 0 && topicsMissing.length === 0;

    let status;
    if (complete) status = 'ready';
    else if (daysLeft < 0) status = 'overdue';
    else if (daysLeft <= 90) status = 'risk';
    else if (total.missing === 0) status = 'topic';
    else if (earned < expected) status = 'behind';
    else status = 'pace';

    return { start, renewal: license.renewal, daysLeft, elapsed, expected, total, requirements, topicsMissing, counted, excluded, capped, carried, complete, status };
  }

  const hours = (n) => `${n} ${n === 1 ? 'hour' : 'hours'}`;

  function nextStep(result) {
    if (result.complete) return 'All tracked requirements met';
    const lower = (label) => label.charAt(0).toLowerCase() + label.slice(1);
    // One course can fill the total and a topic at once, so the two are never written as a sum.
    if (result.total.missing) {
      const open = result.topicsMissing.map((r) => `${lower(r.label)} (${r.missing})`).join(', ');
      return `Needs ${result.total.missing} more ${result.total.missing === 1 ? 'hour' : 'hours'}${open ? `. Open requirements: ${open}` : ''}`;
    }
    return `Needs ${result.topicsMissing.map((r) => `${hours(r.missing)} of ${lower(r.label)}`).join(' and ')}`;
  }

  const api = { evaluate, nextStep, addDays, addMonths, daysBetween, hours, STATUS, ORDER };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.CE = Object.assign(root.CE || {}, api);
})(typeof globalThis !== 'undefined' ? globalThis : this);
