// หน้าดูค่า TRASH: ต้นอ้อยแอนิเมชันแบ่งสัดส่วนสิ่งปนเปื้อน + รายการรถ (ไม่มีตาราง)
(function () {
  'use strict';
  const { esc, $, fmt, thDate, todayStr, calc, status, cane } = TR;
  const q = new URLSearchParams(location.search);
  const TV = q.get('tv') === '1'; if (TV) document.body.classList.add('tv');
  const ls = { get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
  const S = { shown: null, day: q.get('day') || todayStr(), data: null, sel: null, pinned: false, sig: '', fails: 0, sound: ls.get('chem_sound', true), ctx: null };

  // ---- เสียงเตือน ----
  function beep() {
    if (!S.sound) return;
    try {
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return; S.ctx = S.ctx || new C(); if (S.ctx.state === 'suspended') S.ctx.resume();
      [0, .35, .7].forEach(d => { const o = S.ctx.createOscillator(), g = S.ctx.createGain(), t = S.ctx.currentTime + d; o.type = 'square'; o.frequency.value = 880; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.3, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .28); o.connect(g); g.connect(S.ctx.destination); o.start(t); o.stop(t + .3); });
    } catch (e) {}
  }
  const unlock = () => { try { const C = window.AudioContext || window.webkitAudioContext; if (C) { S.ctx = S.ctx || new C(); if (S.ctx.state === 'suspended') S.ctx.resume(); } } catch (e) {} };
  ['pointerdown', 'keydown'].forEach(e => document.addEventListener(e, unlock, { passive: true }));
  const soundLabel = () => { $('soundBtn').textContent = S.sound ? '🔔 เสียงเปิด' : '🔕 เสียงปิด'; };
  $('soundBtn').onclick = () => { S.sound = !S.sound; ls.set('chem_sound', S.sound); soundLabel(); if (S.sound) beep(); };
  soundLabel(); TR.themeUi($('themeBtn'), $('themePop'));

  const withMax = (r, cfg) => { const t = (cfg.types || []).find(x => x.name === r.cane); return Object.assign({}, r, { plate: r.plate || 'รอใส่ทะเบียน' }, calc(r, t && t.max != null ? +t.max : null), { max: t && t.max != null ? +t.max : null }); };

  function hero(r, cfg) {
    if (!r) return '<div class="stage" style="grid-column:1/-1"><div class="empty">ยังไม่มีผล TRASH ของวันที่ ' + esc(thDate(S.day)) + '<br><small>เมื่อพนักงานกรอกผลคันแรก ต้นอ้อยจะแสดงที่นี่ทันที</small></div></div>';
    const st = status(r), over = r.over;
    const gp = r.max ? Math.min(100, r.pct / (r.max * 1.25) * 100) : Math.min(100, (r.pct || 0) * 5);
    const verdict = r.max == null ? 'ยังไม่ได้กำหนดเกณฑ์ของ' + esc(r.cane) : over ? 'เกินเกณฑ์ ' + fmt(r.pct - r.max, 2) + '% — ' + esc(cfg.note || 'โปรดแจ้งชาวไร่ทันที') : st === 'warn' ? 'ใกล้เกณฑ์ (ห้ามเกิน ' + fmt(r.max) + '%)' : 'ผ่านเกณฑ์ (ห้ามเกิน ' + fmt(r.max) + '%)';
    return '<div class="stage ' + (over ? 'bad' : '') + '" id="stage">' + cane(r) + '</div>' +
      '<div class="info"><div class="chips"><span class="chip">📅 ' + esc(thDate(r.day)) + '</span><span class="chip">🕒 ' + esc(r.time) + ' น.</span><span class="chip">🌾 ' + esc(r.cane) + '</span>' + (r.farmer ? '<span class="chip">👤 ' + esc(r.farmer) + '</span>' : '') + '</div>' +
      '<div><small class="hint">ทะเบียนรถ</small><br><span class="plate">' + esc(r.plate) + '</span></div>' +
      '<div><small class="hint">สิ่งปนเปื้อน (ยอด + กาบใบ + ราก/ดิน/ทราย)</small><div class="big st-' + st + '">' + fmt(r.pct, 2) + '<small> %</small></div></div>' +
      '<div class="gauge ' + st + '"><i style="width:' + gp + '%"></i></div>' +
      '<div class="verdict ' + (over ? 'bad' : 'st-' + st) + '">' + verdict + '</div>' +
      '<div class="hint">ตัวอย่าง ' + fmt(r.sample) + ' กก. · สิ่งปนเปื้อนรวม ' + fmt(r.contam) + ' กก. · ยิ่งต่ำยิ่งดี</div></div>';
  }
  function paint() {
    const d = S.data; if (!d) return;
    const cfg = d.cfg, recs = d.records.map(r => withMax(r, cfg)).sort((a, b) => (a.time < b.time ? 1 : a.time > b.time ? -1 : 0));
    const sig = JSON.stringify([d.day, d.cane, recs.map(r => [r.id, r.plate, r.cane, r.time, r.sample, r.tops, r.leaves, r.soil, r.max])]) + S.sel;
    // คันที่แสดง: ถ้าผู้ใช้ไม่ได้เลือกเอง ให้ตามคันล่าสุดเสมอ
    let cur = S.pinned ? recs.find(r => r.id === S.sel) : null; if (!cur) { cur = recs[0] || null; S.pinned = false; }
    const sel = cur && cur.id;
    const fullSig = sig + '|' + sel; if (fullSig === S.sig) return; S.sig = fullSig;
    S.sel = sel;
    const over = recs.filter(r => r.over), avg = recs.length ? recs.reduce((a, r) => a + (r.pct || 0), 0) / recs.length : null;
    $('kpis').innerHTML = [['จำนวนรถ', recs.length, ''], ['เกินเกณฑ์', over.length, over.length ? 'bad' : 'ok'], ['% เฉลี่ย', avg == null ? '-' : fmt(avg, 2), ''], ['อ้อยเข้าหีบ (ตัน)', d.cane ? fmt(d.cane) : '-', ''], ['% สูงสุด', recs.length ? fmt(Math.max.apply(null, recs.map(r => r.pct || 0)), 2) : '-', '']]
      .map(k => '<div class="kpi ' + k[2] + '"><small>' + k[0] + '</small><div class="num">' + k[1] + '</div></div>').join('');
    $('alerts').innerHTML = over.slice(0, 5).map(r => '<div class="alertbar" role="alert"><b>⚠ ทะเบียน ' + esc(r.plate) + ' (' + esc(r.cane) + ')' + (r.farmer ? ' · ' + esc(r.farmer) : '') + ' เกิน ' + fmt(r.pct, 2) + '% (ห้ามเกิน ' + fmt(r.max) + '%)</b><span>' + esc(cfg.note || 'โปรดแจ้งชาวไร่ทันที') + ' · เวลา ' + esc(r.time) + ' น.</span></div>').join('');
    if (S.shown !== sel || !$('hero').children.length) { S.shown = sel; $('hero').innerHTML = hero(cur, cfg); }
    else { const st = $('stage'); if (st) st.classList.toggle('bad', !!(cur && cur.over)); }
    $('fleet').innerHTML = recs.length ? recs.map(r => '<button class="tk ' + (r.over ? 'bad ' : '') + (r.id === sel ? 'sel' : '') + '" data-id="' + esc(r.id) + '">' + cane(r, { mini: true }) +
      '<span><b>' + esc(r.plate) + '</b><small>' + esc(r.time) + ' น. · ' + esc(r.cane) + '</small>' + (r.farmer ? '<small>👤 ' + esc(r.farmer) + '</small>' : '') + '<span class="p st-' + status(r) + '">' + fmt(r.pct, 2) + '%</span></span></button>').join('') : '<div class="empty" style="grid-column:1/-1">ไม่มีรายการ</div>';
    $('fleet').querySelectorAll('.tk').forEach(b => b.onclick = () => { S.sel = b.dataset.id; S.shown = null; S.pinned = b.dataset.id !== (recs[0] && recs[0].id); S.sig = ''; paint(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
    // เสียงเตือนเมื่อพบคันที่เกินเกณฑ์ใหม่ (วันนี้เท่านั้น, จำคันที่เคยเตือนแล้ว)
    if (d.day === d.today) {
      const seen = ls.get('chem_trash_seen_' + d.day, null), ids = over.map(r => r.id);
      if (seen !== null && ids.some(i => seen.indexOf(i) < 0)) beep();
      ls.set('chem_trash_seen_' + d.day, ids);
    }
  }
  function dayUi() {
    $('dPick').value = S.day; const t = todayStr(); $('dTx').textContent = S.day === t ? 'วันนี้ · ข้อมูลสด' : 'ดูย้อนหลัง';
    $('dNext').disabled = S.day >= t;
  }
  const shift = n => { const d = new Date(S.day + 'T12:00:00'); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); };
  function setDay(v) { if (!v || v === S.day) return; S.shown = null; S.day = v; S.sig = ''; S.sel = null; S.pinned = false; S.data = null; $('hero').innerHTML = ''; dayUi(); tick(true); }
  $('dPrev').onclick = () => setDay(shift(-1)); $('dNext').onclick = () => { if (S.day < todayStr()) setDay(shift(1)); };
  $('dToday').onclick = () => setDay(todayStr()); $('dPick').onchange = e => setDay(e.target.value);
  let timer;
  async function tick(now) {
    clearTimeout(timer);
    try {
      const r = await API.call('getTrash', { day: S.day }); S.data = r; S.fails = 0;
      $('live').classList.add('on'); $('liveTx').textContent = 'LIVE · ' + new Date().toTimeString().slice(0, 8); paint();
    } catch (e) {
      S.fails++; $('live').classList.remove('on'); $('liveTx').textContent = e.code === 'OLD_BACKEND' ? 'Apps Script ยังไม่ใช่ v10' : 'ขาดการเชื่อมต่อ';
      if (!S.data) $('hero').innerHTML = '<div class="stage" style="grid-column:1/-1"><div class="empty">' + esc(e.message) + '</div></div>';
    }
    timer = setTimeout(tick, S.day === todayStr() ? 5000 : 30000);
  }
  dayUi(); tick();
  setInterval(() => { const t = todayStr(); $('dNext').disabled = S.day >= t; }, 60000);
})();
