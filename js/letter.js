/*
 * ShadovMentor letter writer: deterministic letter generator.
 * No network, no AI. The same inputs always give the same letter.
 * Variants (openings, closings, sentence forms) are chosen by a stable hash of
 * student name, mentor name, start date, purpose and rotation type, so letters
 * from different mentors do not look alike.
 */
(function (root) {
  'use strict';

  var PRON = {
    she:  { S: 'she',  O: 'her',  P: 'her',   self: 'herself',    was: 'was',  has: 'has',  is: 'is' },
    he:   { S: 'he',   O: 'him',  P: 'his',   self: 'himself',    was: 'was',  has: 'has',  is: 'is' },
    they: { S: 'they', O: 'them', P: 'their', self: 'themselves', was: 'were', has: 'have', is: 'are' }
  };
  var LABELS = ['Needs improvement', 'Fair', 'Good', 'Very good', 'Outstanding'];
  var LEVELS = ['With reservations', 'Recommend', 'Strongly recommend', 'Highest recommendation'];
  var MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  var NUMWORDS = ['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve'];

  function hash(str) { var h = 5381; for (var i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0; return Math.abs(h); }
  function pick(arr, seed, salt) { return arr[hash(seed + '|' + salt) % arr.length]; }

  function tokens(first, pr) {
    var cap = function (s) { return s.charAt(0).toUpperCase() + s.slice(1); };
    return { N: first, S: cap(pr.S), s: pr.S, o: pr.O, P: cap(pr.P), p: pr.P, self: pr.self, was: pr.was, has: pr.has, is: pr.is };
  }
  function T(str, tok) { return str.replace(/\{(N|S|s|o|P|p|self|was|has|is|F)\}/g, function (m, k) { return tok[k]; }); }
  function lowerFirst(s) { return s.charAt(0).toLowerCase() + s.slice(1); }
  function upperFirst(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  // Light cleanup of the mentor's own words: spacing, capital letters, end punctuation, no dashes.
  function tidy(t) {
    t = String(t || '').replace(/\s+/g, ' ').trim();
    if (!t) return '';
    t = t.replace(/\s*\u2014\s*/g, ', ').replace(/(\d)\s*\u2013\s*(\d)/g, '$1-$2').replace(/\s*\u2013\s*/g, ', ');
    t = t.replace(/(^|[\s("])i(?=(\s|'|,|;|!|\?|$))/g, '$1I');
    t = t.replace(/\s+([,.;!?])/g, '$1').replace(/([.!?])([A-Z])/g, '$1 $2');
    t = upperFirst(t);
    if (!/[.!?]["')\]]?$/.test(t)) t += '.';
    return t;
  }

  function parseISO(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '');
    return m ? { y: +m[1], m: +m[2], d: +m[3] } : null;
  }
  function fmtDate(p, withYear) { return MONTHS[p.m - 1] + ' ' + p.d + (withYear ? ', ' + p.y : ''); }
  function longDate(iso) { var p = parseISO(iso); return p ? fmtDate(p, true) : ''; }

  function dateInfo(sd, ed) {
    var s = parseISO(sd), e = parseISO(ed), info = { from: '', between: '', weeks: 0 };
    if (s && e) {
      var a = fmtDate(s, s.y !== e.y), b = fmtDate(e, true);
      info.from = ' from ' + a + ' to ' + b;
      info.between = 'Between ' + a + ' and ' + b;
      var days = (Date.UTC(e.y, e.m - 1, e.d) - Date.UTC(s.y, s.m - 1, s.d)) / 864e5;
      info.weeks = days >= 0 ? Math.round(days / 7) : 0;
    } else if (s) { info.from = ' starting ' + fmtDate(s, true); }
    else if (e) { info.from = ' ending ' + fmtDate(e, true); }
    return info;
  }

  // ---- Sentences for each rated area. {N} first name, {S}/{s} subject, {o} object, {P}/{p} possessive.
  var AREAS = [
    { id: 'attendance', short: 'attendance', label: 'Attendance and punctuality', kw: /punctual|on time|early|attendance|schedule|never late/i,
      s5: ['{N} arrived early and stayed through the end of the day, and I never had to wonder where {s} {was}.',
           'Attendance was never a concern with {N}; {s} {was} ready when clinic started and stayed until we finished.'],
      s4: ['{N} {was} on time and reliable about the schedule.', '{N} kept to the schedule without being reminded.'],
      s3: ['{N} kept the schedule we agreed on.'],
      s2: ['Keeping a steady schedule was something {N} {was} still working on.'] },
    { id: 'knowledge', short: 'medical knowledge', label: 'Medical knowledge', kw: /knowledge|knew|anatomy|physiology|pathophys|understand|differential|studied|read up|background/i,
      s5: ['{N}\'s grasp of the medicine was well ahead of {p} stage of training, and {p} questions went past the surface of the case.',
           '{N} understood the medicine behind our patients better than I expected, and {p} questions showed it.'],
      s4: ['{N} had a good working knowledge for {p} stage and used it to ask useful questions.',
           '{N} came with a solid base in medicine and added to it as the rotation went on.'],
      s3: ['{N}\'s medical knowledge was appropriate for {p} stage.'],
      s2: ['{N}\'s medical background was still developing, which is expected at this stage.'] },
    { id: 'performance', short: 'overall performance', label: 'Overall performance', kw: /overall|performance|performed/i,
      s5: ['Taken as a whole, {N}\'s performance was excellent and went past what I expected going in.',
           '{N} did everything I asked, and then looked for more to learn.'],
      s4: ['{N}\'s overall performance was very good, and I would be glad to host {o} again.',
           'Overall, {N} did very well.'],
      s3: ['{N}\'s overall performance was good.'],
      s2: ['{N}\'s overall performance was mixed, and there is room to grow.'] },
    { id: 'diligence', short: 'diligence', label: 'Diligence and work ethic', kw: /hard.?work|diligen|effort|follow(ed)? through|persever|work ethic|dedicat/i,
      s5: ['{N} worked hard without being asked and followed through on everything we discussed.',
           'I saw steady effort from {N} day after day, and {s} followed through on what we talked about.'],
      s4: ['{N} worked steadily and followed through on what I suggested.', '{N} put in real effort and could be counted on to finish what {s} started.'],
      s3: ['{N} put in solid effort.'],
      s2: ['{N}\'s effort was inconsistent at times.'] },
    { id: 'professionalism', short: 'professionalism', label: 'Professionalism', kw: /professional|respect|polite|courte|maturity|mature/i,
      s5: ['{N} treated patients, staff and me with respect, and carried {self} the way I expect a professional to.',
           '{N}\'s professionalism was excellent, and patients and staff were comfortable with {o} in the room.'],
      s4: ['{N} {was} professional with patients and staff throughout.', '{N} conducted {self} well in a clinical setting.'],
      s3: ['{N}\'s conduct was appropriate and respectful.'],
      s2: ['{N} {was} still learning the norms of a clinical setting.'] },
    { id: 'communication', short: 'interaction with staff', label: 'Interaction with staff and the care team', kw: /staff|nurse|team|colleague|coworker|medical assistant|front desk/i,
      s5: ['{N} worked easily with the nurses and staff, and {was} respectful with everyone on the care team.',
           '{N} got along well with the staff and asked good questions at the right moments.',
           '{N} {was} respectful and considerate with the nurses, the front desk and the rest of the care team, and the staff enjoyed having {o} around.'],
      s4: ['{N} {was} respectful with the nurses and staff and fit in well with the care team.',
           '{N} interacted well with the staff and asked good questions at appropriate moments.',
           '{N} {was} courteous with everyone on the care team and easy for the staff to have around.'],
      s3: ['{N} {was} courteous with the staff and the care team.', '{N} got along with the staff.'],
      s2: ['{N} {was} still getting comfortable interacting with the staff and the care team.'] },
    { id: 'patients', short: 'manner around patients and families', label: 'Interaction with patients and families', defaultNo: true,
      note: 'Only if it applies - most shadowing students observe only.', kw: /patient|famil/i,
      // Observe-only wording: respectful presence, no claim of interacting with or caring for patients.
      s5: ['{N} {was} respectful and attentive around patients and families, and seemed to understand when to stay quiet.',
           'Around patients and families, {N} {was} respectful, attentive and considerate of patient privacy.'],
      s4: ['{N} {was} respectful and attentive around patients and families.', '{N} {was} considerate and quiet around patients and families.'],
      s3: ['{N} {was} respectful around patients and families.'],
      s2: ['{N} {was} still learning how to carry {self} around patients and families.'],
      // Used only when the mentor ticks the hands-on box.
      h5: ['{N} interacted with patients and families with warmth and respect, and listened carefully.',
           'Patients and families responded well to {N}, who were treated with kindness and respect.'],
      h4: ['{N} interacted respectfully and kindly with patients and families.', '{N} {was} kind and attentive in {p} interactions with patients and families.'],
      h3: ['{N} interacted appropriately with patients and families.'],
      h2: ['{N} {was} still developing comfort in interactions with patients and families.'] },
    { id: 'curiosity', short: 'curiosity', label: 'Curiosity and initiative', kw: /curio|question|initiative|asked|eager|interest|engaged/i,
      s5: ['{N} {was} curious without being prompted and used every opening to learn something.',
           '{N} showed real initiative: {s} asked questions and asked to see more, rather than waiting to be shown.'],
      s4: ['{N} asked thoughtful questions and took initiative when there was a chance to learn.', '{N} {was} engaged and asked good questions.'],
      s3: ['{N} asked reasonable questions and showed interest in the work.'],
      s2: ['{N} {was} quiet in clinic, and I would encourage {o} to ask more questions.'] },
    { id: 'teamwork', short: 'teamwork', label: 'Teamwork', kw: /team|nurse|staff|colleague|collaborat|coworker/i,
      s5: ['{N} fit in with the team right away, and the staff were glad to have {o} around.',
           '{N} worked well with the whole team and {was} easy to work beside.'],
      s4: ['{N} worked well with our team.', '{N} got along well with everyone in the clinic.'],
      s3: ['{N} got along with the team.'],
      s2: ['{N} {was} still finding {p} place on the team.'] },
    { id: 'empathy', short: 'bedside manner', label: 'Empathy and bedside manner', kw: /empath|compassion|kind|bedside|caring|warm|gentle/i,
      s5: ['With patients, {N} {was} warm and attentive, and {s} seemed to know when to speak and when to stay quiet.',
           '{N}\'s bedside manner was excellent, and patients were at ease with {o}.'],
      s4: ['{N} {was} kind and attentive with patients.', '{N} treated patients with care and patience.'],
      s3: ['{N} {was} courteous with patients.'],
      s2: ['{N} {was} still developing comfort at the bedside.'] }
  ];

  // Sentence set for a score; areas with a hands-on variant (h5..h2) use it only when hands-on is ticked.
  function sentencesFor(a, v, handsOn) {
    if (handsOn && a['h' + v]) return a['h' + v];
    return v >= 5 ? a.s5 : v === 4 ? a.s4 : v === 3 ? a.s3 : a.s2;
  }

  function customSentences(name) {
    var n = String(name).trim().toLowerCase();
    return {
      id: 'custom:' + n, label: name, kw: new RegExp(n.replace(/[.*+?^$()|[\]\\{}]/g, '\\$&').split(/\s+/)[0] || 'zzzz', 'i'),
      s5: ['{N}\'s ' + n + ' was outstanding.'], s4: ['{N}\'s ' + n + ' was very good.'],
      s3: ['{N}\'s ' + n + ' was good.'], s2: ['{N}\'s ' + n + ' was still developing.']
    };
  }

  var TARGET = {
    'medical school': { short: 'medical school', app: '{p} application to medical school' },
    'PA school':      { short: 'PA school',      app: '{p} application to PA school' },
    'residency':      { short: 'residency',      app: '{p} residency application' },
    'general':        { short: 'the program {s} {is} applying to', app: '{p} application' }
  };

  function normalize(st) {
    st = st || {};
    var o = {};
    ['mentorName','mentorCredentials','mentorSpecialty','hospital','mentorEmail','mentorPhone','studentName','studentEmail',
     'rotationSpecialty','startDate','endDate','addressee','moment','comparison','thrive','rem1','rem2','rem3'].forEach(function (k) { o[k] = String(st[k] == null ? '' : st[k]).trim(); });
    // Never silently fall back to "they": the form requires a choice before showing the letter.
    o.pronouns = PRON[st.pronouns] ? st.pronouns : '';
    o.pronounsChosen = !!o.pronouns;
    o.rotationType = ['shadowing', 'observership', 'clinical rotation'].indexOf(st.rotationType) >= 0 ? st.rotationType : 'shadowing';
    o.purpose = TARGET[st.purpose] ? st.purpose : 'general';
    o.handsOn = !!st.handsOn;
    var h = parseFloat(st.hours); o.hours = h > 0 ? Math.round(h) : 0;
    var lv = parseInt(st.level, 10); o.level = lv >= 1 && lv <= 4 ? lv : 2; o.levelChosen = lv >= 1 && lv <= 4;
    o.ratings = st.ratings || {};
    o.custom = (st.custom || []).filter(function (c) { return c && String(c.name || '').trim(); });
    return o;
  }

  function salutation(addr) {
    addr = (addr || '').trim();
    if (!addr) return 'Dear Admissions Committee,';
    if (/^to whom/i.test(addr)) return upperFirst(addr).replace(/[:,]?$/, ':');
    if (/^dear\b/i.test(addr)) return addr.replace(/[:,]?$/, ',');
    var r = addr.replace(/^to\s+/i, '').replace(/^the\s+/i, '');
    return 'Dear ' + upperFirst(r) + ',';
  }

  function wordCount(paragraphs) { return paragraphs.join(' ').split(/\s+/).filter(Boolean).length; }

  function build(o, seed, tok, maxStrengths) {
    var first = tok.N, full = o.studentName || '[student name]';
    tok.F = full;
    var tgt = TARGET[o.purpose], P = [];
    var spec = o.rotationSpecialty || o.mentorSpecialty;
    var specIn = spec ? ' in ' + spec : '';
    var where = o.hospital ? ' at ' + o.hospital : '';
    var di = dateInfo(o.startDate, o.endDate);
    var wk = di.weeks >= 2 ? ' over ' + (NUMWORDS[di.weeks] || di.weeks) + ' weeks' : '';
    var hours1 = o.hours ? ', for roughly ' + o.hours + ' hours' + wk : '';
    var hours2 = o.hours ? ', about ' + o.hours + ' hours in all' : '';
    var vp = { 'shadowing': 'shadowed me', 'observership': 'did an observership with me', 'clinical rotation': 'did a clinical rotation with me' }[o.rotationType];
    var app = T(tgt.app, tok);

    // 1. Opening and scope
    var intros = [
      '{F} ' + vp + specIn + where + di.from + hours1 + '. This letter supports ' + app + '.',
      'I practice ' + (o.mentorSpecialty || 'medicine') + where + '. ' + (di.between ? di.between + ', ' : '') + '{F} ' + vp + hours2 +
        ', and I am glad to put what I saw in writing for ' + app + '.',
      'I am writing about {F}, who ' + vp + specIn + where + di.from + hours1 + '.' + (o.purpose === 'general' ? '' : ' {S} {is} applying to ' + tgt.short + '.')
    ];
    var scopes = o.handsOn ? [
      'Most of {p} time was spent observing, and {s} also took on some hands-on tasks under my direct supervision.',
      '{S} observed for most of the rotation and helped directly with parts of patient care under my supervision.'
    ] : [
      '{S} {was} there to observe, so I can speak to {p} preparation and conduct rather than clinical skill.',
      '{S} {was} in an observing role and did not provide patient care. What I can speak to is how {s} prepared and how {s} treated people.',
      'Because {s} {was} observing, I cannot comment on clinical skills, but I can describe {p} work habits and {p} manner with people.'
    ];
    // Hand-picked so a lowercased intro never starts a sentence with a stray capital
    var intro = pick(intros, seed, 'intro').replace(/^\{F\} /, '{F} ');
    P.push(T(intro + ' ' + pick(scopes, seed, 'scope'), tok));

    // 2. Strongest areas
    var rem = [o.rem1, o.rem2, o.rem3].map(tidy).filter(Boolean);
    var remText = [o.rem1, o.rem2, o.rem3, o.moment].join(' ');
    var cands = [];
    AREAS.forEach(function (a, i) {
      var v = o.ratings[a.id];
      if (typeof v === 'number' && v >= 1 && v <= 5) cands.push({ a: a, v: v, order: i });
    });
    o.custom.forEach(function (c, i) {
      var v = c.score; if (typeof v === 'number' && v >= 1 && v <= 5) cands.push({ a: customSentences(c.name), v: v, order: 20 + i });
    });
    cands.forEach(function (c) { c.rank = c.v - (c.a.kw.test(remText) ? 0.4 : 0); });
    cands.sort(function (x, y) { return y.rank - x.rank || x.order - y.order; });
    var strong = cands.filter(function (c) { return c.v >= 4; });
    var chosen = strong.slice(0, maxStrengths);
    if (chosen.length < 2) chosen = cands.filter(function (c) { return c.v >= 3; }).slice(0, Math.min(2, maxStrengths));
    var sents = [];
    chosen.forEach(function (c, i) {
      var arr = sentencesFor(c.a, c.v, o.handsOn);
      var s = pick(arr, seed, 'area-' + c.a.id);
      if (i === 1) s = s.replace(/^\{N\}'s /, '{P} ').replace(/^\{N\} /, '{S} ');
      sents.push(s);
    });
    var lows = cands.filter(function (c) { return c.v <= 2; }).sort(function (x, y) { return x.v - y.v || x.order - y.order; });
    if (lows.length && sents.length) {
      var ls = pick(sentencesFor(lows[0].a, 2, o.handsOn), seed, 'low');
      var lead = pick(['That said, ', 'One area to watch: ', 'I would add that '], seed, 'lowlead');
      sents.push(lead + (/^\{N\}/.test(ls) ? ls : lowerFirst(ls)));
    }
    var chosenIds = chosen.map(function (c) { return c.a.id; });
    var extras = strong.filter(function (c) { return chosenIds.indexOf(c.a.id) < 0; }).slice(0, 2).map(function (c) { return c.a.short || c.a.label.toLowerCase(); });
    if (maxStrengths >= 3 && extras.length) {
      sents.push(pick(['{N} also did well in ', 'I also rated {o} highly on '], seed, 'extras') + extras.join(' and ') + '.');
    }
    if (sents.length) P.push(T(sents.join(' '), tok));

    // 3. The mentor's own remarks, as the core of the letter
    var body3 = rem.slice();
    var mom = tidy(o.moment);
    if (mom) {
      body3.push(pick(['One moment stood out.', 'I want to describe one moment in particular.', 'A moment I remember well:'], seed, 'moment') + ' ' + mom);
    }
    if (body3.length) P.push(body3.join(' '));

    // 4. Comparison, fit, purpose and recommendation
    var tail = [];
    var cmp = String(o.comparison || '').trim().replace(/[.]+$/, '');
    if (cmp) {
      var m = /^top\s*(\d{1,2})\s*(%|percent|percentile)?$/i.exec(cmp), words = cmp.split(/\s+/).length;
      if (m) tail.push(T('Of the students I have supervised at this level, I would place {N} in the top ' + m[1] + ' percent.', tok));
      else if (words <= 4 && /^among\b/i.test(cmp)) tail.push(T('{N} was ' + lowerFirst(cmp) + ' of the students I have supervised at this level.', tok));
      else if (words <= 4) tail.push(T('{N} was ' + lowerFirst(cmp) + ' among the students I have supervised at this level.', tok));
      else tail.push(tidy(cmp));
    }
    var th = String(o.thrive || '').trim().replace(/[.]+$/, '');
    if (th) tail.push(T('I can see {o} doing well ' + (/^(as|in|on|at|with|within|around)\b/i.test(th) ? '' : 'in ') + lowerFirst(th) + '.', tok));
    var purposeS = {
      'medical school': ['I think {s} has a realistic picture of a physician\'s day after this time in clinic, and I expect {s} will do well in medical school.',
                         'I believe {s} will handle the demands of medical school and the patient care that follows.'],
      'PA school': ['I think {s} has a realistic picture of what working with a supervising physician and a care team involves, and I expect {s} will do well in a PA program.',
                    'I think {s} would fit well in a PA program, where daily teamwork with physicians and patients matters as much as test scores.'],
      'residency': ['I believe {s} is ready for the responsibility of residency, and I would be glad to work with {o} again.',
                    'In my judgment {s} would be a dependable colleague on any residency team.'],
      'general': ['I believe {s} will do well in whatever program {s} {is} accepted to.', 'I would be glad to work with {o} again.']
    };
    if (o.level >= 2) tail.push(T(pick(purposeS[o.purpose], seed, 'purpose'), tok));
    var ts = o.purpose === 'general' ? 'the program of {p} choice' : tgt.short;
    var recs = {
      1: ['I support {N}\'s application to ' + ts + ' with the limits I have described, and I would ask that this letter be read alongside {p} other materials.',
          'I can support {N}\'s application to ' + ts + ', with the reservations I have stated above.'],
      2: ['I recommend {N} for ' + ts + '.', 'I am comfortable recommending {o} for ' + ts + '.'],
      3: ['I recommend {o} strongly for ' + ts + '.', 'I recommend {N} strongly, and I expect {s} will do well in ' + ts + '.'],
      4: ['I give {N} my highest recommendation for ' + ts + '.', 'I recommend {o} for ' + ts + ' without reservation.']
    };
    tail.push(T(pick(recs[o.level], seed, 'rec'), tok));
    var contact = [o.mentorEmail, o.mentorPhone].filter(Boolean).join(' or ');
    if (contact) tail.push(pick(['I am glad to answer questions at ' + contact + '.', 'Please feel free to reach me at ' + contact + '.'], seed, 'contact'));
    P.push(tail.join(' '));
    return P;
  }

  function generate(state) {
    var o = normalize(state);
    var first = (o.studentName.replace(/^(mr|ms|mrs|miss|mx|dr)\.?\s+/i, '').split(/\s+/)[0]) || '[student]';
    var tok = tokens(first, PRON[o.pronouns || 'they']);
    var seed = [o.studentName, o.mentorName, o.startDate, o.purpose, o.rotationType].join('|').toLowerCase();
    var paras, wc;
    [3, 2, 1].some(function (n) {
      paras = build(o, seed, tok, n); wc = wordCount(paras);
      return wc <= 400;
    });
    // Verb agreement when the student's name is the subject: "Jordan was", never "Jordan were",
    // even when the student uses they/them.
    var nameRe = new RegExp('\\b(' + first.replace(/[.*+?^${}()|[\]\\]/g, '\$&') + ')((?: (?:also|always|never|often|usually))?) (were|are|have)\\b', 'g');
    var sing = { were: 'was', are: 'is', have: 'has' };
    paras = paras.map(function (t) { return t.replace(nameRe, function (m, n, adv, v) { return n + (adv || '') + ' ' + sing[v]; }); });

    var notes = [];
    if (!o.pronounsChosen) notes.push('Choose the student\'s pronouns.');
    if (!o.levelChosen) notes.push('Choose an overall recommendation level.');
    var rated = AREAS.filter(function (a) { return typeof o.ratings[a.id] === 'number'; }).length + o.custom.filter(function (c) { return typeof c.score === 'number'; }).length;
    if (rated < 2) notes.push('Rate at least two areas.');
    if (!o.rem1 || !o.rem2) notes.push('Add your two required remarks.');
    if (wc > 400) notes.push('Letter is over 400 words; consider trimming your remarks.');
    if (wc < 250) notes.push('Letter is under 250 words; a specific moment or comparison would strengthen it.');
    return {
      subject: 'Re: Letter of recommendation for ' + (o.studentName || '[student name]'),
      salutation: salutation(o.addressee),
      paragraphs: paras,
      wordCount: wc + 0,
      notes: notes
    };
  }

  // ---- Pronoun check for the mentor's own remarks ----
  // Finds pronouns from a set other than the chosen one, and can swap them to the chosen set.
  var PWORDS = {
    he: 'subj', him: 'obj', his: 'poss', himself: 'self',
    she: 'subj', her: 'her', hers: 'posspro', herself: 'self',
    they: 'subj', them: 'obj', their: 'poss', theirs: 'posspro', themselves: 'self', themself: 'self'
  };
  var SETOF = { he: 'he', him: 'he', his: 'he', himself: 'he', she: 'she', her: 'she', hers: 'she', herself: 'she',
    they: 'they', them: 'they', their: 'they', theirs: 'they', themselves: 'they', themself: 'they' };
  var FORM = {
    he:   { subj: 'he',   obj: 'him',  poss: 'his',   posspro: 'his',    self: 'himself' },
    she:  { subj: 'she',  obj: 'her',  poss: 'her',   posspro: 'hers',   self: 'herself' },
    they: { subj: 'they', obj: 'them', poss: 'their', posspro: 'theirs', self: 'themselves' }
  };
  // Words that can follow an object "her" ("with her in clinic", "asked her to stay", "her, and").
  var AFTER_OBJ = /^(?:$|[,.;:!?)]|and|or|but|to|in|on|at|for|with|about|as|than|that|when|while|because|if|so|again|well|too|around|through|during|before|after|from|by|of|into|over|up|down|out|off|along|beside|closely|carefully|the way|a lot|every|each|all|both|once|twice)$/i;
  var PLURAL_CUES = /\b(patients|people|staff|nurses|families|family|doctors|physicians|colleagues|students|others|assistants|teams?|residents|everyone|parents|kids|children|members|providers|clinicians|them all)\b/i;

  // Words ending in s that are not present-tense verbs.
  var STOPVERB = /^(?:as|is|his|this|was|has|us|plus|yes|always|perhaps|sometimes|thus|less|across|towards|besides|whereas|its|ours|theirs|hers|news|series|previous|various|serious|obvious|nervous|gas|bus|class|glass|miss|stress|success|process|business|unless|guess|dress|address|express|press)$/;

  // Words that can follow a subject pronoun but are not present-tense verbs.
  var NOTVERB = /^(?:also|always|never|often|usually|really|very|then|will|would|can|could|should|may|might|must|not|both|each|all|too|still|quickly|clearly|the|a|an|in|on|at|to|of|and|but|or|who|that|which|once|sometimes|seldom|rarely|soon|later|even|just|only|again|almost|quite|rather|maybe|already|yet|now|here|there|so|as|for|with|from|by|about|his|her|their|its|him|them|it|this|these|those|one|two|three|much|many|more|most|well|hard|early|late|first|next|easily|readily|kindly|politely|consistently|frequently|regularly|constantly|repeatedly|truly|genuinely|did|had|went|came|took|made|said|saw|asked|showed|were)$/;

  var COORD_VERBS = /^(?:go|ask|stay|work|show|come|learn|listen|follow|take|make|bring|keep|help|pay|speak|write|read|talk|treat|handle|present|explain|notice|remember|prepare|arrive|leave|sit|stand|wait|try|study|carry|seek|see|know|think|want|need|like|enjoy|understand|answer|check|finish|start|begin|continue|return|join|share|offer|volunteer|observe|watch|look|find|give|get|put|tell|say|spend|use|lead|manage|support|respect|care|attend|review|research|practice|practise|apply|adapt|improve|grow|engage|interact|communicate|respond|react|focus|participate|contribute|assist|anticipate|recall|retain|grasp|absorb)$/;

  function sentencesOf(text)

 { return String(text || '').split(/(?<=[.!?;])\s+/); }

  // Returns [{word, index, set}] of pronouns that do not match the chosen set.
  function findPronounMismatches(text, chosen) {
    var out = [];
    if (!PRON[chosen]) return out;
    var t = String(text || '');
    var re = /\b(he|him|his|himself|she|her|hers|herself|they|them|their|theirs|themselves|themself)\b/gi;
    var m;
    while ((m = re.exec(t))) {
      var w = m[1].toLowerCase(), set = SETOF[w];
      if (set === chosen) continue;
      // "they/them/their" often means patients or staff, not the student. Skip it when a plural
      // group earlier in the same sentence is the likely reference ("patients ... sitting with them").
      if (set === 'they') {
        var before = t.slice(0, m.index), start = Math.max(before.lastIndexOf('.'), before.lastIndexOf('!'), before.lastIndexOf('?'), before.lastIndexOf(';')) + 1;
        if (PLURAL_CUES.test(t.slice(start, m.index))) continue;
      }
      out.push({ word: m[1], index: m.index, set: set });
    }
    return out;
  }

  function matchCase(src, rep) {
    if (src === src.toUpperCase() && src.length > 1) return rep.toUpperCase();
    if (src.charAt(0) === src.charAt(0).toUpperCase()) return rep.charAt(0).toUpperCase() + rep.slice(1);
    return rep;
  }

  function swapPronouns(text, chosen) {
    if (!PRON[chosen]) return String(text || '');
    var t = String(text || '');
    var flags = findPronounMismatches(t, chosen);
    if (!flags.length) return t;
    var idx = {}; flags.forEach(function (f) { idx[f.index] = true; });
    var subjSwapped = false;
    var re = /\b(he|him|his|himself|she|her|hers|herself|they|them|their|theirs|themselves|themself)\b/gi;
    var res = '', last = 0, m;
    while ((m = re.exec(t))) {
      if (!idx[m.index]) continue;
      var w = m[1].toLowerCase(), role = PWORDS[w];
      var after = t.slice(m.index + m[1].length);
      if (role === 'her') {
        var next = (after.match(/^\s*([^\s]*)/) || [])[1] || '';
        var prevWord = ((t.slice(0, m.index).match(/([A-Za-z']+)\s*$/) || [])[1] || '').toLowerCase();
        var possessive = !AFTER_OBJ.test(next.replace(/[,.;:!?)]+$/, '') || next) && !!next;
        if (/^(it|that|this)$/.test(prevWord) && /^(was|is)\b/.test(prevWord) === false) { /* "it was her" handled below */ }
        if (/^(was|is|be)$/.test(prevWord)) possessive = 'pro';
        role = possessive === 'pro' ? 'posspro' : possessive ? 'poss' : 'obj';
      }
      if (w === 'his') {
        var nx = (after.match(/^\s*([^\s]*)/) || [])[1] || '';
        if (!nx || /^[,.;:!?)]/.test(nx)) role = 'posspro';
      }
      if (w === 'their') {
        var nx2 = (after.match(/^\s*([^\s]*)/) || [])[1] || '';
        if (!nx2 || /^[,.;:!?)]/.test(nx2)) role = 'posspro';
      }
      var rep = matchCase(m[1], FORM[chosen][role]);
      res += t.slice(last, m.index) + rep;
      last = m.index + m[1].length;
      // Verb agreement right after a swapped subject pronoun: "she were" -> "they were", "they was" -> "he was".
      if (role === 'subj') {
        subjSwapped = true;
        var vm = /^(\s+(?:also |always |never |often |usually )?)([A-Za-z]+(?:'[a-z]+)?)\b/i.exec(t.slice(last));
        if (vm) {
          var v = vm[2], lv = v.toLowerCase(), nv = null;
          var base = { was: 'were', is: 'are', has: 'have', does: 'do', "wasn't": "weren't", "isn't": "aren't", "hasn't": "haven't", "doesn't": "don't" };
          if (chosen === 'they') {
            if (base[lv]) nv = base[lv];
            else if (/^[a-z]+ies$/.test(lv) && !STOPVERB.test(lv)) nv = lv.slice(0, -3) + 'y';
            else if (/(s|sh|ch|x|z|o)es$/.test(lv) && !STOPVERB.test(lv)) nv = lv.slice(0, -2);
            else if (/[a-z]s$/.test(lv) && !/(ss|us|is)$/.test(lv) && !STOPVERB.test(lv)) nv = lv.slice(0, -1);
          } else {
            var rev = { were: 'was', are: 'is', have: 'has', do: 'does', "weren't": "wasn't", "aren't": "isn't", "haven't": "hasn't", "don't": "doesn't" };
            if (rev[lv]) nv = rev[lv];
            else if (/^[a-z]+$/.test(lv) && lv.length > 2 && !/(s|ed|ing)$/.test(lv) && !STOPVERB.test(lv) && !NOTVERB.test(lv)) {
              nv = /(sh|ch|x|z|o)$/.test(lv) ? lv + 'es' : /[^aeiou]y$/.test(lv) ? lv.slice(0, -1) + 'ies' : lv + 's';
            }
          }
          if (nv) {
            if (v.charAt(0) === v.charAt(0).toUpperCase()) nv = nv.charAt(0).toUpperCase() + nv.slice(1);
            res += vm[1] + nv; last += vm[1].length + v.length;
          }
        }
      }
    }
    res += t.slice(last);
    // A second verb sharing the swapped subject: "He asks ... and has" -> "They ask ... and have".
    if (chosen === 'they' && subjSwapped) {
      res = res.replace(/\b(and|but|then) (has|is|was|does)\b/g, function (m0, c, v) { return c + ' ' + { has: 'have', is: 'are', was: 'were', does: 'do' }[v]; });
    } else if (chosen !== 'they' && subjSwapped) {
      res = res.replace(/\b(and|but|then) ([a-z]+)\b/g, function (m0, c, v) {
        var rev = { have: 'has', are: 'is', were: 'was', do: 'does' };
        if (rev[v]) return c + ' ' + rev[v];
        if (v.length > 1 && !/(s|ed|ing)$/.test(v) && !STOPVERB.test(v) && !NOTVERB.test(v) && COORD_VERBS.test(v)) {
          return c + ' ' + (/(sh|ch|x|z|o)$/.test(v) ? v + 'es' : /[^aeiou]y$/.test(v) ? v.slice(0, -1) + 'ies' : v + 's');
        }
        return m0;
      });
    }
    if (chosen !== 'they' && subjSwapped) {
      res = res.replace(/\b(he|she) ((?:also |always |never |often |usually )?)([a-z]+)\b/gi, function (m0, pr, adv, v) {
        if (COORD_VERBS.test(v) && !/(s|ed|ing)$/.test(v)) return pr + ' ' + adv + (/(sh|ch|x|z|o)$/.test(v) ? v + 'es' : /[^aeiou]y$/.test(v) ? v.slice(0, -1) + 'ies' : v + 's');
        return m0;
      });
    }
    return res;
  }

  root.LetterGen = { generate: generate, findPronounMismatches: findPronounMismatches, swapPronouns: swapPronouns, AREAS: AREAS, LABELS: LABELS, LEVELS: LEVELS, tidy: tidy, longDate: longDate, salutation: salutation, wordCount: wordCount };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.LetterGen;
})(typeof window !== 'undefined' ? window : globalThis);
