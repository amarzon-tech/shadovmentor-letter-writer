/* ShadovMentor letter writer: form, live preview, print and email. Everything runs in the browser. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var L = window.LetterGen, C = window.SMCommon;
  var TEXT = ['mentorName','mentorCredentials','mentorSpecialty','hospital','mentorEmail','mentorPhone','studentName','studentEmail',
    'rotationType','rotationSpecialty','startDate','endDate','hours','purpose','addressee','letterDate','rem1','rem2','rem3','moment','comparison','thrive','topMargin'];
  var STORE = 'sm-lor-draft-v1';
  var dirty = false, customN = 0, timer = null;
  var REMARK_FIELDS = ['rem1', 'rem2', 'rem3', 'moment', 'comparison', 'thrive'];
  // Signature lives only in this tab (and in the optional draft on this device). Never in the URL.
  var sig = { mode: 'none', typed: '', drawn: '' };
  var step1Done = false;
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
      fs.innerHTML = '<legend>' + a.label + '</legend>' + (a.note ? '<p class="hint rate-note">' + a.note + '</p>' : '') +
        '<div class="rate-opts">' + pills('rate-' + a.id, true) + '<span class="rate-read" aria-hidden="true"></span></div>';
      if (a.defaultNo) fs.dataset.defaultNo = '1';
      host.appendChild(fs); wireReadout(fs);
      if (a.defaultNo) { var no = fs.querySelector('input[value="no"]'); no.checked = true; no.defaultChecked = true; fs.dispatchEvent(new Event('change')); }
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
    st.pronouns = radio('pronouns') || '';
    st.level = radio('level');
    st.handsOn = $('handsOn').checked;
    st.ratings = {};
    document.querySelectorAll('#ratings fieldset.rating:not(.custom)').forEach(function (fs) { st.ratings[fs.dataset.id] = rv(fs); });
    st.custom = [];
    document.querySelectorAll('#ratings fieldset.custom').forEach(function (fs) { st.custom.push({ name: fs.querySelector('.cname').value, score: rv(fs) }); });
    return st;
  }
  function setRadio(name, v) { var r = document.querySelector('input[name="' + name + '"][value="' + v + '"]'); if (r) r.checked = true; }
  function clearRadio(name) { document.querySelectorAll('input[name="' + name + '"]').forEach(function (r) { r.checked = false; }); }
  function pronounsChosen() { return !!radio('pronouns'); }
  function setState(st) {
    TEXT.forEach(function (k) { if (st[k] != null) $(k).value = st[k]; });
    if (st.pronouns && /^(he|she|they)$/.test(st.pronouns)) setRadio('pronouns', st.pronouns); else if (!st.pronouns) clearRadio('pronouns');
    if (st.level) setRadio('level', st.level);
    if (st.handsOn != null) $('handsOn').checked = !!st.handsOn;
    document.querySelectorAll('#ratings fieldset.rating:not(.custom)').forEach(function (fs) {
      var v = st.ratings && st.ratings[fs.dataset.id];
      fs.querySelectorAll('input').forEach(function (i) { i.checked = false; });
      if (v) { var r = fs.querySelector('input[value="' + v + '"]'); if (r) r.checked = true; }
      else if (fs.dataset.defaultNo) { var d = fs.querySelector('input[value="no"]'); if (d) d.checked = true; }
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
    var lines = ['Sincerely,'];
    var img = sig.mode === 'drawn' ? sig.drawn : '';
    var typed = sig.mode === 'typed' ? (sig.typed || st.mentorName || '').trim() : '';
    if (img) lines.push('<img class="sig-img" alt="Signature of ' + esc(st.mentorName || 'the mentor') + '" src="' + img + '">');
    else if (typed) lines.push('<div class="sig-typed">' + esc(typed) + '</div>');
    else lines.push('<div class="sp"></div>');
    lines.push('<div class="nm">' + esc(name) + '</div>');
    if (img || typed) {
      var d = L.longDate(st.letterDate) || '';
      lines.push('<div class="sig-note">Electronic signature of ' + esc(st.mentorName || '[Your name]') + (d ? ', ' + esc(d) : '') + '</div>');
    }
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

  function checkRemarkPronouns(st) {
    var box = $('pronWarn');
    if (!st.pronouns) { box.hidden = true; return; }
    var found = [];
    REMARK_FIELDS.forEach(function (k) {
      L.findPronounMismatches(st[k], st.pronouns).forEach(function (x) { if (found.indexOf(x.word.toLowerCase()) < 0) found.push(x.word.toLowerCase()); });
    });
    if (!found.length) { box.hidden = true; return; }
    var label = { he: 'He/him', she: 'She/her', they: 'They/them' }[st.pronouns];
    $('pronWarnText').textContent = 'Your remarks use ' + found.map(function (w) { return '"' + w + '"'; }).join(', ') +
      ', but the student\'s pronouns are ' + label + '. If those words refer to the student, fix them with one tap. If they refer to someone else, leave them.';
    box.hidden = false;
  }

  function setBlocked(blocked) {
    page.classList.toggle('blocked', blocked);
    $('needPron').hidden = !blocked;
    $('pronounBox').classList.toggle('missing', blocked);
    ['printSm', 'printOwn', 'mailMe', 'mailBtn'].forEach(function (id) { $(id).setAttribute('aria-disabled', blocked ? 'true' : 'false'); $(id).classList.toggle('is-disabled', blocked); });
  }
  function requirePronouns() {
    if (pronounsChosen()) return true;
    $('pronounBox').classList.add('missing', 'shake');
    setTimeout(function () { $('pronounBox').classList.remove('shake'); }, 600);
    $('pronounBox').scrollIntoView({ behavior: 'smooth', block: 'center' });
    var first = document.querySelector('input[name="pronouns"]');
    if (first) first.focus({ preventScroll: true });
    $('pronMsg').textContent = 'Please choose the student\'s pronouns (He/him, She/her or They/them) before previewing, printing or emailing the letter.';
    return false;
  }

  function refresh() {
    applyLayout();
    var st = getState();
    checkRemarkPronouns(st);
    renderSigControls();
    if (!st.pronouns) {
      setBlocked(true);
      $('pDate').textContent = L.longDate(st.letterDate) || '';
      $('pRe').textContent = '';
      if (!dirty) bodyEl.innerHTML = '';
      renderSignature(st);
      $('status').innerHTML = '<span class="chip warn">Choose the student\'s pronouns to see the letter</span>';
      $('regen').hidden = !dirty;
      scale();
      saveDraft();
      return;
    }
    setBlocked(false);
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
      localStorage.setItem(STORE, JSON.stringify({ st: getState(), layout: radio('layout'), sig: sig, dirty: dirty, body: dirty ? Array.prototype.map.call(bodyEl.children, function (p) { return p.textContent; }) : null, keep: true }));
    } catch (e) { /* storage may be blocked */ }
  }
  function loadDraft() {
    try {
      var d = JSON.parse(localStorage.getItem(STORE) || 'null');
      if (!d || !d.keep) return false;
      $('keepDraft').checked = true; setState(d.st); if (d.layout) setRadio('layout', d.layout);
      if (d.sig && typeof d.sig === 'object') { sig.mode = /^(none|typed|drawn)$/.test(d.sig.mode) ? d.sig.mode : 'none'; sig.typed = String(d.sig.typed || ''); sig.drawn = /^data:image\/png;base64,/.test(d.sig.drawn || '') ? d.sig.drawn : ''; setRadio('sigMode', sig.mode); $('typedSig').value = sig.typed; if (sig.drawn) redrawPad(sig.drawn); }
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
    sig = { mode: 'none', typed: '', drawn: '' }; setRadio('sigMode', 'none'); $('typedSig').value = ''; clearPad();
    step1Done = false; $('mailBtn').classList.remove('primary');
    $('letterDate').value = todayISO(); $('addressee').value = 'To the Admissions Committee';
    dirty = false; $('requestBanner').hidden = true;
    try { localStorage.removeItem(STORE); } catch (e) {}
    if (history.replaceState) history.replaceState(null, '', location.pathname);
    refresh();
  }

  // ---------- mail and print ----------
  function letterPlainText() {
    var st = getState();
    var sigLines = ['Sincerely,', '', (st.mentorName || '') + (st.mentorCredentials ? ', ' + st.mentorCredentials : '')];
    if (st.mentorSpecialty) sigLines.push(st.mentorSpecialty.charAt(0).toUpperCase() + st.mentorSpecialty.slice(1));
    if (st.hospital) sigLines.push(st.hospital);
    return [L.longDate(st.letterDate) || '', $('pRe').textContent, '', bodyText(), '', sigLines.join('\n')].join('\n');
  }
  function limitBody(b) {
    // Some mail apps cut off very long mailto links. Keep the body within a safe size.
    if (encodeURIComponent(b).length <= 1800) return b;
    return b.slice(0, 1100) + '\n\n[The letter continues in the saved PDF.]';
  }
  function mailSelf() {
    if (!requirePronouns()) return;
    refresh();
    var st = getState(), who = st.studentName || 'the student';
    if (!st.mentorEmail.trim()) {
      window.alert('Add your email under "Your email" so the letter can be sent to you.');
      $('mentorEmail').focus(); $('mentorEmail').scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    var subj = 'Your letter for ' + who + ' - review before sending';
    var body = 'Here is your letter for ' + who + ' to review.\n\n' +
      'Please read it, and change anything you like. If you saved the letter as a PDF, attach the PDF to this email so you have the signed copy.\n' +
      'When you are happy with it, go back to the letter writer and use "2. Send to the student and ShadovMentor".\n\n' +
      '----------\n\n' + letterPlainText();
    step1Done = true;
    $('mailBtn').classList.add('primary');
    $('sendHint').textContent = 'Step 1 opened. After you have reviewed the letter, use step 2 to send it to the student and ShadovMentor.';
    window.location.href = 'mailto:' + encodeURIComponent(st.mentorEmail.trim()).replace('%40', '@') + '?subject=' + encodeURIComponent(subj) + '&body=' + encodeURIComponent(limitBody(body));
  }
  function mailto() {
    if (!requirePronouns()) return;
    var st = getState(), who = st.studentName || 'the student', me = st.mentorName || 'your mentor';
    var to = ['admin@shadovmentor.com'].concat(st.studentEmail ? [st.studentEmail.trim()] : []).join(',');
    var subj = 'Letter of recommendation for ' + who + ' from ' + me;
    var body = 'Hello,\n\nAttached is my letter of recommendation for ' + who + ', from the ' + st.rotationType + ' with me' +
      (st.hospital ? ' at ' + st.hospital : '') + '.\n\n[Please attach the PDF you saved before sending.]\n\n' + me + (st.mentorEmail ? '\n' + st.mentorEmail : '');
    window.location.href = 'mailto:' + to + '?subject=' + encodeURIComponent(subj) + '&body=' + encodeURIComponent(body);
  }
  function printAs(lay) {
    if (!requirePronouns()) return;
    setRadio('layout', lay); refresh();
    var t = document.title; document.title = 'Letter - ' + ($('studentName').value || 'student').replace(/[^\w\- ]+/g, '');
    window.print(); setTimeout(function () { document.title = t; }, 500);
  }


  // ---------- pronoun fix ----------
  function fixRemarkPronouns() {
    var chosen = radio('pronouns');
    if (!chosen) return;
    REMARK_FIELDS.forEach(function (k) { $(k).value = L.swapPronouns($(k).value, chosen); });
    if (dirty && window.confirm('You edited the letter text directly. Regenerate the letter from the form so the fix shows everywhere?')) dirty = false;
    refresh();
  }

  // ---------- signature ----------
  var pad = $('sigPad'), padCtx = pad.getContext('2d'), drawing = false, padDirty = false, lastPt = null;
  function setupPad() {
    var ratio = Math.max(1, window.devicePixelRatio || 1);
    var w = pad.clientWidth || 600, h = Math.round(w / 3);
    pad.style.height = h + 'px';
    pad.width = Math.round(w * ratio); pad.height = Math.round(h * ratio);
    padCtx.setTransform(ratio, 0, 0, ratio, 0, 0);
    padCtx.lineWidth = 2.2; padCtx.lineCap = 'round'; padCtx.lineJoin = 'round'; padCtx.strokeStyle = '#14213d';
  }
  function pt(e) { var r = pad.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  function clearPad() { padCtx.save(); padCtx.setTransform(1, 0, 0, 1, 0, 0); padCtx.clearRect(0, 0, pad.width, pad.height); padCtx.restore(); padDirty = false; sig.drawn = ''; }
  function redrawPad(src) {
    var im = new Image();
    im.onload = function () {
      padCtx.save(); padCtx.setTransform(1, 0, 0, 1, 0, 0); padCtx.clearRect(0, 0, pad.width, pad.height);
      var sc = Math.min(pad.width / im.width, pad.height / im.height);
      padCtx.drawImage(im, 0, 0, im.width * sc, im.height * sc); padCtx.restore(); padDirty = true;
    };
    im.src = src;
  }
  // Crop the drawing to its ink and export a small transparent PNG.
  function exportPad() {
    var w = pad.width, h = pad.height, data = padCtx.getImageData(0, 0, w, h).data;
    var minX = w, minY = h, maxX = -1, maxY = -1;
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] > 10) { if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; }
    }
    if (maxX < 0) return '';
    var m = 6; minX = Math.max(0, minX - m); minY = Math.max(0, minY - m); maxX = Math.min(w - 1, maxX + m); maxY = Math.min(h - 1, maxY + m);
    var cw = maxX - minX + 1, ch = maxY - minY + 1;
    var out = document.createElement('canvas');
    var scale = Math.min(1, 900 / cw); out.width = Math.round(cw * scale); out.height = Math.round(ch * scale);
    out.getContext('2d').drawImage(pad, minX, minY, cw, ch, 0, 0, out.width, out.height);
    return out.toDataURL('image/png');
  }
  function renderSigControls() {
    sig.mode = radio('sigMode') || 'none';
    $('typedSigBox').hidden = sig.mode !== 'typed';
    $('drawnSigBox').hidden = sig.mode !== 'drawn';
    sig.typed = $('typedSig').value;
    if (sig.mode === 'typed') $('typedSample').textContent = (sig.typed || $('mentorName').value || 'Your name').trim();
  }
  function wirePad() {
    setupPad();
    pad.addEventListener('pointerdown', function (e) {
      e.preventDefault(); drawing = true; lastPt = pt(e);
      try { pad.setPointerCapture(e.pointerId); } catch (x) {}
      padCtx.beginPath(); padCtx.arc(lastPt.x, lastPt.y, 1.1, 0, Math.PI * 2); padCtx.fillStyle = '#14213d'; padCtx.fill();
      padDirty = true;
    });
    pad.addEventListener('pointermove', function (e) {
      if (!drawing) return;
      e.preventDefault();
      var p = pt(e);
      padCtx.beginPath(); padCtx.moveTo(lastPt.x, lastPt.y); padCtx.lineTo(p.x, p.y); padCtx.stroke();
      lastPt = p;
    });
    function end() { if (!drawing) return; drawing = false; sig.drawn = exportPad(); refresh(); }
    pad.addEventListener('pointerup', end);
    pad.addEventListener('pointercancel', end);
    pad.addEventListener('pointerleave', end);
    $('clearSig').addEventListener('click', function () { clearPad(); refresh(); });
  }

  // ---------- dictation (Web Speech API) ----------
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  var activeRec = null, activeBtn = null;
  function joinText(a, b) {
    b = String(b || '').replace(/^\s+/, '');
    if (!b) return a;
    if (!a) return b.charAt(0).toUpperCase() + b.slice(1);
    return a + (/[\s\n]$/.test(a) ? '' : ' ') + b;
  }
  function setupDictation() {
    var fields = REMARK_FIELDS;
    if (!SR) {
      var hint = document.createElement('p');
      hint.className = 'hint dictate-hint';
      hint.textContent = 'Tip: tap the mic on your phone keyboard to dictate.';
      var anchor = $('rem1').closest('.field');
      anchor.parentNode.insertBefore(hint, anchor);
      return;
    }
    fields.forEach(function (k) {
      var el = $(k), label = document.querySelector('label[for="' + k + '"]');
      var btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'mic'; btn.dataset.for = k;
      btn.setAttribute('aria-pressed', 'false');
      btn.innerHTML = '<span class="mic-ico" aria-hidden="true">&#127908;</span> <span class="mic-txt">Dictate</span>';
      btn.setAttribute('aria-label', 'Dictate ' + (label ? label.textContent.replace(/required|optional/g, '').trim() : k));
      var row = document.createElement('div'); row.className = 'label-row';
      label.parentNode.insertBefore(row, label); row.appendChild(label); row.appendChild(btn);
      btn.addEventListener('click', function () { toggleDictation(el, btn); });
    });
  }
  function stopDictation() {
    if (activeRec) { try { activeRec.stop(); } catch (e) {} }
  }
  function setMicState(btn, on) {
    btn.classList.toggle('recording', on);
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    btn.querySelector('.mic-txt').textContent = on ? 'Recording... tap to stop' : 'Dictate';
  }
  function toggleDictation(el, btn) {
    if (activeBtn === btn) { stopDictation(); return; }
    if (activeRec) stopDictation();
    var rec;
    try { rec = new SR(); } catch (e) { return; }
    rec.lang = 'en-US'; rec.interimResults = true; rec.continuous = true;
    var base = el.value, finalText = '';
    rec.onresult = function (ev) {
      var interim = '';
      for (var i = ev.resultIndex; i < ev.results.length; i++) {
        var r = ev.results[i];
        if (r.isFinal) finalText = joinText(finalText, r[0].transcript); else interim += r[0].transcript;
      }
      el.value = joinText(joinText(base, finalText), interim);
    };
    rec.onerror = function (ev) {
      if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') window.alert('The microphone is not allowed for this page. You can allow it in your browser settings, or tap the mic on your keyboard to dictate.');
    };
    rec.onend = function () {
      el.value = joinText(base, finalText) || el.value;
      setMicState(btn, false);
      if (activeBtn === btn) { activeRec = null; activeBtn = null; }
      el.dispatchEvent(new Event('input', { bubbles: true })); // runs the pronoun check
      refresh();
    };
    try { rec.start(); } catch (e) { return; }
    activeRec = rec; activeBtn = btn;
    setMicState(btn, true);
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
  $('mailMe').addEventListener('click', mailSelf);
  $('clearAll').addEventListener('click', function () { if (window.confirm('Clear every field and any saved draft on this device?')) clearAll(); });
  $('demo').addEventListener('click', function () { if (!window.confirm('Replace the form with sample data?')) return; dirty = false; setState(DEMOS[0]); refresh(); });
  $('keepDraft').addEventListener('change', saveDraft);
  $('fixPron').addEventListener('click', fixRemarkPronouns);
  document.querySelectorAll('input[name="pronouns"]').forEach(function (r) { r.addEventListener('change', function () { $('pronMsg').textContent = 'Please choose the student\'s pronouns. The letter uses them in every sentence.'; }); });
  document.querySelectorAll('input[name="sigMode"]').forEach(function (r) { r.addEventListener('change', function () { renderSigControls(); refresh(); }); });
  $('typedSig').addEventListener('input', function () { renderSigControls(); schedule(); });
  wirePad();
  setupDictation();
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
