(function () {
  'use strict';
const T2 = t => String(t).padStart(2, '0');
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
    $('bOut').onclick = $('bOut2').onclick = () => auth.signOut();
    auth.getRedirectResult().catch(e => alert('লগইন হয়নি: ' + (e.code || e.message)));
    auth.onAuthStateChanged(async u => {
      user = u; profile = null; adm = null; show('tAdmin', false); show('tabAdmin', false);
      show('vLogin', !u); show('vApp', false); show('vReg', false);
      if (!u) return;
      $('meName').textContent = u.displayName || ''; $('meMail').textContent = u.email || '';
      $('meRoll').textContent = 'রোল: …'; show('vApp', true);
      try {
        const r = await api('me');
        if (r.needReg) { show('vApp', false); $('rName').value = u.displayName || ''; show('vReg', true); return; }
        setProfile(r); loadKeyFixes();
      } catch (e) { $('meRoll').textContent = 'রোল: —'; }
    });
  }

  function setProfile(r) {
    profile = r;
    $('meName').textContent = r.name || (user && user.displayName) || '';
    $('meRoll').textContent = 'রোল: ' + r.roll;
    show('tabAdmin', !!r.admin);
    show('vReg', false); show('vApp', true);
  }
  const ERR = { name: 'তোমার পুরো নাম লেখো।', mobile: 'সঠিক মোবাইল নম্বর লেখো (01XXXXXXXXX)।',
    mobile_used: 'এই মোবাইল নম্বরে আগেই রোল নেওয়া হয়েছে। নিচের "আগের রোল ফিরিয়ে আনো" অংশে মোবাইল নম্বর আর আগের রোল দাও।',
    nomatch: 'মোবাইল নম্বর আর রোল মেলেনি। আবার দেখে লেখো।', toomany: 'অনেকবার ভুল হয়েছে। এক ঘণ্টা পর আবার চেষ্টা করো।',
    already: 'এই Gmail-এ আগেই রোল আছে। পেজটি রিফ্রেশ করো।', admin: 'অ্যাডমিন অ্যাকাউন্টে নিবন্ধন লাগে না।' };
  async function regCall(btn, errEl, action, data) {
    show(errEl, false); $(btn).disabled = true;
    try { const r = await api(action, data); setProfile(r); loadKeyFixes(); if (action === 'register') { $('mRollNo').textContent = r.roll; show('mRoll', true); } }
    catch (e) { $(errEl).textContent = ERR[e.message] || ('সমস্যা হয়েছে, আবার চেষ্টা করো। (' + e.message + ')'); show(errEl, true); }
    $(btn).disabled = false;
  }
  if (!demo) {
    $('bReg').onclick = () => regCall('bReg', 'regErr', 'register', { name: $('rName').value, mobile: $('rMob').value });
    $('bLink').onclick = () => regCall('bLink', 'linkErr', 'link', { mobile: $('lMob').value, roll: $('lRoll').value });
    $('bRollOk').onclick = () => show('mRoll', false);
  }

  // ---------- tabs ----------
  document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => {
    document.querySelectorAll('.tabs button').forEach(x => x.classList.toggle('on', x === b));
    show('tCheck', b.dataset.t === 'check'); show('tHist', b.dataset.t === 'hist'); show('tAdmin', b.dataset.t === 'admin');
    if (b.dataset.t === 'hist') loadHist();
    if (b.dataset.t === 'admin' && !adm) loadAdmin();
  });

  // ---------- sounds (made in the browser, no files) ----------
  let AC = null;
  function ac() { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); } catch (e) {} return AC; }
  $('lblFile').addEventListener('pointerdown', ac);
  function shutter() {
    const c = ac(); if (!c) return;
    const t = c.currentTime;
    [0, 0.09].forEach(dt => {
      const len = 0.06, buf = c.createBuffer(1, c.sampleRate * len, c.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
      const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      src.buffer = buf; f.type = 'bandpass'; f.frequency.value = 2500; g.gain.value = 0.9;
      src.connect(f); f.connect(g); g.connect(c.destination); src.start(t + dt);
    });
  }
  function wheel(ms) {   // ticking wheel that slows down, like a prize wheel
    const c = ac(); if (!c) return;
    let t = c.currentTime, gap = 0.05; const end = t + ms / 1000;
    while (t < end) {
      const o = c.createOscillator(), g = c.createGain();
      o.type = 'square'; o.frequency.value = 1800 + Math.random() * 300;
      g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.03);
      o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 0.035);
      t += gap; gap *= 1.06;
    }
  }

  // ---------- checking ----------
  const allTests = b => Object.keys(KEYS[b]).map(Number).sort((x, y) => x - y);
  const enabled = (CFG.enabled[book] === 'all' ? allTests(book) : (CFG.enabled[book] || [])).filter(t => KEYS[book][t]);
  $('selTest').innerHTML = enabled.map(t => `<option value="${t}">টেস্ট ${T2(t)} (অধ্যায় ${KEYS[book][t].ch})</option>`).join('');
  const keyOf = (b, t) => (KEYS[b][t] || {}).k;

  const COLN = ['১ম', '২য়', '৩য়', '৪র্থ', '৫ম', '৬ষ্ঠ'];
  const WHY = { empty: 'কোনো বৃত্ত ভরাট করা হয়নি', multi: 'একাধিক বৃত্ত ভরাট করা হয়েছে', partial: 'বৃত্ত পুরোপুরি ভরাট হয়নি (মাঝে সাদা আছে)' };
  function problems(res) {
    const out = [];
    res.rollDigits.forEach((d, i) => { if (typeof d !== 'number') out.push(`রোল নম্বরের ${COLN[i]} ঘরে ${WHY[d]}।`); });
    res.testDigits.forEach((d, i) => { if (typeof d !== 'number') out.push(`মডেল টেস্ট নং-এর ${COLN[i]} ঘরে ${WHY[d]}।`); });
    if (!out.length) {
      if (profile && !profile.admin && res.roll !== String(profile.roll))
        out.push(`খাতায় ভরাট করা রোল ${res.roll}, কিন্তু তোমার রোল ${profile.roll}। নিজের রোল সঠিকভাবে ভরাট করো।`);
      if (!KEYS[book][res.test]) out.push(`মডেল টেস্ট নং ${T2(res.test)} ভরাট করা হয়েছে। এটি এই বইয়ের বহুনির্বাচনি টেস্ট নয়। সূচিপত্র দেখে সঠিক নম্বর ভরাট করো।`);
      else if (!enabled.includes(res.test)) out.push(`টেস্ট ${T2(res.test)} এখনো চালু হয়নি।`);
    }
    return out;
  }

  $('file').onchange = async e => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    shutter();
    histMode(false);
    show('cTake', false); show('cErr', false); show('cRes', false); show('cBusy', true);
    $('scanBox').classList.remove('on'); show('busySpin', true);
    const t0 = Date.now(); wheel(1800);
    await new Promise(r => setTimeout(r, 80));
    try {
      const img = await loadImg(f);
      $('scanImg').src = img.src; $('scanBox').classList.add('on'); show('busySpin', false);
      await new Promise(r => setTimeout(r, 450));        // let the green light start before the heavy work
      const res = OMR.read(img, TPL);
      const wait = 1800 - (Date.now() - t0); if (wait > 0) await new Promise(r => setTimeout(r, wait));
      show('cBusy', false); $('scanBox').classList.remove('on');
      if (!res.ok) return fail([res.err === 'small'
        ? 'উত্তরপত্রটি ছবিতে অনেক ছোট এসেছে। আরেকটু কাছ থেকে ছবি তোলো।'
        : 'উত্তরপত্রের চার কোণের কালো চৌকো খুঁজে পাইনি। পুরো পাতা ছবিতে এনে, ভালো আলোয়, সোজা করে আবার ছবি তোলো।']);
      const pr = problems(res);
      if (pr.length) return fail(['খাতাটি দেখা হয়নি। এগুলো ঠিক করে আবার ছবি তোলো:'].concat(pr));
      last = res; last.book = book;
      $('selTest').value = String(res.test);
      $('pickNote').textContent = 'উত্তরপত্র থেকে পড়া হয়েছে।';
      show('cRes', true);
      grade(true);
    } catch (err) { show('cBusy', false); fail(['ছবিটি পড়া যায়নি। আবার চেষ্টা করো। (' + err.message + ')']); }
  };
  $('selTest').onchange = () => grade(false);
  $('bAgain').onclick = () => { histMode(false); show('cRes', false); show('cTake', true); window.scrollTo(0, 0); };
  $('bBack').onclick = () => { histMode(false); show('cRes', false); show('cTake', true); document.querySelector('.tabs button[data-t="hist"]').click(); };
  function histMode(on) { show('cPick', !on); show('bBack', on); show('bAgain', !on); }

  function fail(lines) { $('cErr').innerHTML = lines.map((l, i) => i ? '• ' + l : '<b>' + l + '</b>').join('<br>'); show('cErr', true); show('cTake', true); }

  function loadImg(file) {
    return new Promise((ok, no) => {
      const u = URL.createObjectURL(file), i = new Image();
      i.onload = () => ok(i); i.onerror = () => no(new Error('image')); i.src = u;
    });
  }

  const enc = a => a === -1 ? '-' : a === -2 ? '*' : a === -4 ? '!' : a <= -3 ? '?' : L[a];
  const dec = s => [...String(s || '').replace(/^'/, '')].map(c => c === '-' ? -1 : c === '*' ? -2 : c === '!' ? -4 : c === '?' ? -3 : L.indexOf(c) >= 0 ? L.indexOf(c) : -1);
  // ---------- marked sheet images, kept on this phone for the result history ----------
  const IDB = 'mtpb-omr', ST = 'sheets';
  function idb() { return new Promise((ok, no) => { try { const q = indexedDB.open(IDB, 1); q.onupgradeneeded = () => q.result.createObjectStore(ST); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); } catch (e) { no(e); } }); }
  async function idbPut(k, v) { try { const d = await idb(); const tx = d.transaction(ST, 'readwrite'), os = tx.objectStore(ST); os.put(v, k);
      const lim = Date.now() - (CFG.keepDays + 1) * 86400000; const c = os.openCursor(); c.onsuccess = () => { const x = c.result; if (!x) return; if ((x.value.t || 0) < lim) x.delete(); x.continue(); }; } catch (e) {} }
  async function idbGet(k) { try { const d = await idb(); return await new Promise(ok => { const q = d.transaction(ST).objectStore(ST).get(k); q.onsuccess = () => ok(q.result); q.onerror = () => ok(null); }); } catch (e) { return null; } }
  const sheetKey = (b, t, ans) => b + '|' + t + '|' + ans;
  // a clean drawing of the answer area, used when the photo is not on this phone
  function drawSheet(answers, k) {
    const cw = 170, rh = 26, W = cw * 4 + 20, Hh = rh * 15 + 30, s = 2;
    const cv = document.createElement('canvas'); cv.width = W * s; cv.height = Hh * s; const x = cv.getContext('2d'); x.scale(s, s);
    x.fillStyle = '#fff'; x.fillRect(0, 0, W, Hh); x.textAlign = 'center'; x.textBaseline = 'middle';
    for (let q = 0; q < 60; q++) {
      const col = Math.floor(q / 15), row = q % 15, ox = 10 + col * cw, oy = 20 + row * rh;
      if (row % 2) { x.fillStyle = '#f1f1f1'; x.fillRect(ox, oy - rh / 2, cw - 6, rh); }
      x.fillStyle = '#333'; x.font = 'bold 12px sans-serif'; x.fillText(q + 1, ox + 16, oy);
      const a = answers[q], c = k ? +k[q] : null;
      for (let o = 0; o < 4; o++) {
        const bx = ox + 46 + o * 31, r = 10;
        x.beginPath(); x.arc(bx, oy, r, 0, 7); x.lineWidth = 1; x.strokeStyle = '#555'; x.stroke();
        const marked = a === o || (a === -2 && false);
        if (marked) { x.fillStyle = '#111'; x.fill(); }
        else { x.fillStyle = '#777'; x.font = '11px sans-serif'; x.fillText(L[o], bx, oy + 1); }
        const ring = col2 => { x.beginPath(); x.arc(bx, oy, r + 3, 0, 7); x.lineWidth = 2.5; x.strokeStyle = col2; x.stroke(); };
        if (c === null) continue;
        if (o === c) ring(a === c ? '#2e7d32' : '#1565c0');
        else if (a === o) ring('#d32f2f');
      }
      if (a === -2 || a <= -3) { x.fillStyle = a === -2 ? '#d32f2f' : '#ef6c00'; x.font = 'bold 10px sans-serif'; x.textAlign = 'left';
        x.fillText(a === -2 ? '×2' : a === -4 ? '↗' : '½', ox + 46 + 4 * 31 - 10, oy - 9); x.textAlign = 'center'; }
    }
    return cv;
  }
  async function grade(save) {
    const bk = last.book || book, t = last.fromHist ? last.test : +$('selTest').value;
    const k = keyOf(bk, t);
    let ok = 0, bad = 0, blank = 0; const rows = [];
    last.answers.forEach((a, i) => {
      const c = +k[i];
      if (a === c) ok++;
      else {
        if (a === -1) blank++; else bad++;
        rows.push(`<tr><td>${i + 1}</td><td class="w">${a === -1 ? '—' : a === -2 ? 'একাধিক' : a === -3 ? 'আংশিক ভরাট' : a === -4 ? 'বৃত্তের বাইরে দাগ' : L[a]}</td><td class="c">${L[c]}</td></tr>`);
      }
    });
    $('rTest').textContent = `${BOOKS[bk]} • অধ্যায় ${KEYS[bk][t] ? KEYS[bk][t].ch : '?'} • মডেল টেস্ট ${T2(t)} • রোল ${last.roll}`;
    $('rScore').innerHTML = `${ok}<small> / 60</small>`;
    $('rOk').textContent = ok; $('rBad').textContent = bad; $('rBlank').textContent = blank;
    $('rPart').innerHTML = [last.partial.length ? `আংশিক বা অস্পষ্ট ভরাট, তাই গণনা হয়নি: প্রশ্ন ${last.partial.join(', ')}` : '',
      last.outside && last.outside.length ? `দাগ বৃত্তের বাইরে চলে গেছে, তাই গণনা হয়নি: প্রশ্ন ${last.outside.join(', ')}` : ''].filter(Boolean).join('<br>');
    $('wBody').innerHTML = rows.join('') || '<tr><td colspan="3">সব উত্তর সঠিক! 🎉</td></tr>';
    const ansStr = last.answers.map(enc).join('');
    let src;
    if (last.H) {
      src = OMR.rectify(last, TPL, k);
      if (save) idbPut(sheetKey(bk, t, ansStr), { t: Date.now(), img: src.toDataURL('image/jpeg', 0.72) });
    } else if (last.img) {
      src = await new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(drawSheet(last.answers, k)); i.src = last.img; });
    } else src = drawSheet(last.answers, k);
    const out = $('ann'); out.width = src.width; out.height = src.height; out.getContext('2d').drawImage(src, 0, 0);
    $('rSaved').textContent = last.fromHist ? `খাতা দেখা হয়েছিল: ${new Date(last.time).toLocaleString('en-GB')}` + (last.img ? '' : ' (খাতার ছবি এই ফোনে নেই, তাই উত্তরগুলো আঁকা দেখানো হলো)') : '';
    if (save && !last.fromHist && !demo && CFG.sheetUrl) {
      $('rSaved').textContent = 'ফলাফল জমা হচ্ছে…';
      try {
        await api('save', { book: bk, test: t, correct: ok, wrong: bad, blank, score: ok, omrRoll: last.roll, answers: ansStr });
        $('rSaved').textContent = '✓ ফলাফল জমা হয়েছে';
      } catch (e) { $('rSaved').textContent = 'ফলাফল জমা হয়নি (ইন্টারনেট দেখো)'; }
    }
  }

  // corrected answer keys from the admin (override the built-in ones)
  async function loadKeyFixes() {
    try { const r = await api('keys'); for (const b in r.keys) for (const t in r.keys[b]) if (KEYS[b][t]) KEYS[b][t].k = r.keys[b][t]; } catch (e) {}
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
        hist.map((r, i) => `<tr data-i="${i}"><td>${new Date(r.time).toLocaleDateString('en-GB')}</td><td>${BOOKS[r.book] || r.book}</td><td>${T2(r.test)}</td><td><b>${r.score}</b>/60 ›</td></tr>`).join('') + '</tbody></table><div class="mut" style="margin-top:6px">কোনো টেস্টে চাপ দিলে সেই খাতাটি আবার দেখা যাবে।</div>'
        : 'এখনো কোনো ফলাফল নেই।';
      $('hBody').querySelectorAll('tbody tr').forEach(tr => tr.onclick = () => openHist(hist[+tr.dataset.i]));
    } catch (e) { $('hBody').textContent = 'লোড হয়নি, আবার চেষ্টা করো।'; }
  }
  async function openHist(r) {
    const answers = dec(r.answers); if (answers.length !== 60) return alert('এই খাতার উত্তর জমা নেই।');
    const bk = r.book === 'P' ? 'P' : 'C', t = +r.test;
    if (!KEYS[bk][t]) return alert('এই টেস্টের উত্তরমালা পাওয়া যায়নি।');
    const st = await idbGet(sheetKey(bk, t, enc ? answers.map(enc).join('') : r.answers));
    last = { fromHist: true, book: bk, test: t, time: r.time, roll: r.roll || (profile && profile.roll), answers,
      partial: answers.map((a, i) => a === -3 ? i + 1 : 0).filter(Boolean), outside: answers.map((a, i) => a === -4 ? i + 1 : 0).filter(Boolean), img: st && st.img };
    document.querySelector('.tabs button[data-t="check"]').click();
    histMode(true); show('cTake', false); show('cErr', false); show('cBusy', false); show('cRes', true);
    await grade(false); window.scrollTo(0, 0);
  }
  $('bDl').onclick = () => {
    if (!hist.length) return alert('ডাউনলোড করার মতো কোনো ফলাফল নেই।');
    const head = ['Date', 'Roll', 'Name', 'Subject', 'Test', 'Correct', 'Wrong', 'Blank', 'Score', 'Answers'];
    const lines = [head].concat(hist.map(r => [new Date(r.time).toLocaleString('en-GB'), profile ? profile.roll : '', user.displayName || '',
      BOOKS[r.book] || r.book, T2(r.test), r.correct, r.wrong, r.blank, r.score, r.answers]));
    const csv = '﻿' + lines.map(l => l.map(v => '"' + String(v).replace(/"/g, '""') + '"').join(',')).join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = `MTPB_results_${profile ? profile.roll : 'me'}.csv`; a.click();
  };
  // ---------- admin ----------
  let adm = null;
  const fmtD = t => new Date(t).toLocaleDateString('en-GB');
  async function loadAdmin() {
    $('aBody').textContent = 'লোড হচ্ছে…';
    try { adm = await api('admin'); drawAdmin(); } catch (e) { adm = null; $('aBody').textContent = 'লোড হয়নি (' + e.message + ')'; }
  }
  function drawAdmin() {
    const by = {}; adm.results.forEach(r => (by[r.roll] = by[r.roll] || []).push(r));
    const today = new Date().toDateString();
    $('aN').textContent = adm.students.length; $('aR').textContent = adm.results.length;
    $('aT').textContent = adm.results.filter(r => new Date(r.time).toDateString() === today).length;
    const q = $('aQ').value.trim().toLowerCase();
    const list = adm.students.filter(s => !q || [s.roll, s.name, s.mobile, s.email].join(' ').toLowerCase().includes(q))
      .sort((a, b) => (by[b.roll] ? by[b.roll][0].time : b.joined).localeCompare(by[a.roll] ? by[a.roll][0].time : a.joined));
    if (!list.length) { $('aBody').textContent = 'কাউকে পাওয়া যায়নি।'; return; }
    $('aBody').innerHTML = '<table class="adm"><thead><tr><th>রোল</th><th>নাম</th><th>মোবাইল</th><th>টেস্ট</th><th>শেষ নম্বর</th></tr></thead><tbody>' +
      list.map(s => { const rs = by[s.roll] || [];
        return `<tr class="s" data-r="${s.roll}"><td>${s.roll}</td><td style="text-align:left">${esc(s.name)}</td><td>${s.mobile}</td><td>${rs.length}</td><td>${rs[0] ? rs[0].score + '/60' : '–'}</td></tr>` +
          `<tr class="sub hide" id="sub${s.roll}"><td colspan="5">${esc(s.email)} • যোগ: ${fmtD(s.joined)}<br>` +
          (rs.length ? rs.map(r => `${fmtD(r.time)} — ${BOOKS[r.book] || r.book} টেস্ট ${T2(r.test)}: <b>${r.score}</b>/60 (ভুল ${r.wrong}, বাদ ${r.blank})`).join('<br>') : 'এখনো কোনো ফলাফল নেই') + '</td></tr>'; }).join('') + '</tbody></table>';
    document.querySelectorAll('.adm tr.s').forEach(tr => tr.onclick = () => $('sub' + tr.dataset.r).classList.toggle('hide'));
  }
  // answer-key correction
  function keyUI() {
    const b = $('kBook').value;
    $('kTest').innerHTML = allTests(b).map(t => `<option value="${t}">টেস্ট ${T2(t)} (অধ্যায় ${KEYS[b][t].ch})</option>`).join('');
    keyQ();
  }
  function keyQ() {
    const b = $('kBook').value, t = +$('kTest').value, q = Math.max(1, Math.min(60, +$('kQ').value || 1));
    const c = +KEYS[b][t].k[q - 1];
    $('kNow').textContent = `এখনকার উত্তর: ${L[c]}`;
    $('kNew').value = String(c); $('kMsg').textContent = '';
  }
  $('kBook').onchange = keyUI; $('kTest').onchange = keyQ; $('kQ').oninput = keyQ;
  $('kSave').onclick = async () => {
    const b = $('kBook').value, t = +$('kTest').value, q = +$('kQ').value, v = $('kNew').value;
    if (!(q >= 1 && q <= 60)) return;
    const key = KEYS[b][t].k.split(''); if (key[q - 1] === v) { $('kMsg').textContent = 'উত্তর একই আছে।'; return; }
    key[q - 1] = v; $('kSave').disabled = true; $('kMsg').textContent = 'সংরক্ষণ হচ্ছে…';
    try {
      const r = await api('setkey', { book: b, test: t, key: key.join('') });
      KEYS[b][t].k = key.join('');
      keyQ(); adm = null;
      $('kMsg').textContent = `✓ টেস্ট ${T2(t)}-এর ${q} নং প্রশ্নের উত্তর এখন ${L[+v]}। আগের ${r.rescored}টি খাতার নম্বর নতুন করে হিসাব হয়েছে।`;
    } catch (e) { $('kMsg').textContent = 'হয়নি: ' + e.message; }
    $('kSave').disabled = false;
  };
  keyUI();

  const esc = x => String(x == null ? '' : x).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  $('aQ').oninput = () => adm && drawAdmin();
  $('aRe').onclick = loadAdmin;
  $('aDl').onclick = () => {
    if (!adm) return;
    const st = {}; adm.students.forEach(s => st[s.roll] = s);
    const lines = [['Roll', 'Name', 'Mobile', 'Email', 'Joined', 'Date', 'Subject', 'Test', 'Correct', 'Wrong', 'Blank', 'Score']];
    adm.students.forEach(s => { const rs = adm.results.filter(r => r.roll === s.roll);
      if (!rs.length) lines.push([s.roll, s.name, s.mobile, s.email, fmtD(s.joined), '', '', '', '', '', '', '']);
      rs.forEach(r => lines.push([s.roll, s.name, s.mobile, s.email, fmtD(s.joined), new Date(r.time).toLocaleString('en-GB'), BOOKS[r.book] || r.book, T2(r.test), r.correct, r.wrong, r.blank, r.score])); });
    adm.results.filter(r => !st[r.roll]).forEach(r => lines.push([r.roll, '', '', '', '', new Date(r.time).toLocaleString('en-GB'), BOOKS[r.book] || r.book, T2(r.test), r.correct, r.wrong, r.blank, r.score]));
    const csv = '\ufeff' + lines.map(l => l.map(v => '"' + String(v).replace(/"/g, '""') + '"').join(',')).join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = 'MTPB_all_students_' + new Date().toISOString().slice(0, 10) + '.csv'; a.click();
  };
})();
