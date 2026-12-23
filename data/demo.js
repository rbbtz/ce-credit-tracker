/*
 * Invented licenses and course records for the 12 synthetic clinicians.
 * Dates are stored as days from today, so the demo never goes stale.
 * Credit rows: [days ago, title, hours, formal, live, topics]
 */
(function (root) {
  const DEMO = [
    { license: 'CA-RN', renewsIn: 38, credits: [
      [770, 'Wound assessment and documentation', 8, 1, 0], [560, 'Sepsis recognition on the medical floor', 6, 1, 1],
      [310, 'Safe patient handling', 4, 1, 1], [95, 'Diabetes education update', 12, 1, 0]] },
    { license: 'TX-MD', renewsIn: 61, flags: ['painDue'], credits: [
      [600, 'Annual internal medicine review', 22, 1, 1], [420, 'Hospital grand rounds series', 18, 0, 1],
      [240, 'Professional boundaries in practice', 2, 1, 0, ['ethics']], [70, 'Heart failure and nutrition', 8, 1, 0, ['nutrition']]] },
    { license: 'NY-RPH', renewsIn: 410, credits: [
      [520, 'Anticoagulation therapy', 6, 1, 1], [330, 'Look-alike and sound-alike drugs', 3, 1, 0, ['med-errors']], [120, 'Immunization update', 5, 1, 0]] },
    { license: 'CA-MD', renewsIn: 240, credits: [
      [450, 'Pediatric emergency care', 20, 1, 1], [210, 'Asthma guidelines in practice', 8, 1, 0], [40, 'Adolescent health seminar', 10, 1, 1]] },
    { license: 'TX-MD', renewsIn: 510, flags: ['traffickingDue'], credits: [
      [180, 'Family medicine board review', 16, 1, 1], [60, 'Opioid prescribing and alternatives', 2, 1, 0, ['pain']], [21, 'Journal club', 3, 0, 1]] },
    { license: 'CA-MD', renewsIn: 120, flags: ['olderPatients'], credits: [
      [560, 'Primary care conference', 25, 1, 1], [380, 'Falls and frailty in older adults', 6, 1, 0, ['geriatric']],
      [200, 'Dermatology for primary care', 12, 1, 0], [33, 'Hypertension update', 9, 1, 1]] },
    { license: 'NY-RPH', renewsIn: 72, credits: [
      [900, 'Sterile compounding', 10, 1, 1, ['compounding']], [700, 'Drug interactions self-study', 18, 1, 0], [430, 'Preventing dispensing errors', 4, 1, 0, ['med-errors']],
      [260, 'Oncology pharmacy self-study', 12, 1, 0], [80, 'New drug approvals', 6, 1, 1]] },
    { license: 'CA-RN', renewsIn: 300, credits: [
      [400, 'Critical care course', 18, 1, 1], [230, 'Pain assessment', 6, 1, 0, ['pain']], [45, 'Mentoring new nurses', 6, 1, 1]] },
    { license: 'TX-MD', renewsIn: 190, carriedIn: 10, credits: [
      [480, 'Surgical skills workshop', 24, 1, 1], [350, 'Ethics case conference', 2, 1, 1, ['ethics']], [270, 'Nutrition after surgery', 1, 1, 0, ['nutrition']],
      [160, 'Pain management after surgery', 4, 1, 0, ['pain']], [30, 'Morbidity and mortality rounds', 9, 0, 1]] },
    { license: 'CA-RN', renewsIn: 150, flags: ['newLicense'], credits: [[90, 'New graduate residency seminar', 4, 1, 1]] },
    { license: 'CA-MD', renewsIn: -12, credits: [
      [620, 'Psychiatry update', 24, 1, 1], [300, 'Sleep medicine', 15, 1, 0], [110, 'Substance use disorders', 8, 1, 1]] },
    { license: 'NY-RPH', renewsIn: 800, credits: [[190, 'Community pharmacy conference', 12, 1, 1], [50, 'Naloxone counseling', 3, 1, 0]] }
  ];

  function buildRoster(practitioners, today, addDays) {
    return practitioners.map((p, i) => ({
      id: p.id, name: p.name, license: DEMO[i].license,
      renewal: addDays(today, DEMO[i].renewsIn), flags: DEMO[i].flags || [], carriedIn: DEMO[i].carriedIn || 0,
      credits: DEMO[i].credits.map(([ago, title, hours, formal, live, topics], n) => ({
        id: `demo-${i + 1}-${n + 1}`, date: addDays(today, -ago), title, hours, formal: Boolean(formal), live: Boolean(live), topics: topics || []
      }))
    }));
  }

  const api = { buildRoster };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.CE = Object.assign(root.CE || {}, api);
})(typeof globalThis !== 'undefined' ? globalThis : this);
