/* Staff page: builds the mentor link, email text and SMS text. Runs only in the browser. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var C = window.SMCommon;
  var FIELDS = ['mentorName','mentorEmail','mentorPhone','mentorSpecialty','hospital','studentName','studentEmail','rotationType','rotationSpecialty','startDate','endDate','hours'];
  var dirty = { subject: false, emailBody: false, smsBody: false };
  var MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];

  function dstr(iso) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); return m ? MONTHS[+m[2] - 1] + ' ' + (+m[3]) + ', ' + m[1] : ''; }
  function defaultBase() { return new URL('index.html', window.location.href).href; }
  function pron() { var c = document.querySelector('input[name="pronouns"]:checked'); return c ? c.value : ''; }
  function data() { var d = {}; FIELDS.forEach(function (k) { d[k] = $(k).value; }); d.pronouns = pron(); return d; }
  function firstName(n) { return String(n || '').replace(/^(dr|mr|ms|mrs)\.?\s+/i, '').split(/\s+/)[0] || 'there'; }
  function greet(n) { n = String(n || '').trim(); return n ? n : 'there'; }
  function rotWord(t) { return t === 'clinical rotation' ? 'clinical rotation' : t || 'rotation'; }

  function build() {
    var d = data(), stu = d.studentName.trim() || 'your student', link = C.buildLink($('baseUrl').value || defaultBase(), d);
    var missing = !d.pronouns;
    $('pronField').classList.toggle('missing', missing);
    $('pronMsg').hidden = !missing;
    document.querySelector('.two > div').classList.toggle('is-disabled', missing);
    if (missing) link = '';
    $('link').value = missing ? '' : link; $('openLink').href = missing ? '#' : link;
    $('openLink').setAttribute('aria-disabled', missing ? 'true' : 'false');
    if (missing) $('link').placeholder = 'Choose the student\'s pronouns to build the link';
    var when = d.startDate && d.endDate ? ' from ' + dstr(d.startDate) + ' to ' + dstr(d.endDate) : '';
    var spec = d.rotationSpecialty || d.mentorSpecialty;
    var subject = 'Your end-of-rotation review for ' + stu + ' (ShadovMentor)';
    var email = 'Hello ' + greet(d.mentorName) + ',\n\n' +
      'Thank you for taking ' + stu + ' into your practice for the ' + rotWord(d.rotationType) + (spec ? ' in ' + spec : '') + when + '. We know the time you give is a real gift to a student.\n\n' +
      'When you have a few minutes, would you rate and review ' + stu + '? This is your personal link:\n\n' + link + '\n\n' +
      'It opens a short form with the rotation details already filled in. You will:\n' +
      '1. Rate a few areas, such as attendance, knowledge and diligence, on a 1 to 5 scale.\n' +
      '2. Add two or three remarks in your own words.\n' +
      '3. Check the student\'s pronouns, let it draft the letter, change any wording you like, add your signature if you wish, then print it or save it as a PDF, on our letterhead or yours.\n' +
      '4. Email the letter to yourself first to review it.\n' +
      '5. Then send the PDF to ' + stu + (d.studentEmail ? ' (' + d.studentEmail + ')' : '') + ' and to admin@shadovmentor.com.\n\n' +
      'Nothing you type is stored or sent anywhere. The form runs entirely in your browser, so the letter stays with you until you email the PDF yourself.\n\n' +
      'If anything is unclear, just reply to this note. Thank you again for mentoring with us.\n\n' +
      'Warm regards,\n' + ($('sender').value || 'The ShadovMentor team') + '\nShadovMentor | shadovmentor.com';
    var sms = 'Hi ' + (d.mentorName ? greet(d.mentorName) : 'there') + ', this is ShadovMentor. Thank you for hosting ' + stu + '! When you have a few minutes, please rate and review ' + stu + ' here: ' + link +
      '  It drafts the letter for you. Then email the letter to yourself to review, and send the PDF to ' + (d.studentName ? firstName(d.studentName) : 'the student') + ' and admin@shadovmentor.com. Thank you!';
    if (missing) {
      if (!dirty.subject) $('subject').value = '';
      if (!dirty.emailBody) $('emailBody').value = '';
      if (!dirty.smsBody) $('smsBody').value = '';
      updateLinks();
      return;
    }
    if (!dirty.subject) $('subject').value = subject;
    if (!dirty.emailBody) $('emailBody').value = email;
    if (!dirty.smsBody) $('smsBody').value = sms;
    updateLinks();
  }
  function updateLinks() {
    var d = data();
    $('mailLink').href = 'mailto:' + encodeURIComponent(d.mentorEmail.trim()).replace('%40', '@') + '?subject=' + encodeURIComponent($('subject').value) + '&body=' + encodeURIComponent($('emailBody').value);
    var num = d.mentorPhone.replace(/[^\d+]/g, '');
    $('smsLink').href = 'sms:' + num + '?&body=' + encodeURIComponent($('smsBody').value);
  }

  document.querySelectorAll('[data-copy]').forEach(function (b) {
    b.addEventListener('click', function () {
      var el = $(b.dataset.copy), note = b.parentElement.querySelector('.copied');
      function ok() { note.textContent = 'Copied'; setTimeout(function () { note.textContent = ''; }, 1800); }
      function fallback() { el.focus(); el.select(); try { document.execCommand('copy'); ok(); } catch (e) { note.textContent = 'Press Ctrl+C to copy'; } }
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(el.value).then(ok, fallback); else fallback();
    });
  });
  $('baseUrl').value = defaultBase();
  ['subject', 'emailBody', 'smsBody'].forEach(function (k) { $(k).addEventListener('input', function () { dirty[k] = true; updateLinks(); }); });
  $('rf').addEventListener('input', build);
  $('rf').addEventListener('change', build);
  $('openLink').addEventListener('click', function (e) { if (!pron()) { e.preventDefault(); $('pronField').scrollIntoView({ behavior: 'smooth', block: 'center' }); } });
  $('reset').addEventListener('click', function () { $('rf').reset(); $('baseUrl').value = defaultBase(); dirty = { subject: false, emailBody: false, smsBody: false }; build(); });
  $('example').addEventListener('click', function () {
    var ex = { mentorName: 'Dr. Alex Morgan', mentorEmail: 'amorgan@example.org', mentorPhone: '804-555-0123', mentorSpecialty: 'internal medicine', hospital: "Riverside Medical Center",
      studentName: 'Jamie Carter', studentEmail: 'jamie@example.org', pronouns: 'they', rotationType: 'observership', rotationSpecialty: 'internal medicine', startDate: '2026-11-16', endDate: '2026-12-18', hours: '120' };
    Object.keys(ex).forEach(function (k) { if (k !== 'pronouns') $(k).value = ex[k]; });
    var pr = document.querySelector('input[name="pronouns"][value="' + ex.pronouns + '"]'); if (pr) pr.checked = true;
    dirty = { subject: false, emailBody: false, smsBody: false }; build();
  });
  // Allow this page to be prefilled the same way as the letter form
  var loc = C.parseLocation(window.location);
  if (loc.hasRequest) Object.keys(loc.data).forEach(function (k) {
    if (k === 'pronouns') { var pr = document.querySelector('input[name="pronouns"][value="' + loc.data[k] + '"]'); if (pr) pr.checked = true; }
    else if ($(k)) $(k).value = loc.data[k];
  });
  build();
})();
