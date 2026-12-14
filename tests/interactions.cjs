// Node tests: staff interaction rating and the optional patient/family interaction rating.
const L = require('../js/letter.js');
let pass = 0, fail = 0;
function ok(name, cond, info) { if (cond) { pass++; } else { fail++; console.log('FAIL ' + name + (info ? ' :: ' + info : '')); } }

const staff = L.AREAS.find(a => a.id === 'communication');
const pat = L.AREAS.find(a => a.id === 'patients');
ok('staff rating label', staff && staff.label === 'Interaction with staff and the care team', staff && staff.label);
ok('patient rating label', pat && pat.label === 'Interaction with patients and families', pat && pat.label);
ok('patient rating has the note', pat && pat.note === 'Only if it applies - most shadowing students observe only.', pat && pat.note);
ok('patient rating defaults to Not observed', pat && pat.defaultNo === true);
ok('staff rating is rated normally (no default)', staff && !staff.defaultNo);
ok('old combined label is gone', !L.AREAS.some(a => /patients and staff/i.test(a.label)));

const base = { mentorName: 'Dr. Amar Damodar', mentorCredentials: 'MD', mentorSpecialty: 'nephrology', hospital: 'Commonwealth Kidney Doctors of Virginia', mentorEmail: 'mentor@example.org',
  studentName: 'Svanik Repala', rotationType: 'shadowing', rotationSpecialty: 'nephrology', startDate: '2026-10-13', endDate: '2026-10-16', hours: 36,
  rem1: 'He asks the right questions at right time and has a gift of great memory.', rem2: 'Svanik was attentive throughout the clinic days.', level: 3 };
const PR = { he: /\b(they|them|their|she|her)\b/i, she: /\b(they|them|their|he|him|his)\b/i, they: /\b(he|him|his|she|her)\b/i };
const REM = { he: 'He asks the right questions at right time and has a gift of great memory.', she: 'She asks the right questions at the right time and has a gift of great memory.', they: 'They ask the right questions at the right time and have a gift of great memory.' };
const gen = (o) => L.generate({ ...base, rem1: REM[o.pronouns || 'he'], ...o }).paragraphs.join(' ');

// Patient rating not rated or Not observed: no patient/family interaction sentence.
for (const pv of [undefined, 'no']) {
  const t = gen({ pronouns: 'he', ratings: { attendance: 5, professionalism: 5, communication: 5, patients: pv, curiosity: 4 } });
  ok('patients ' + pv + ': no patient interaction sentence', !/around patients and families|interact\w* (with|respectfully).*patients|responded well to/i.test(t), t);
}

// Staff rating sentences: varied, natural, no patient-care claims.
const staffSents = new Set();
let n = 0;
for (const p of ['he', 'she', 'they']) for (const v of [5, 4, 3, 2]) for (const nm of ['Svanik Repala', 'Maria Lopez', 'Jordan Reyes', 'Ava Chen', 'Dr. Tariq Hassan']) for (const sd of ['2026-10-13', '2026-11-02', '2026-12-01']) {
  n++;
  const t = gen({ pronouns: p, studentName: nm, startDate: sd, ratings: { communication: v, patients: 'no', attendance: 3 } });
  const m = t.match(/[^.]*\b(staff|nurses|care team)\b[^.]*\./g) || [];
  m.forEach(s => staffSents.add(s.trim().replace(new RegExp(nm.split(' ').pop(), 'g'), 'X')));
  ok('staff ' + p + ' ' + v + ': mentions staff', m.length > 0, t);
  ok('staff ' + p + ' ' + v + ': pronoun consistency', !PR[p].test(t), t);
  ok('staff ' + p + ' ' + v + ': no patient interaction claim', !/with patients|patients and families|patient care\b(?<!did not provide patient care)/i.test(t.replace(/did not provide patient care/g, '')), t);
  ok('staff ' + p + ' ' + v + ': no em dash', !/\u2014/.test(t));
}
console.log('Distinct staff sentences seen: ' + staffSents.size);
ok('staff sentences are varied', staffSents.size >= 6, staffSents.size);

// Patient rating rated, observe-only: observe wording only.
const observeBad = /interacted with patients|spoke with patients|talked with|responded well to|bedside care|cared for|provided care to/i;
for (const p of ['he', 'she', 'they']) for (const v of [5, 4]) for (const handsOn of [false, true]) {
  const t = gen({ pronouns: p, handsOn, ratings: { patients: v, attendance: 5, communication: 3 } });
  ok('patients rated ' + p + ' ' + v + ' handsOn=' + handsOn + ': patient sentence appears', /patients and families/.test(t), t);
  if (!handsOn) {
    ok('patients rated observe-only: no interaction claim', !observeBad.test(t), t);
    ok('patients rated observe-only: respectful/attentive wording', /respectful|considerate/.test(t), t);
    ok('patients rated observe-only: scope says observing', /observ/.test(t), t);
  } else {
    ok('patients rated hands-on: interaction wording allowed', /interact|responded well/.test(t), t);
  }
  ok('patients rated ' + p + ': pronoun consistency', !PR[p].test(t), t);
  ok('patients rated: no em dash', !/\u2014/.test(t));
}
// Low patient rating
for (const handsOn of [false, true]) {
  const t = gen({ pronouns: 'he', handsOn, ratings: { patients: 2, attendance: 5, communication: 4 } });
  ok('low patient rating handsOn=' + handsOn, /patients and families/.test(t) && (handsOn || !observeBad.test(t)), t);
}

const ex = gen({ pronouns: 'he', ratings: { attendance: 5, professionalism: 5, communication: 5, curiosity: 5, patients: 'no' } });
console.log('--- Svanik example, staff rated 5, patients Not observed ---\n' + ex + '\n');
const ex2 = gen({ pronouns: 'he', ratings: { attendance: 4, communication: 4, patients: 5 } });
console.log('--- Svanik example, patients rated 5, observe-only ---\n' + ex2 + '\n');
const ex3 = gen({ pronouns: 'she', handsOn: true, rotationType: 'clinical rotation', ratings: { attendance: 4, communication: 4, patients: 5 } });
console.log('--- hands-on clinical rotation, patients rated 5 ---\n' + ex3 + '\n');

console.log((fail ? 'FAILED ' : 'OK ') + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
