/* ShadovMentor letter writer: form, live preview, print and email. Everything runs in the browser. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var L = window.LetterGen, C = window.SMCommon;
  var TEXT = ['mentorName','mentorCredentials','mentorSpecialty','hospital','mentorEmail','mentorPhone','studentName','studentEmail',
    'rotationType','rotationSpecialty','startDate','endDate','hours','purpose','addressee','letterDate','rem1','rem2','rem3','moment','comparison','thrive','topMargin'];
  var STORE = 'sm-lor-draft-v1';
  var dirty = false, customN = 0, timer = null;
  var page = $('page'), bodyEl = $('letterBody');
  var SCALE_LABELS = L.LABELS;

  // ---------- ratings UI ----------
  function pills(name, withNo) {
    var h = '';
    for (var i = 1; i <= 5; i++) {
      h += '<label class="pill" title="' + SCALE_LABELS[i - 1] + '"><input type="radio" name="' + name + '" value="' + i + '" aria-label="' + i + ', ' + SCALE_LABELS[i - 1] + '"><span>' + i + '</span></label>';
    }
    if (withNo) h += '<label class="pill no"><input type="radio" name="' + name + '" value="no"><span>Not observed</span></label>';
    return h;
  }
  function wireReadout(fs) {
    var out = fs.querySelector('.rate-read');
    fs.addEventListener('change', function () {
      var c = fs.querySelector('input[type=radio]:checked');
      out.textContent = !c ? '' : c.value === 'no' ? 'Not observed' : c.value + ' ' + SCALE_LABELS[+c.value - 1];
    });
  }
  function buildRatings() {
    var host = $('ratings');
    L.AREAS.forEach(function (a) {
      var fs = document.createElement('fieldset');
      fs.className = 'rating'; fs.dataset.id = a.id;
      fs.innerHTML = '<legend>' + a.label + '</legend><div class="rate-opts">' + pills('rate-' + a.id, true) + '<span class="rate-read" aria-hidden="true"></span></div>';
      host.appendChild(fs); wireReadout(fs);
    });
  }
  function addCustom(name, score) {
    var id = 'c' + (customN++), host = $('ratings');
    var fs = document.createElement('fieldset');
    fs.className = 'rating custom'; fs.dataset.cid = id;
    fs.innerHTML = '<legend class="sr">Custom indicator</legend><div class="custom-head"><input type="text" class="cname" aria-label="Name of your indicator" placeholder="Name of indicator, e.g. Procedural curiosity">' +
      '<button type="button" class="btn ghost rm" aria-label="Remove this indicator">Remove</button></div><div class="rate-opts">' + pills('rate-' + id, true) + '<span class="rate-read" aria-hidden="true"></span></div>';
    host.appendChild(fs); wireReadout(fs);
    fs.querySelector('.cname').value = name || '';
    if (score) { var r = fs.querySelector('input[value="' + score + '"]'); if (r) { r.checked = true; fs.dispatchEvent(new Event('change')); } }
    fs.querySelector('.rm').addEventListener('click', function () { fs.remove(); schedule(); });
    return fs;
  }
  var srStyle = document.createElement('style');
  srStyle.textContent = '.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}';
  document.head.appendChild(srStyle);

  function rv(fs) {
    var c = fs.querySelector('input[type=radio]:checked');
    if (!c) return undefined;
    return c.value === 'no' ? 'no' : +c.value;
  }

  // ---------- state ----------
  function radio(name) { var c = document.querySelector('input[name="' + name + '"]:checked'); return c ? c.value : ''; }
  function getState() {
    var st = {};
    TEXT.forEach(function (k) { st[k] = $(k).value; });
    st.pronouns = radio('pronouns') || 'they';
    st.level = radio('level');
    st.handsOn = $('handsOn').checked;
    st.ratings = {};
    document.querySelectorAll('#ratings fieldset.rating:not(.custom)').forEach(function (fs) { st.ratings[fs.dataset.id] = rv(fs); });
    st.custom = [];
    document.querySelectorAll('#ratings fieldset.custom').forEach(function (fs) { st.custom.push({ name: fs.querySelector('.cname').value, score: rv(fs) }); });
    return st;
  }
  function setRadio(name, v) { var r = document.querySelector('input[name="' + name + '"][value="' + v + '"]'); if (r) r.checked = true; }
  function setState(st) {
    TEXT.forEach(function (k) { if (st[k] != null) $(k).value = st[k]; });
    if (st.pronouns) setRadio('pronouns', st.pronouns);
    if (st.level) setRadio('level', st.level);
    if (st.handsOn != null) $('handsOn').checked = !!st.handsOn;
    document.querySelectorAll('#ratings fieldset.rating:not(.custom)').forEach(function (fs) {
      var v = st.ratings && st.ratings[fs.dataset.id];
      fs.querySelectorAll('input').forEach(function (i) { i.checked = false; });
      if (v) { var r = fs.querySelector('input[value="' + v + '"]'); if (r) r.checked = true; }
      fs.dispatchEvent(new Event('change'));
    });
    document.querySelectorAll('#ratings fieldset.custom').forEach(function (fs) { fs.remove(); });
    (st.custom || []).forEach(function (c) { addCustom(c.name, typeof c.score === 'number' ? c.score : 0); });
  }

  // ---------- render ----------
  function todayISO() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function renderSignature(st) {
    var name = (st.mentorName || '[Your name]') + (st.mentorCredentials ? ', ' + st.mentorCredentials : '');
    var lines = ['Sincerely,', '<div class="sp"></div>', '<div class="nm">' + esc(name) + '</div>'];
    if (st.mentorSpecialty) lines.push(esc(st.mentorSpecialty.charAt(0).toUpperCase() + st.mentorSpecialty.slice(1)));
    if (st.hospital) lines.push(esc(st.hospital));
    if (st.mentorEmail) lines.push(esc(st.mentorEmail));
    if (st.mentorPhone) lines.push(esc(st.mentorPhone));
    $('sig').innerHTML = lines.map(function (l) { return l.indexOf('<') === 0 ? l : '<div>' + l + '</div>'; }).join('');
  }
  function setBody(res) {
    bodyEl.innerHTML = '';
    var p = document.createElement('p'); p.textContent = res.salutation; bodyEl.appendChild(p);
    res.paragraphs.forEach(function (t) { var q = document.createElement('p'); q.textContent = t; bodyEl.appendChild(q); });
  }
  function bodyText() { return Array.prototype.map.call(bodyEl.children, function (p) { return p.textContent.trim(); }).filter(Boolean).join('\n\n'); }

  function fit() {
    var sizes = [11, 10.5, 10, 9.5, 9], ok = false;
    for (var i = 0; i < sizes.length; i++) {
      page.style.fontSize = sizes[i] + 'pt';
      if (page.scrollHeight <= page.clientHeight + 1) { ok = true; break; }
    }
    return { ok: ok, size: parseFloat(page.style.fontSize) };
  }
  function scale() {
    var wrap = $('pageWrap'), avail = $('preview-col').clientWidth || 816, sc = Math.min(1, avail / 816);
    page.style.transform = sc < 1 ? 'scale(' + sc + ')' : 'none';
    wrap.style.width = Math.round(816 * sc) + 'px';
    wrap.style.height = Math.round(1054 * sc) + 'px';
  }
  function applyLayout() {
    var lay = radio('layout') || 'sm';
    page.className = 'page layout-' + lay;
    $('ownControls').hidden = lay !== 'own';
    document.querySelectorAll('input[name="layout2"]').forEach(function (r) { r.checked = r.value === lay; });
    var m = parseFloat($('topMargin').value);
    page.style.paddingTop = lay === 'own' ? (isNaN(m) ? 1.6 : Math.max(0, Math.min(4, m))) + 'in' : '';
  }

  function refresh() {
    applyLayout();
    var st = getState();
    var res = L.generate(st);
    $('pDate').textContent = L.longDate(st.letterDate) || '';
    $('pRe').textContent = res.subject;
    if (!dirty) setBody(res);
    renderSignature(st);
    var f = fit();
    var chips = '';
    res.notes.forEach(function (n) { chips += '<span class="chip warn">' + esc(n) + '</span>'; });
    if (!f.ok) chips += '<span class="chip warn">Too long for one page: shorten the text</span>';
    var wc = dirty ? bodyText().split(/\s+/).filter(Boolean).length : res.wordCount;
    chips += '<span class="chip ok">' + wc + ' words' + (f.ok ? ', fits one page' : '') + '</span>';
    $('status').innerHTML = chips;
    $('regen').hidden = !dirty;
    scale();
    saveDraft();
  }
  function schedule() { clearTimeout(timer); timer = setTimeout(refresh, 120); }

  // ---------- draft ----------
  function saveDraft() {
    try {
      if (!$('keepDraft').checked) { localStorage.removeItem(STORE); return; }
      localStorage.setItem(STORE, JSON.stringify({ st: getState(), layout: radio('layout'), dirty: dirty, body: dirty ? Array.prototype.map.call(bodyEl.children, function (p) { return p.textContent; }) : null, keep: true }));
    } catch (e) { /* storage may be blocked */ }
  }
  function loadDraft() {
    try {
      var d = JSON.parse(localStorage.getItem(STORE) || 'null');
      if (!d || !d.keep) return false;
      $('keepDraft').checked = true; setState(d.st); if (d.layout) setRadio('layout', d.layout);
      if (d.dirty && d.body) { dirty = true; bodyEl.innerHTML = ''; d.body.forEach(function (t) { var p = document.createElement('p'); p.textContent = t; bodyEl.appendChild(p); }); }
      return true;
    } catch (e) { return false; }
  }

  // ---------- request link prefill ----------
  function showBanner(data) {
    var who = data.studentName || 'your student';
    $('bannerTitle').textContent = 'ShadovMentor is requesting your end-of-rotation review for ' + who;
    $('requestBanner').hidden = false;
  }

  var DEMOS = [
    { mentorName: 'Dr. Priya Nair', mentorCredentials: 'MD', mentorSpecialty: 'nephrology', hospital: "Henrico Doctors' Hospital", mentorEmail: 'pnair@example.org', mentorPhone: '',
      studentName: 'Maria Lopez', studentEmail: 'maria@example.org', pronouns: 'she', rotationType: 'observership', rotationSpecialty: 'nephrology', startDate: '2026-11-16', endDate: '2026-12-18', hours: '80',
      purpose: 'medical school', addressee: 'To the Admissions Committee', level: '3',
      ratings: { attendance: 5, knowledge: 4, performance: 5, diligence: 5, professionalism: 5, communication: 4, curiosity: 5, teamwork: 4, empathy: 5 },
      rem1: 'she asked to sit in on the dialysis unit rounds on her own time and came back with questions about access care that i had to look up',
      rem2: 'Patients with chronic kidney disease are often anxious and she was good at sitting with them, not rushing.',
      moment: 'When a patient with new-onset kidney failure started crying in clinic, Maria quietly brought tissues and stayed in the room while I explained the plan.',
      comparison: 'top 5%', thrive: 'a busy outpatient clinic with long-term patients' },
    { mentorName: 'Dr. Sam Okafor', mentorCredentials: 'MD', mentorSpecialty: 'internal medicine', hospital: 'Bon Secours Family Practice', mentorEmail: 'sokafor@example.org', mentorPhone: '804-555-0100',
      studentName: 'Jordan Reyes', studentEmail: 'jordan@example.org', pronouns: 'they', rotationType: 'shadowing', rotationSpecialty: 'primary care', startDate: '2026-12-01', endDate: '2026-12-12', hours: '40',
      purpose: 'PA school', addressee: 'To Whom It May Concern', level: '2',
      ratings: { attendance: 5, knowledge: 3, performance: 4, diligence: 4, professionalism: 5, communication: 2, curiosity: 3, teamwork: 5, empathy: 'no' },
      rem1: 'Jordan was on time every single day and helped the medical assistants room patients when things got busy.',
      rem2: 'Quiet at first, but by the second week they were asking why we chose one blood pressure medicine over another.',
      moment: '', comparison: 'above average', thrive: '' }
  ];

  function clearAll() {
    document.getElementById('form').reset();
    document.querySelectorAll('#ratings fieldset.custom').forEach(function (f) { f.remove(); });
    document.querySelectorAll('#ratings .rate-read').forEach(function (r) { r.textContent = ''; });
    $('ownLogo').hidden = true; $('ownLogo').removeAttribute('src');
    $('letterDate').value = todayISO(); $('addressee').value = 'To the Admissions Committee';
    dirty = false; $('requestBanner').hidden = true;
    try { localStorage.removeItem(STORE); } catch (e) {}
    if (history.replaceState) history.replaceState(null, '', location.pathname);
    refresh();
  }

  // ---------- mail and print ----------
  function mailto() {
    var st = getState(), who = st.studentName || 'the student', me = st.mentorName || 'your mentor';
    var to = ['admin@shadovmentor.com'].concat(st.studentEmail ? [st.studentEmail.trim()] : []).join(',');
    var subj = 'Letter of recommendation for ' + who + ' from ' + me;
    var body = 'Hello,\n\nAttached is my letter of recommendation for ' + who + ', from the ' + st.rotationType + ' with me' +
      (st.hospital ? ' at ' + st.hospital : '') + '.\n\n[Please attach the PDF you saved before sending.]\n\n' + me + (st.mentorEmail ? '\n' + st.mentorEmail : '');
    window.location.href = 'mailto:' + to + '?subject=' + encodeURIComponent(subj) + '&body=' + encodeURIComponent(body);
  }
  function printAs(lay) {
    setRadio('layout', lay); refresh();
    var t = document.title; document.title = 'Letter - ' + ($('studentName').value || 'student').replace(/[^\w\- ]+/g, '');
    window.print(); setTimeout(function () { document.title = t; }, 500);
  }

  // ---------- wire up ----------
  buildRatings();
  $('letterDate').value = todayISO();
  var loc = C.parseLocation(window.location);
  var fromLink = loc.hasRequest;
  if (fromLink) {
    setState(loc.data); showBanner(loc.data);
    if (loc.data.studentName) document.title = 'Review for ' + loc.data.studentName + ' | ShadovMentor';
  } else if (loc.extras.demo) {
    var dn = Math.max(0, Math.min(DEMOS.length - 1, (+loc.extras.demo || 1) - 1)); setState(DEMOS[dn]);
  } else { loadDraft(); }
  if (loc.extras.layout === 'own') { setRadio('layout', 'own'); if (loc.extras.margin) $('topMargin').value = loc.extras.margin; }

  $('form').addEventListener('input', schedule);
  $('form').addEventListener('change', schedule);
  $('form').addEventListener('submit', function (e) { e.preventDefault(); });
  $('addCustom').addEventListener('click', function () { var f = addCustom(); f.querySelector('.cname').focus(); schedule(); });
  document.querySelectorAll('input[name="layout2"]').forEach(function (r) { r.addEventListener('change', function () { setRadio('layout', r.value); refresh(); }); });
  bodyEl.addEventListener('input', function () { dirty = true; refresh(); });
  bodyEl.addEventListener('paste', function (e) { e.preventDefault(); var t = (e.clipboardData || window.clipboardData).getData('text'); document.execCommand('insertText', false, t); });
  $('regen').addEventListener('click', function () { dirty = false; refresh(); });
  $('printSm').addEventListener('click', function () { printAs('sm'); });
  $('printOwn').addEventListener('click', function () { printAs('own'); });
  $('mailBtn').addEventListener('click', mailto);
  $('clearAll').addEventListener('click', function () { if (window.confirm('Clear every field and any saved draft on this device?')) clearAll(); });
  $('demo').addEventListener('click', function () { if (!window.confirm('Replace the form with sample data?')) return; dirty = false; setState(DEMOS[0]); refresh(); });
  $('keepDraft').addEventListener('change', saveDraft);
  $('logoFile').addEventListener('change', function () {
    var f = this.files && this.files[0]; if (!f) { $('ownLogo').hidden = true; return; }
    var rd = new FileReader();
    rd.onload = function () { $('ownLogo').src = rd.result; $('ownLogo').hidden = false; refresh(); };
    rd.readAsDataURL(f);
  });
  window.addEventListener('resize', scale);
  window.addEventListener('beforeprint', function () { fit(); });
  refresh();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(refresh);
})();
