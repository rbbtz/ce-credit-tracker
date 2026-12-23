/*
 * Renewal rules, kept as data so a non-engineer can review them against the source.
 * Every rule links to the board or regulation it came from and the date it was checked.
 *
 * requirement.match   which credits count: { formal, live, topics }
 * requirement.when    applies only if the license carries this flag
 * requirement.unless  does not apply if the license carries this flag
 * requirement.renewalFrom  applies to licenses that expire on or after this date
 * rule.caps           the most hours a kind of credit can add to the total
 * rule.byHand         real requirements this engine does not evaluate
 */
((root) => {
  const RULES = {
    'CA-MD': {
      label: 'Physician, California',
      board: 'Medical Board of California',
      cycleMonths: 24,
      total: 50,
      caps: [],
      requirements: [
        {
          id: 'geriatric',
          label: 'Geriatric medicine',
          hours: 10,
          match: { topics: ['geriatric'] },
          when: 'olderPatients',
          note: '20 percent of required hours, for general internists and family physicians whose patients are more than 25 percent aged 65 or older.',
        },
      ],
      flags: {
        olderPatients: 'General internist or family physician with more than 25% of patients aged 65+',
      },
      byHand: [
        'One-time course in pain management and care of terminally ill patients (pathologists and radiologists are exempt).',
      ],
      recordYears: 4,
      source: 'https://www.mbc.ca.gov/Licensees/Continuing_Education',
      checked: '2026-12-22',
    },
    'CA-RN': {
      label: 'Registered nurse, California',
      board: 'California Board of Registered Nursing',
      cycleMonths: 24,
      total: 30,
      totalExemptWhen: 'newLicense',
      caps: [],
      requirements: [
        {
          id: 'implicit-bias',
          label: 'Implicit bias',
          hours: 1,
          match: { topics: ['implicit-bias'] },
          when: 'newLicense',
          note: 'Owed in the first two years of licensure, even though the 30 hours are not.',
        },
      ],
      flags: { newLicense: 'Within the first two years of licensure' },
      byHand: [
        'Nurse practitioners whose primary care patients are more than 25 percent aged 65 or older need 6 of the 30 hours in care of older patients.',
      ],
      recordYears: 4,
      source: 'https://rn.ca.gov/licensees/ce-renewal.shtml',
      checked: '2026-12-22',
    },
    'NY-RPH': {
      label: 'Pharmacist, New York',
      board: 'New York State Education Department',
      cycleMonths: 36,
      total: 45,
      caps: [{ match: { live: false }, hours: 22, label: 'self-study' }],
      requirements: [
        {
          id: 'live',
          label: 'Live',
          hours: 23,
          match: { live: true },
          note: 'At least 23 of the 45 hours must be live.',
        },
        {
          id: 'med-errors',
          label: 'Reducing medication errors',
          hours: 3,
          match: { topics: ['med-errors'] },
          note: 'Live or self-study.',
        },
        {
          id: 'compounding',
          label: 'Pharmaceutical compounding',
          hours: 3,
          match: { topics: ['compounding'] },
          note: 'Live or self-study.',
        },
      ],
      flags: {},
      byHand: [
        'Pharmacists certified in collaborative drug therapy management have added education requirements.',
      ],
      recordYears: 6,
      source: 'https://www.op.nysed.gov/professions/pharmacist/continuing-education',
      checked: '2026-12-22',
    },
    'TX-MD': {
      label: 'Physician, Texas',
      board: 'Texas Medical Board',
      cycleMonths: 24,
      total: 48,
      totalExemptWhen: 'newLicense',
      carryForwardMax: 48,
      caps: [{ match: { formal: false }, hours: 24, label: 'informal' }],
      requirements: [
        {
          id: 'formal',
          label: 'Formal (Category 1)',
          hours: 24,
          match: { formal: true },
          unless: 'newLicense',
        },
        {
          id: 'ethics',
          label: 'Ethics',
          hours: 2,
          match: { formal: true, topics: ['ethics', 'pain', 'trafficking'] },
          unless: 'newLicense',
          note: 'Pain and human trafficking courses may count here too.',
        },
        {
          id: 'pain',
          label: 'Pain and opioid prescribing',
          hours: 2,
          match: { formal: true, topics: ['pain'] },
          when: 'painDue',
          note: 'For direct patient care. Due within a year of licensure, again by the second renewal, then every fourth renewal.',
        },
        {
          id: 'trafficking',
          label: 'Human trafficking prevention',
          hours: 1,
          match: { formal: true, topics: ['trafficking'] },
          when: 'traffickingDue',
          note: 'For direct patient care. Due in the first renewal period after licensure, then every third renewal.',
        },
        {
          id: 'nutrition',
          label: 'Nutrition and metabolic health',
          hours: 1,
          match: { topics: ['nutrition'] },
          renewalFrom: '2027-05-31',
          unless: 'newLicense',
          note: 'New for licenses that expire on or after May 31, 2027. Formal or informal.',
        },
        {
          id: 'forensic',
          label: 'Forensic evidence collection',
          hours: 2,
          match: { topics: ['forensic'] },
          when: 'emergencyCare',
          renewalFrom: '2027-05-31',
          note: 'For emergency and urgent care, starting with licenses that expire May 31, 2027. Formal or informal.',
        },
      ],
      flags: {
        painDue: 'Pain and opioid course due this period',
        traffickingDue: 'Human trafficking course due this period',
        emergencyCare: 'Treats patients in an emergency room or urgent care',
        newLicense: 'First registration, shorter than 24 months (exempt)',
      },
      byHand: [
        "Human trafficking and forensic evidence courses must be on the state's approved lists.",
        'Physicians who provide obstetric care owe a one-time course on pregnancy-related emergencies.',
        'Board certification, residency and fellowship can satisfy some requirements.',
        'Carried hours count toward the total here. The board applies them by category.',
      ],
      recordYears: null,
      source:
        'https://www.tmb.texas.gov/apply-renew/physician/continuing-education-requirements-for-physicians',
      checked: '2026-12-22',
    },
  };

  const TOPICS = {
    ethics: 'Ethics',
    pain: 'Pain and opioid prescribing',
    trafficking: 'Human trafficking prevention',
    geriatric: 'Geriatric medicine',
    'implicit-bias': 'Implicit bias',
    'med-errors': 'Reducing medication errors',
    compounding: 'Pharmaceutical compounding',
    nutrition: 'Nutrition and metabolic health',
    forensic: 'Forensic evidence collection',
  };

  const api = { RULES, TOPICS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.CE = Object.assign(root.CE || {}, api);
})(typeof globalThis !== 'undefined' ? globalThis : this);
