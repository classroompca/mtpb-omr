(function () {
  'use strict';
  const CFG = window.OMR_CONFIG, TPL = window.OMR_TPL, KEYS = window.OMR_KEYS;
  const $ = id => document.getElementById(id);
  const show = (el, on) => (typeof el === 'string' ? $(el) : el).classList.toggle('hide', !on);
  const L = ['ক', 'খ', 'গ', 'ঘ'];
  const BOOKS = { C: 'রসায়ন', P: 'পদার্থবিজ্ঞান' };
  const book = (new URLSearchParams(location.search).get('b') || 'C').toUpperCase() === 'P' ? 'P' : 'C';
  $('bookName').textContent = BOOKS[book] + ' • OMR চেকার';
  const demo = !CFG.firebase.apiKey;
  let user = null, profile = null, last = null;

  // ---------- backend (Apps Script) ----------
  async function api(action, data) {
    if (!CFG.sheetUrl || !user) return null;
    const idToken = await user.getIdToken();
    const r = await fetch(CFG.sheetUrl, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(Object.assign({ action, idToken }, data || {})) });
    const j = await r.json();
    if (j.error) throw new Error(j.error);
    return j;
  }

  // ---------- login ----------
  function startDemo() {
    show('vLogin', false); show('vApp', true);
    $('meName').textContent = 'ডেমো মোড'; $('meMail').textContent = 'লগইন চালু হয়নি, ফলাফল জমা হবে না';
    $('meRoll').textContent = 'রোল: —'; show('bOut', false);
  }
  if (demo) startDemo();
  else {
    firebase.initializeApp(CFG.firebase);
    const auth = firebase.auth();
    const ua = navigator.userAgent;
    if (/FBAN|FBAV|Instagram|; wv\)|Messenger/i.test(ua)) show('webview', true);
    $('bLogin').onclick = async () => {
      const prov = new firebase.auth.GoogleAuthProvider();
      prov.setCustomParameters({ prompt: 'select_account' });
      try { await auth.signInWithPopup(prov); }
      catch (e) { if (/popup/i.test(e.code || '')) auth.signInWithRedirect(prov); else { show('webview', true); alert('লগইন হয়নি: ' + (e.message || e)); } }
    };
    $('bOut').onclick = () => auth.signOut();
    auth.onAuthStateChanged(async u => {
      user = u;
      show('vLogin', !u); show('vApp', !!u);
      if (!u) return;
      $('meName').textContent = u.displayName || ''; $('meMail').textContent = u.email || '';
      $('meRoll').textContent = 'রোল: …';
      try { profile = await api('me', { name: u.displayName }); $('meRoll').textContent = 'রোল: ' + (profile ? profile.roll : '—'); }
      catch (e) { $('meRoll').textContent = 'রোল: —'; }
    });
  }

  // ---------- tabs ----------
  document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => {
    document.querySelectorAll('.tabs button').forEach(x => x.classList.toggle('on', x === b));
    show('tCheck', b.dataset.t === 'check'); show('tHist', b.dataset.t === 'hist');
    if (b.dataset.t === 'hist') loadHist();
  });

  // ---------- checking ----------
  const enabled = (CFG.enabled[book] || []).filter(t => KEYS[book][t]);
  $('selTest').innerHTML = '<option value="">বেছে নাও</option>' + enabled.map(t =>
    `<option value="${t}">টেস্ট ${t} (অধ্যায় ${KEYS[book][t].ch})</option>`).join('');

  $('file').onchange = async e => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    show('cTake', false); show('cErr', false); show('cRes', false); show('cBusy', true);
    await new Promise(r => setTimeout(r, 50));
    try {
      const img = await loadImg(f);
      const res = OMR.read(img, TPL);
      show('cBusy', false);
      if (!res.ok) return fail(res.err === 'small'
        ? 'উত্তরপত্রটি ছবিতে অনেক ছোট এসেছে। আরেকটু কাছ থেকে ছবি তোলো।'
        : 'উত্তরপত্রের চার কোণের কালো চৌকো খুঁজে পাইনি। পুরো পাতা ছবিতে এনে, ভালো আলোয়, সোজা করে আবার ছবি তোলো।');
      last = res;
      const t = res.test;
      $('selTest').value = enabled.includes(t) ? String(t) : '';
      $('pickNote').textContent = t === null ? 'মডেল টেস্ট নং-এর বৃত্ত পড়া যায়নি, তালিকা থেকে বেছে নাও।'
        : enabled.includes(t) ? 'উত্তরপত্র থেকে পড়া হয়েছে। ভুল হলে বদলে দাও।'
        : `টেস্ট ${t} এখনো চালু হয়নি বা এটি বহুনির্বাচনি টেস্ট নয়। তালিকা থেকে বেছে নাও।`;
      show('cRes', true);
      grade(true);
    } catch (err) { show('cBusy', false); fail('ছবিটি পড়া যায়নি। আবার চেষ্টা করো। (' + err.message + ')'); }
  };
  $('selTest').onchange = () => grade(true);
  $('bAgain').onclick = () => { show('cRes', false); show('cTake', true); window.scrollTo(0, 0); };

  function fail(msg) { $('cErr').textContent = msg; show('cErr', true); show('cTake', true); }

  function loadImg(file) {
    return new Promise((ok, no) => {
      const u = URL.createObjectURL(file), i = new Image();
      i.onload = () => ok(i); i.onerror = () => no(new Error('image')); i.src = u;
    });
  }

  async function grade(save) {
    const t = +$('selTest').value || null;
    const k = t ? KEYS[book][t].k : null;
    let ok = 0, bad = 0, blank = 0; const rows = [];
    last.answers.forEach((a, i) => {
      if (!k) return;
      const c = +k[i];
      if (a === c) ok++;
      else {
        if (a < 0 && a === -1) blank++; else bad++;
        rows.push(`<tr><td>${i + 1}</td><td class="w">${a === -1 ? '—' : a === -2 ? 'একাধিক' : L[a]}</td><td class="c">${L[c]}</td></tr>`);
      }
    });
    show('cWrong', !!k);
    $('rTest').textContent = k ? `${BOOKS[book]} • অধ্যায় ${KEYS[book][t].ch} • মডেল টেস্ট ${t}` : 'মডেল টেস্ট বেছে নাও';
    $('rScore').innerHTML = k ? `${ok}<small> / 60</small>` : '—';
    $('rOk').textContent = k ? ok : '–'; $('rBad').textContent = k ? bad : '–'; $('rBlank').textContent = k ? blank : '–';
    $('wBody').innerHTML = rows.join('') || '<tr><td colspan="3">সব উত্তর সঠিক! 🎉</td></tr>';
    // annotated copy of the photo
    const src = OMR.rectify(last, TPL, k);
    const out = $('ann'); out.width = src.width; out.height = src.height; out.getContext('2d').drawImage(src, 0, 0);
    $('rSaved').textContent = '';
    if (save && k && !demo && CFG.sheetUrl) {
      $('rSaved').textContent = 'ফলাফল জমা হচ্ছে…';
      try {
        await api('save', { book, test: t, correct: ok, wrong: bad, blank, score: ok, omrRoll: last.roll,
          answers: last.answers.map(a => a < 0 ? (a === -1 ? '-' : '*') : L[a]).join('') });
        $('rSaved').textContent = '✓ ফলাফল তোমার অ্যাকাউন্টে জমা হয়েছে';
      } catch (e) { $('rSaved').textContent = 'ফলাফল জমা হয়নি (ইন্টারনেট দেখো)'; }
    }
  }

  // ---------- history + download ----------
  let hist = [];
  async function loadHist() {
    $('hNote').textContent = `ফলাফল ${CFG.keepDays} দিন পর নিজে থেকে মুছে যায়, তাই সময়মতো ডাউনলোড করে রাখো।`;
    if (demo || !CFG.sheetUrl) { $('hBody').textContent = 'লগইন চালু হলে এখানে তোমার সব টেস্টের নম্বর দেখা যাবে।'; return; }
    $('hBody').textContent = 'লোড হচ্ছে…';
    try {
      const j = await api('my'); hist = j.rows || [];
      $('hBody').innerHTML = hist.length ? '<table><thead><tr><th>তারিখ</th><th>বিষয়</th><th>টেস্ট</th><th>নম্বর</th></tr></thead><tbody>' +
        hist.map(r => `<tr><td>${new Date(r.time).toLocaleDateString('en-GB')}</td><td>${BOOKS[r.book] || r.book}</td><td>${r.test}</td><td><b>${r.score}</b>/60</td></tr>`).join('') + '</tbody></table>'
        : 'এখনো কোনো ফলাফল নেই।';
    } catch (e) { $('hBody').textContent = 'লোড হয়নি, আবার চেষ্টা করো।'; }
  }
  $('bDl').onclick = () => {
    if (!hist.length) return alert('ডাউনলোড করার মতো কোনো ফলাফল নেই।');
    const head = ['Date', 'Roll', 'Name', 'Subject', 'Test', 'Correct', 'Wrong', 'Blank', 'Score', 'Answers'];
    const lines = [head].concat(hist.map(r => [new Date(r.time).toLocaleString('en-GB'), profile ? profile.roll : '', user.displayName || '',
      BOOKS[r.book] || r.book, r.test, r.correct, r.wrong, r.blank, r.score, r.answers]));
    const csv = '﻿' + lines.map(l => l.map(v => '"' + String(v).replace(/"/g, '""') + '"').join(',')).join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = `MTPB_results_${profile ? profile.roll : 'me'}.csv`; a.click();
  };
})();
