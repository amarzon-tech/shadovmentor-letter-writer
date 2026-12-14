// Node test: prints sample letters across rating combinations and pronouns.
const L = require('../js/letter.js');
const R = (o) => o;
const samples = [
  { name: 'A: she, medical school, observership, strongly recommend', st: {
    mentorName: 'Dr. Priya Nair', mentorCredentials: 'MD', mentorSpecialty: 'nephrology', hospital: "Henrico Doctors' Hospital", mentorEmail: 'pnair@example.org',
    studentName: 'Maria Lopez', pronouns: 'she', rotationType: 'observership', rotationSpecialty: 'nephrology', startDate: '2026-11-16', endDate: '2026-12-18', hours: 80,
    purpose: 'medical school', addressee: 'To the Admissions Committee', level: 3,
    ratings: { attendance: 5, knowledge: 4, performance: 5, diligence: 5, professionalism: 5, communication: 4, curiosity: 5, teamwork: 4, empathy: 5 },
    rem1: 'she asked to sit in on the dialysis unit rounds on her own time and came back with questions about access care that i had to look up',
    rem2: 'Patients with chronic kidney disease are often anxious and she was good at sitting with them, not rushing.',
    moment: 'When a patient with new-onset kidney failure started crying in clinic, Maria quietly brought tissues and stayed in the room while I explained the plan.',
    comparison: 'top 5%', thrive: 'a busy outpatient clinic with long-term patients' } },
  { name: 'B: they, PA school, shadowing, recommend, mixed ratings', st: {
    mentorName: 'Dr. Sam Okafor', mentorSpecialty: 'internal medicine', hospital: 'Bon Secours Family Practice', mentorPhone: '804-555-0100',
    studentName: 'Jordan Reyes', pronouns: 'they', rotationType: 'shadowing', rotationSpecialty: 'primary care', startDate: '2026-12-01', endDate: '2026-12-12', hours: 40,
    purpose: 'PA school', addressee: 'To Whom It May Concern', level: 2,
    ratings: { attendance: 5, knowledge: 3, performance: 4, diligence: 4, professionalism: 5, communication: 2, curiosity: 3, teamwork: 5, empathy: 'no' },
    rem1: 'Jordan was on time every single day and helped the medical assistants room patients when things got busy.',
    rem2: 'Quiet at first, but by the second week they were asking about why we chose one blood pressure medicine over another.',
    comparison: 'above average' } },
  { name: 'C: he, residency, clinical rotation w/ hands-on, highest, custom indicator', st: {
    mentorName: 'Amar Damodar', mentorCredentials: 'MD', mentorSpecialty: 'nephrology', hospital: 'CKDVA', mentorEmail: 'adamodar@example.org',
    studentName: 'Dr. Tariq Hassan', pronouns: 'he', rotationType: 'clinical rotation', rotationSpecialty: 'nephrology', startDate: '2026-10-05', endDate: '2026-11-13', hours: 160, handsOn: true,
    purpose: 'residency', addressee: 'Dear Program Director', level: 4,
    ratings: { attendance: 4, knowledge: 5, performance: 5, diligence: 5, professionalism: 4, curiosity: 4 }, custom: [{ name: 'Procedural curiosity', score: 5 }],
    rem1: 'He took histories on his own, presented them cleanly and was right about the diagnosis more than once.',
    rem2: 'He stayed late to help me finish dictations — nobody asked him to.',
    thrive: 'as a hospitalist or in a university program', comparison: 'among the best' } },
  { name: 'D: she, general, shadowing, reservations, low ratings', st: {
    mentorName: 'Dr. Lee', studentName: 'Ava Chen', pronouns: 'she', rotationType: 'shadowing', rotationSpecialty: 'cardiology', startDate: '2026-12-07', endDate: '2026-12-09', hours: 12,
    purpose: 'general', level: 1, ratings: { attendance: 3, knowledge: 3, diligence: 4, professionalism: 4, communication: 2, curiosity: 2 },
    rem1: 'ava is polite and was always where she said she would be', rem2: 'she needs more time before she is comfortable with patients' } }
];
if (require.main === module) {
  for (const s of samples) {
    const r = L.generate(s.st);
    console.log('=== ' + s.name + ' (' + r.wordCount + ' words) ===');
    console.log(r.subject + '\n' + r.salutation + '\n\n' + r.paragraphs.join('\n\n'));
    if (r.notes.length) console.log('NOTES: ' + r.notes.join(' | '));
    console.log();
  }
}
module.exports = samples;
