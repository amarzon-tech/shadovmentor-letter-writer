// Node tests: pronoun consistency for he / she / they, name-subject verb agreement,
// and the remark pronoun check and one-click fix.
const L = require('../js/letter.js');
let pass = 0, fail = 0;
function ok(name, cond, info) { if (cond) pass++; else { fail++; console.log('FAIL ' + name + (info ? ' :: ' + info : '')); } }

const ids = L.AREAS.map(a => a.id);
const FORMS = {
  he: { bad: /\b(they|them|their|theirs|themselves|she|her|hers|herself)\b/i, subjBad: /\bHe (were|are|have)\b/ },
  she: { bad: /\b(they|them|their|theirs|themselves|he|him|his|himself)\b/i, subjBad: /\bShe (were|are|have)\b/ },
  they: { bad: /\b(he|him|his|himself|she|her|hers|herself)\b/i, subjBad: /\bThey (was|is|has)\b/ }
};
const base = { mentorName: 'Dr. Amar Damodar', mentorCredentials: 'MD', mentorSpecialty: 'nephrology', hospital: 'Commonwealth Kidney Doctors of Virginia', mentorEmail: 'mentor@example.org',
  studentName: 'Svanik Repala', rotationType: 'shadowing', rotationSpecialty: 'nephrology', startDate: '2026-10-13', endDate: '2026-10-16', hours: 36,
  rem2: 'Attentive throughout the clinic days.', comparison: 'top 10%', thrive: 'a busy clinic' };
const remarkFor = { he: 'He asks the right questions at right time and has a gift of great memory.', she: 'She asks the right questions at the right time and has a gift of great memory.', they: 'They ask the right questions at the right time and have a gift of great memory.' };

for (const p of ['he', 'she', 'they']) {
  let n = 0;
  for (const v of [5, 4, 3, 2, 1]) for (let i = 0; i < ids.length; i++) {
    const ratings = {}; ids.forEach(x => ratings[x] = v <= 2 ? v : 3); ratings[ids[i]] = v;
    for (const purpose of ['medical school', 'PA school', 'residency', 'general']) for (const level of [1, 2, 3, 4]) for (const handsOn of [false, true]) for (const rt of ['shadowing', 'observership', 'clinical rotation']) {
      n++;
      const r = L.generate({ ...base, pronouns: p, ratings, purpose, level, handsOn, rotationType: rt, rem1: remarkFor[p], moment: 'A quiet afternoon in clinic.' });
      const t = r.paragraphs.join(' ');
      if (FORMS[p].bad.test(t) || FORMS[p].subjBad.test(t) || /\bSvanik (were|are|have)\b/.test(t) || /\u2014/.test(t)) {
        ok(p + ' consistency', false, t);
      }
      if (!handsOn && /hands-on|provided patient care/.test(t) && !/did not provide patient care/.test(t)) ok(p + ' no hands-on overclaim', false, t);
    }
  }
  ok(p + ': ' + n + ' generated letters use only the ' + p + ' set, with verb agreement', true);
  const sample = L.generate({ ...base, pronouns: p, rem1: remarkFor[p], level: 3, ratings: { attendance: 5, professionalism: 5, curiosity: 5, knowledge: 4 } });
  console.log('--- ' + p + ' ---\n' + sample.paragraphs.join('\n\n') + '\n');
}

// Remark check and fix
const cases = [
  ['He asks the right questions at right time and has a gift of great memory.', 'they', ['He'], 'They ask the right questions at right time and have a gift of great memory.'],
  ['He asks the right questions at right time and has a gift of great memory.', 'he', [], 'He asks the right questions at right time and has a gift of great memory.'],
  ['He asks the right questions at right time and has a gift of great memory.', 'she', ['He'], 'She asks the right questions at the right time and has a gift of great memory.'.replace('at the right', 'at right')],
  ['They were curious and brought their own notebook.', 'he', ['They', 'their'], 'He was curious and brought his own notebook.'],
  ['She did it herself and the credit is hers.', 'they', ['She', 'herself', 'hers'], 'They did it themselves and the credit is theirs.'],
  ['They did it themselves and the credit is theirs.', 'she', ['They', 'themselves', 'theirs'], 'She did it herself and the credit is hers.'],
  ['Her notes were clear. I would work with her again.', 'he', ['Her', 'her'], 'His notes were clear. I would work with him again.'],
  ['I gave him his chart back.', 'she', ['him', 'his'], 'I gave her her chart back.'],
  ['Patients with chronic kidney disease are often anxious and she was good at sitting with them, not rushing.', 'he', ['she'], 'Patients with chronic kidney disease are often anxious and he was good at sitting with them, not rushing.'],
  ['They ask good questions and have a good memory.', 'he', ['They'], 'He asks good questions and has a good memory.'],
  ['The result was hers.', 'he', ['hers'], 'The result was his.']
];
for (const [text, chosen, words, fixed] of cases) {
  const got = L.findPronounMismatches(text, chosen).map(x => x.word);
  ok('detect ' + JSON.stringify(text) + ' / ' + chosen, JSON.stringify(got) === JSON.stringify(words), JSON.stringify(got));
  const fx = L.swapPronouns(text, chosen);
  ok('fix ' + JSON.stringify(text) + ' / ' + chosen, fx === fixed, JSON.stringify(fx));
}
ok('no check without a chosen set', L.findPronounMismatches('He was great.', '').length === 0);

console.log((fail ? 'FAILED ' : 'OK ') + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
