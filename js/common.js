/* Shared helpers: request-link encoding and parsing. Runs only in the browser. */
(function (root) {
  'use strict';
  // Short keys keep the link compact for SMS. Plain, long-named params are accepted too.
  var SHORT = {
    sn: 'studentName', se: 'studentEmail', sp: 'pronouns',
    mn: 'mentorName', mc: 'mentorCredentials', me: 'mentorEmail', mt: 'mentorPhone',
    ms: 'mentorSpecialty', mh: 'hospital',
    rt: 'rotationType', rs: 'rotationSpecialty', sd: 'startDate', ed: 'endDate', hr: 'hours'
  };
  var LONG_TO_SHORT = {};
  Object.keys(SHORT).forEach(function (k) { LONG_TO_SHORT[SHORT[k]] = k; });

  function b64urlEncode(obj) {
    var bytes = new TextEncoder().encode(JSON.stringify(obj));
    var bin = '';
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function b64urlDecode(s) {
    s = s.replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    var bin = atob(s), bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return JSON.parse(new TextDecoder().decode(bytes));
  }

  function normPronouns(v) {
    v = String(v || '').toLowerCase();
    if (/^(she|her|f)/.test(v)) return 'she';
    if (/^(he|him|his|m$|male)/.test(v)) return 'he';
    if (/^(they|them|their|n)/.test(v)) return 'they';
    return '';
  }
  function normRotation(v) {
    v = String(v || '').toLowerCase();
    if (/observer/.test(v)) return 'observership';
    if (/clinical|rotation/.test(v)) return 'clinical rotation';
    if (/shadow/.test(v)) return 'shadowing';
    return '';
  }
  function normDate(v) { v = String(v || '').trim(); return /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : ''; }

  function clean(raw) {
    var out = {};
    Object.keys(LONG_TO_SHORT).forEach(function (k) {
      if (raw[k] != null && String(raw[k]).trim() !== '') out[k] = String(raw[k]).trim().slice(0, 300);
    });
    if (out.pronouns) { out.pronouns = normPronouns(out.pronouns); if (!out.pronouns) delete out.pronouns; }
    if (out.rotationType) { out.rotationType = normRotation(out.rotationType); if (!out.rotationType) delete out.rotationType; }
    if (out.startDate) { out.startDate = normDate(out.startDate); if (!out.startDate) delete out.startDate; }
    if (out.endDate) { out.endDate = normDate(out.endDate); if (!out.endDate) delete out.endDate; }
    return out;
  }

  // Reads the hash first (it is never sent to a server), then the query string.
  function parseLocation(loc) {
    var sources = [];
    [loc.hash.replace(/^#/, ''), loc.search.replace(/^\?/, '')].forEach(function (s) {
      if (s) sources.push(new URLSearchParams(s));
    });
    var raw = {}, extras = {};
    sources.forEach(function (p) {
      var d = p.get('d');
      if (d) {
        try {
          var obj = b64urlDecode(d);
          Object.keys(obj).forEach(function (k) { raw[SHORT[k] || k] = obj[k]; });
        } catch (e) { /* ignore a damaged link */ }
      }
      Object.keys(LONG_TO_SHORT).forEach(function (k) { if (p.get(k) != null) raw[k] = p.get(k); });
      ['demo', 'layout', 'margin'].forEach(function (k) { if (p.get(k) != null) extras[k] = p.get(k); });
    });
    var data = clean(raw);
    return { data: data, hasRequest: !!(data.studentName || data.mentorName || data.studentEmail), extras: extras };
  }

  function buildLink(baseUrl, data) {
    var c = clean(data), s = {};
    Object.keys(c).forEach(function (k) { s[LONG_TO_SHORT[k]] = c[k]; });
    return baseUrl.replace(/[#?].*$/, '') + '#d=' + b64urlEncode(s);
  }

  root.SMCommon = { parseLocation: parseLocation, buildLink: buildLink, b64urlEncode: b64urlEncode, b64urlDecode: b64urlDecode, clean: clean };
})(typeof window !== 'undefined' ? window : globalThis);
