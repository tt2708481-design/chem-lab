// หน้ากรอกค่า TRASH: กรอกทีละคัน / วางตาราง / แก้ไข-ลบ / ตั้งค่าเกณฑ์ (admin)
(function () {
  'use strict';
  const { esc, $, num, fmt, nowHM, todayStr, calc, status, cane } = TR;
  const S = { cfg: { types: [] }, type: '', editId: null, recs: [], parsed: [] };
  const setMsg = (id, t, cls) => { $(id).innerHTML = t ? '<div class="msg ' + (cls || '') + '">' + t + '</div>' : ''; };
  const maxOf = name => { const t = S.cfg.types.find(x => x.name === name); return t && t.max != null ? +t.max : null; };

  // ---------- เข้าสู่ระบบ ----------
  function showLogin() { $('loginView').hidden = false; $('appView').hidden = true; $('btnOut').hidden = true; $('who').textContent = ''; }
  async function enter() {
    $('loginView').hidden = true; $('appView').hidden = false; $('btnOut').hidden = false;
    const me = API.session().user; $('who').textContent = me.name || me.username; $('cfgBox').hidden = me.role !== 'admin';
    $('fDay').value = $('lDay').value = $('pDay').value = todayStr(); $('fTime').value = nowHM();
    try { await load(true); } catch (e) { if (e.code === 'AUTH') return showLogin(); setMsg('fMsg', esc(e.message), 'bad'); }
  }
  $('btnLogin').onclick = async () => {
    $('loginErr').textContent = '';
    try { const r = await API.call('login', { username: $('user').value.trim(), password: $('pass').value }); API.setSession({ token: r.token, user: r.user }); $('pass').value = ''; enter(); }
    catch (e) { $('loginErr').textContent = e.message; }
  };
  $('pass').addEventListener('keydown', e => { if (e.key === 'Enter') $('btnLogin').click(); });
  $('btnOut').onclick = () => { API.clear(); showLogin(); };

  async function load(clear) {
    const r = await API.call('getTrash', { day: $('lDay').value || todayStr() });
    S.cfg = r.cfg; S.recs = r.records; $('dCane').value = r.cane == null ? '' : r.cane; $('dCaneMsg').textContent = '';
    if (API.session().user.role === 'admin') { try { S.cfg = (await API.call('trashGetCfg')).cfg; } catch (e) {} }
    drawTypes(); drawRecs(); drawCfg(); preview(); if (!$('pGrid').hidden) { $('gDay').value = $('lDay').value; gridFill(S.recs, !!clear); }
  }
  // ---------- ฟอร์มทีละคัน ----------
  function drawTypes() {
    if (!S.cfg.types.some(t => t.name === S.type)) S.type = '';
    $('fTypes').innerHTML = S.cfg.types.map(t => '<button type="button" data-n="' + esc(t.name) + '" class="' + (t.name === S.type ? 'on' : '') + '">' + esc(t.name) + (t.max != null ? ' <small>(ห้ามเกิน ' + fmt(t.max) + '%)</small>' : '') + '</button>').join('');
    $('fTypes').querySelectorAll('button').forEach(b => b.onclick = () => { S.type = b.dataset.n; drawTypes(); preview(); });
  }
  const form = () => ({ farmer: $('fFarmer').value, plate: $('fPlate').value, cane: S.type, sample: $('fSample').value, tops: $('fTops').value, leaves: $('fLeaves').value, soil: $('fSoil').value });
  function preview() {
    const f = form(), c = calc(f, maxOf(f.cane)), st = status(c);
    $('pv').innerHTML = cane(c, { mini: true }) + '<div><small class="hint">สิ่งปนเปื้อนรวม ' + fmt(c.contam) + ' กก.</small><div class="big st-' + st + '">' + (c.pct == null ? '-' : fmt(c.pct, 2)) + '<small> %</small></div>' +
      '<small class="' + (c.over ? 'st-bad' : 'hint') + '">' + (c.max == null ? (f.cane ? 'ยังไม่ได้ตั้งเกณฑ์ชนิดนี้' : 'เลือกชนิดอ้อย') : c.over ? '⚠ เกินเกณฑ์ (ห้ามเกิน ' + fmt(c.max) + '%)' : '✓ ไม่เกินเกณฑ์ (ห้ามเกิน ' + fmt(c.max) + '%)') + '</small></div>';
  }
  ['fPlate', 'fFarmer', 'fSample', 'fTops', 'fLeaves', 'fSoil'].forEach(i => $(i).addEventListener('input', preview));
  $('fNow').onclick = () => { $('fTime').value = nowHM(); };
  function clearForm(keepDay) { S.editId = null; ['fPlate', 'fFarmer', 'fSample', 'fTops', 'fLeaves', 'fSoil'].forEach(i => { $(i).value = ''; }); $('fTime').value = nowHM(); if (!keepDay) $('fDay').value = todayStr(); $('btnSave').textContent = 'บันทึกและแสดงผล'; preview(); }
  $('btnClear').onclick = () => { clearForm(); setMsg('fMsg', ''); };
  async function save(list, msgId) {
    const r = await API.call('trashSave', { records: list });
    let t = 'บันทึกแล้ว ' + r.saved + ' คัน';
    if (r.over) t += ' · <b>⚠ พบเกินเกณฑ์ ' + r.over + ' คัน</b>' + (r.mailSent ? ' ส่งอีเมลแล้ว' : '') + (r.mailError ? ' (ส่งอีเมลไม่สำเร็จ: ' + esc(r.mailError) + ')' : '');
    setMsg(msgId, t, r.over ? 'bad' : 'ok'); return r;
  }
  $('btnSave').onclick = async () => {
    const f = form(); if (!f.plate.trim()) { setMsg('fMsg', 'กรุณาใส่ทะเบียนรถ (ถ้ายังไม่มีทะเบียน ให้ใช้แท็บ "ตารางแบบแล็บ")', 'bad'); return; }
    f.day = $('fDay').value; f.time = $('fTime').value; if (S.editId) f.id = S.editId;
    $('btnSave').disabled = true;
    try { await save([f], 'fMsg'); const d = f.day; clearForm(true); $('lDay').value = d; await load(); if (!$('rSum').hidden) loadSum(); $('fPlate').focus(); }
    catch (e) { if (e.code === 'AUTH') return showLogin(); setMsg('fMsg', esc(e.message), 'bad'); }
    $('btnSave').disabled = false;
  };
  // ---------- รายการ ----------
  function drawRecs() {
    const rs = S.recs.map(r => { const c = calc(r, maxOf(r.cane)); return Object.assign({}, r, c); }).sort((a, b) => (a.time < b.time ? 1 : -1));
    const n = rs.length, sumP = rs.reduce((a, r) => a + (r.pct || 0), 0), sumC = rs.reduce((a, r) => a + r.contam, 0), sumS = rs.reduce((a, r) => a + r.sample, 0), nOver = rs.filter(r => r.over).length;
    $('sumbar').innerHTML = n ? [['จำนวนรถ', n + ' คัน'], ['% เฉลี่ยต่อคัน', fmt(sumP / n, 2) + '%'], ['% ถ่วงน้ำหนัก', fmt(sumC / sumS * 100, 2) + '%'], ['เกินเกณฑ์', nOver + ' คัน'], ['สิ่งปนเปื้อนรวม', fmt(sumC) + ' กก.']].map(x => '<div><small>' + x[0] + '</small><b>' + x[1] + '</b></div>').join('') : '';
    $('recs').innerHTML = rs.length ? rs.map(r => '<div class="rec ' + (r.over ? 'bad' : '') + '">' + cane(r, { mini: true }) + '<div><b>' + esc(r.plate) + '</b> <small class="hint">🕒 ' + esc(r.time) + ' น. · ' + esc(r.cane) + (r.farmer ? ' · 👤 ' + esc(r.farmer) : '') + '</small><br><span class="st-' + status(r) + '"><b>' + fmt(r.pct, 2) + '%</b></span> <small class="hint">รวม ' + fmt(r.contam) + ' กก. · ยอด ' + fmt(r.tops) + ' · กาบใบ ' + fmt(r.leaves) + ' · ดิน ' + fmt(r.soil) + ' / ตัวอย่าง ' + fmt(r.sample) + ' กก.</small></div>' +
      '<div style="display:grid;gap:4px"><button class="btn sm" data-e="' + esc(r.id) + '">แก้ไข</button><button class="btn sm" data-d="' + esc(r.id) + '">ลบ</button></div></div>').join('') : '<div class="empty">ยังไม่มีรายการของวันนี้</div>';
    $('recs').querySelectorAll('[data-e]').forEach(b => b.onclick = () => {
      const r = S.recs.find(x => x.id === b.dataset.e); S.editId = r.id; S.type = r.cane; $('fDay').value = r.day; $('fTime').value = r.time; $('fPlate').value = r.plate; $('fFarmer').value = r.farmer || ''; $('fSample').value = r.sample; $('fTops').value = r.tops; $('fLeaves').value = r.leaves; $('fSoil').value = r.soil;
      $('btnSave').textContent = 'บันทึกการแก้ไข'; drawTypes(); preview(); setTab(true); window.scrollTo({ top: 0, behavior: 'smooth' }); });
    $('recs').querySelectorAll('[data-d]').forEach(b => b.onclick = async () => { if (!confirm('ลบรายการนี้?')) return; try { await API.call('trashDelete', { id: b.dataset.d }); await load(); } catch (e) { setMsg('fMsg', esc(e.message), 'bad'); } });
  }
  $('lDay').onchange = () => load(true).catch(e => setMsg('fMsg', esc(e.message), 'bad'));
  // ---------- สรุปรายวัน / สะสม ----------
  function rTab(list) { $('rList').hidden = !list; $('rSum').hidden = list; $('rTabList').classList.toggle('on', list); $('rTabSum').classList.toggle('on', !list); if (!list) loadSum(); }
  $('rTabList').onclick = () => rTab(true); $('rTabSum').onclick = () => rTab(false);
  async function loadSum() {
    try {
      const r = await API.call('getTrashSummary', { days: 31 });
      $('sumTb').innerHTML = '<tr><th>วันที่</th><th>คัน</th><th>% TRASH วัน</th><th>อ้อยเข้าหีบ (ตัน)</th><th>TRASH (ตัน)</th><th>เกิน</th><th>อ้อยสะสม (ตัน)</th><th>TRASH สะสม (ตัน)</th><th>% TRASH สะสม</th></tr>' +
        r.days.map(d => '<tr class="' + (d.over ? 'bad' : '') + '"><td><a href="#" data-d="' + d.day + '">' + esc(TR.thDate(d.day)) + '</a></td><td>' + d.n + '</td><td>' + (d.wPct == null ? '-' : fmt(d.wPct, 2) + '%') + '</td><td><input class="cn" data-d="' + d.day + '" value="' + (d.cane || '') + '" inputmode="decimal" style="width:100px;padding:3px 6px"></td><td>' + (d.trashTon == null ? '-' : fmt(d.trashTon, 2)) + '</td><td>' + d.over + '</td><td>' + (d.cumCane ? fmt(d.cumCane) : '-') + '</td><td>' + (d.cumCane ? fmt(d.cumTrashTon, 2) : '-') + '</td><td><b>' + (d.cumTrashPct == null ? '-' : fmt(d.cumTrashPct, 2) + '%') + '</b></td></tr>').join('');
      $('sumTb').querySelectorAll('a[data-d]').forEach(t => t.onclick = e => { e.preventDefault(); $('lDay').value = t.dataset.d; rTab(true); load(); });
      $('sumTb').querySelectorAll('input.cn').forEach(t => t.onchange = async () => { try { await API.call('trashSaveDay', { day: t.dataset.d, cane: t.value }); loadSum(); } catch (e) { alert(e.message); } });
    } catch (e) { $('sumTb').innerHTML = '<tr><td>' + esc(e.message) + '</td></tr>'; }
  }
  $('dCaneSave').onclick = async () => {
    try { await API.call('trashSaveDay', { day: $('lDay').value, cane: $('dCane').value }); $('dCaneMsg').textContent = 'บันทึกแล้ว'; if (!$('rSum').hidden) loadSum(); } catch (e) { $('dCaneMsg').textContent = e.message; }
  };

  // ---------- ตารางแบบแล็บ: แถว = เวลาเก็บตัวอย่าง, 3 บล็อก (สด / ไฟไหม้ / รถตัด) ----------
  const GB = ['สด', 'ไฟไหม้', 'รถตัด'], GK = ['plate', 'queue', 'sample', 'tops', 'leaves', 'soil', 'pct'], DEF_T = ['01:00', '04:00', '07:00', '10:00', '13:00', '16:00', '19:00', '22:00'];
  const G = { rows: 24, ids: {}, built: false };
  const gid = (r, b) => 'L' + $('gDay').value + '-' + (r + 1) + '-' + b;
  const normT = v => { const m = /(\d{1,2})[:.](\d{2})/.exec(String(v || '')); return m ? ('0' + m[1]).slice(-2) + ':' + m[2] : ''; };
  const gi = (r, b, k) => document.querySelector('#gTb input[data-r="' + r + '"][data-b="' + b + '"][data-k="' + k + '"]');
  const gt = r => document.querySelector('#gTb input[data-r="' + r + '"][data-k="time"]');
  const gType = b => S.cfg.types.find(t => b === 0 ? /สด/.test(t.name) : b === 1 ? /ไฟไหม้/.test(t.name) : /รถตัด|ตัด/.test(t.name));
  function buildGrid() {
    const keep = {}; document.querySelectorAll('#gTb input').forEach(i => { if (i.value) keep[i.dataset.r + '|' + i.dataset.b + '|' + i.dataset.k] = i.value; });
    const nm = ['น้ำหนักอ้อยสด (กก.)', 'น้ำหนักอ้อยไฟไหม้ (กก.)', 'น้ำหนักอ้อยรถตัด (กก.)'];
    let h = '<thead><tr><th class="t" rowspan="3">เวลา<br>เก็บตัวอย่าง</th>' + GB.map((g, b) => { const t = gType(b); return '<th class="b' + b + '" colspan="8">' + nm[b] + (t ? (t.max != null ? ' · ห้ามเกิน ' + fmt(t.max) + '%' : '') : ' · <span class="st-bad">ยังไม่มีชนิดนี้ในตั้งค่า</span>') + '</th>'; }).join('') + '</tr><tr>' +
      GB.map(() => '<th>ทะเบียนรถ</th><th>ลำดับคิว</th><th>ตัวอย่าง</th><th>ยอด</th><th>กาบ ใบอ้อย</th><th>ราก/แขนง ดินทราย</th><th>% Trash</th><th></th>').join('') + '</tr><tr>' + GB.map(() => '<th></th><th></th><th>อ้อย</th><th>อ้อย</th><th></th><th></th><th></th><th></th>').join('') + '</tr></thead><tbody>';
    for (let r = 0; r < G.rows; r++) {
      h += '<tr data-r="' + r + '"><td class="t"><input data-r="' + r + '" data-k="time" placeholder="--:--" value="' + (keep[r + '|undefined|time'] || '') + '"></td>';
      GB.forEach((g, b) => { const off = !gType(b);
        h += GK.map(k => '<td class="' + (k === 'plate' ? 'w' : k === 'queue' ? 'q' : k === 'pct' ? 'p' : 'n') + (off ? ' off' : '') + '" id="gc-' + r + '-' + b + '-' + k + '"><input class="gi" data-r="' + r + '" data-b="' + b + '" data-k="' + k + '" ' + (k === 'plate' || k === 'queue' ? '' : 'inputmode="decimal" ') + 'value="' + esc(keep[r + '|' + b + '|' + k] || '') + '"' + (off ? ' disabled' : '') + '></td>').join('') + '<td style="width:8px"></td>';
      });
      h += '</tr>';
    }
    $('gTb').innerHTML = h + '</tbody>';
    if (!G.built) for (let r = 0; r < DEF_T.length; r++) if (!gt(r).value) gt(r).value = DEF_T[r];
    G.built = true; for (let r = 0; r < G.rows; r++) GB.forEach((g, b) => gRecalc(r, b));
  }
  function gVals(r, b) { const o = {}; GK.forEach(k => { const i = gi(r, b, k); o[k] = i ? i.value.trim() : ''; }); return o; }
  function gRecalc(r, b) {
    const v = gVals(r, b), c = calc(v, (gType(b) || {}).max == null ? null : +gType(b).max), cell = $('gc-' + r + '-' + b + '-pct'), inp = gi(r, b, 'pct');
    if (!cell || !inp) return; const has = c.sample > 0 || c.contam > 0 || v.pct !== '', given = v.pct !== '' && isFinite(parseFloat(v.pct));
    cell.className = 'p'; cell.title = given ? 'ค่า % ที่กรอก/วางจากตาราง (ไม่คำนวณทับ)' : 'ยังไม่ได้ใส่ % ระบบคำนวณให้';
    inp.placeholder = !given && c.sample > 0 ? fmt(c.pct, 2) : '';
    if (has && c.pct != null) cell.classList.add(!given && c.contam > c.sample ? 'bad' : status(c));
    if (!given && c.contam > c.sample && c.sample > 0) cell.title = 'สิ่งปนเปื้อนมากกว่าตัวอย่าง';
    const row = document.querySelector('#gTb tr[data-r="' + r + '"]'); if (row) row.classList.toggle('err', GB.some((g, bb) => { const w = gVals(r, bb), x = calc(w, null); return w.pct === '' && x.contam > x.sample && x.contam > 0; }));
    GK.forEach(k => { const i = gi(r, b, k); if (i) i.parentNode.classList.toggle('saved', !!G.ids[gid(r, b)] && (v.sample !== '' || v.plate !== '')); });
  }
  document.addEventListener('input', e => { const t = e.target; if (t.matches && t.matches('#gTb input.gi')) gRecalc(+t.dataset.r, +t.dataset.b); });
  document.addEventListener('change', e => { const t = e.target; if (t.matches && t.matches('#gTb input[data-k="time"]')) t.value = normT(t.value); });
  function gridFill(recs, clear) {
    if (!G.built) return;
    if (clear) { G.ids = {}; document.querySelectorAll('#gTb input').forEach(i => { i.value = ''; }); DEF_T.forEach((t, r) => { gt(r).value = t; }); }
    const mine = (recs || []).filter(x => /^L\d{4}-\d{2}-\d{2}-\d+-\d$/.test(x.id));
    const maxR = Math.max.apply(null, mine.map(x => +x.id.split('-')[3]).concat([0]));
    if (maxR > G.rows) { G.rows = Math.ceil(maxR / 8) * 8; buildGrid(); }
    mine.forEach(x => { const m = x.id.split('-'), r = +m[3] - 1, b = +m[4], set = (k, v) => { const i = gi(r, b, k); if (i) i.value = v; };
      G.ids[x.id] = true; if (gt(r) && x.time) gt(r).value = x.time;
      set('plate', x.plate || ''); set('queue', String(x.farmer || '').replace(/^คิว\s*/, '')); set('sample', x.sample || ''); set('tops', x.tops || ''); set('leaves', x.leaves || ''); set('soil', x.soil || ''); set('pct', x.pct == null ? '' : x.pct); });
    for (let r = 0; r < G.rows; r++) GB.forEach((g, b) => gRecalc(r, b));
  }
  $('gAdd').onclick = () => { G.rows += 8; buildGrid(); gridFill(S.recs, false); };
  $('gClear').onclick = () => { if (confirm('ล้างข้อมูลที่ยังไม่บันทึกในตารางนี้? (ข้อมูลที่บันทึกแล้วจะโหลดกลับมา)')) { G.built = true; gridFill(S.recs, true); setMsg('gMsg', ''); } };
  $('gDay').onchange = () => { $('lDay').value = $('gDay').value; load(true); };
  // วางทั้งตารางจาก Excel
  document.addEventListener('paste', e => {
    const t = e.target; if (!(t.matches && t.matches('#gTb input'))) return;
    const text = (e.clipboardData || window.clipboardData).getData('text'); if (!/[\t\n]/.test(text.replace(/\s+$/, ''))) return;
    e.preventDefault();
    const rows = text.replace(/\s+$/, '').split(/\r?\n/).map(l => l.split('\t').map(c => c.trim())), L = blockLayout(rows); let n = 0;
    const put = (r, b, k, v) => { v = cell(v); if (v === '') return; const i = b == null ? gt(r) : gi(r, b, k); if (i && !i.disabled) { i.value = b == null ? normT(v) : v; } };
    if (L) {
      const data = rows.slice(L.h).filter(r => !/รวม|เฉลี่ย|total/i.test(r[0] || '') && r.some(c => cell(c) !== ''));
      while (G.rows < data.length) { G.rows += 8; buildGrid(); }
      data.forEach((r, i) => { put(i, null, null, normT(r[0])); L.blocks.forEach(bk => { const b = Math.max(0, GB.findIndex(x => x === bk.label)); GK.forEach(k => { if (bk[k] !== undefined) put(i, b, k, r[bk[k]]); }); }); n++; });
    } else {   // ไม่มีหัวตาราง: วางต่อจากช่องที่เลือก ตามลำดับคอลัมน์ในตาราง
      const flat = [{ k: 'time' }]; GB.forEach((g, b) => { GK.forEach(k => flat.push({ b, k })); });
      let c0 = t.dataset.k === 'time' ? 0 : 1 + (+t.dataset.b) * 7 + GK.indexOf(t.dataset.k); const r0 = +t.dataset.r;
      while (G.rows < r0 + rows.length) { G.rows += 8; buildGrid(); }
      rows.forEach((r, i) => { r.forEach((v, j) => { const f = flat[c0 + j]; if (f) put(r0 + i, f.k === 'time' ? null : f.b, f.k, v); }); n++; });
    }
    for (let r = 0; r < G.rows; r++) GB.forEach((g, b) => gRecalc(r, b));
    setMsg('gMsg', 'วางข้อมูล ' + n + ' แถวแล้ว — ตรวจสอบ แล้วกด "บันทึกทั้งตาราง"', 'ok');
  });
  $('gSave').onclick = async () => {
    const day = $('gDay').value, recs = [], dels = [], errs = [];
    for (let r = 0; r < G.rows; r++) GB.forEach((g, b) => {
      const v = gVals(r, b), id = gid(r, b), c = calc(v, null), gp = v.pct !== '' && isFinite(parseFloat(v.pct)), has = c.sample > 0 || c.tops > 0 || c.leaves > 0 || c.soil > 0 || gp, tag = 'แถว ' + (r + 1) + ' อ้อย' + g;
      if (!has) { if (G.ids[id] && v.plate === '') dels.push(id); else if (G.ids[id]) errs.push(tag + ': ใส่ตัวอย่างก่อน (หรือล้างทะเบียนเพื่อลบ)'); return; }
      const t = gType(b); if (!t) { errs.push(tag + ': ยังไม่มีชนิดนี้ในตั้งค่า'); return; }
      if (!(c.sample > 0) && !gp) { errs.push(tag + ': ไม่มีน้ำหนักตัวอย่าง'); return; }
      if (!gp && c.contam > c.sample + 1e-9) { errs.push(tag + ': สิ่งปนเปื้อน ' + fmt(c.contam) + ' กก. มากกว่าตัวอย่าง ' + fmt(c.sample) + ' กก.'); return; }
      let tm = normT(gt(r).value); if (!tm) { tm = nowHM(); gt(r).value = tm; }
      recs.push({ id, day, time: tm, plate: v.plate, farmer: v.queue ? 'คิว ' + v.queue : '', cane: t.name, sample: c.sample, tops: c.tops, leaves: c.leaves, soil: c.soil, pct: gp ? v.pct : '' });
    });
    $('gSave').disabled = true;
    try {
      let r = null; if (recs.length) r = await API.call('trashSave', { records: recs });
      for (const id of dels) await API.call('trashDelete', { id });
      let t = 'บันทึกแล้ว ' + recs.length + ' รายการ' + (dels.length ? ' · ลบ ' + dels.length : '') + (r && r.over ? ' · <b>⚠ เกินเกณฑ์ ' + r.over + ' คัน</b>' + (r.mailSent ? ' ส่งอีเมลแล้ว' : '') + (r.mailError ? ' (ส่งอีเมลไม่สำเร็จ: ' + esc(r.mailError) + ')' : '') : '');
      if (errs.length) t += '<br><b>ข้าม ' + errs.length + ' รายการที่ผิด (ยังไม่บันทึก):</b><br>' + errs.map(esc).join('<br>');
      setMsg('gMsg', t, errs.length || (r && r.over) ? 'bad' : 'ok');
      $('lDay').value = day; await load(false);
    } catch (e) { if (e.code === 'AUTH') return showLogin(); setMsg('gMsg', esc(e.message), 'bad'); }
    $('gSave').disabled = false;
  };
  // ---------- วางตาราง ----------
  function setTab(m) { m = m === true ? 'one' : m === false ? 'paste' : m; $('pOne').hidden = m !== 'one'; $('pGrid').hidden = m !== 'grid'; $('pPaste').hidden = m !== 'paste'; ['One', 'Grid', 'Paste'].forEach(k => $('tab' + k).classList.toggle('on', m === k.toLowerCase())); $('cols').classList.toggle('wide', m === 'grid'); if (m === 'grid') { $('gDay').value = $('lDay').value; buildGrid(); gridFill(S.recs, true); } }
  $('tabOne').onclick = () => setTab('one'); $('tabGrid').onclick = () => setTab('grid'); $('tabPaste').onclick = () => setTab('paste');
  const HDR = [['time', /เวลา/], ['plate', /ทะเบียน|plate/i], ['farmer', /กลุ่มตัด|ชาวไร่|ชื่อ/], ['cane', /ชนิด/], ['pct', /%|เปอร์เซ็นต์/], ['sum', /^รวม|รวม$/], ['tops', /ยอด/], ['leaves', /กาบ|ใบ/], ['soil', /ราก|แขนง|ดิน|ทราย/], ['sample', /ตัวอย่าง|น้ำหนักอ้อย|น้ำหนักรวม/]];
  const isNum = v => /^-?\d+(\.\d+)?$/.test(String(v).replace(/,/g, '').trim());
  // ---- แบบฟอร์ม Excel ของห้องแล็บ: แถว = เวลาเก็บตัวอย่าง, แนวนอนแบ่งเป็นบล็อก อ้อยสด / อ้อยไฟไหม้ / อ้อยรถตัด ----
  // แต่ละบล็อก: ทะเบียนรถ | ลำดับคิว | ตัวอย่าง | ยอด | กาบใบ | ราก/ดินทราย | % Trash  (ช่องที่เป็น E หรือ #ERROR ถือว่าว่าง)
  const cell = v => { v = String(v == null ? '' : v).trim(); return /^(E|#[A-Z/0!?]+)$/i.test(v) ? '' : v; };
  function typeFor(label) {
    const T = S.cfg.types, f = re => T.find(t => re.test(t.name));
    return /ไฟไหม้/.test(label) ? f(/ไฟไหม้/) : /รถตัด|ตัด/.test(label) ? f(/รถตัด|ตัด/) : /สด/.test(label) ? f(/สด/) : null;
  }
  function blockLayout(rows) {
    let h = 0; while (h < rows.length && h < 4 && !/^\d{1,2}[:.]\d{2}/.test(rows[h][0] || '') && !rows[h].some((c, i) => i > 0 && isNum(c))) h++;
    const hdr = rows.slice(0, h), w = Math.max.apply(null, rows.map(r => r.length));
    if (!hdr.length) return null;
    const colTxt = c => hdr.map(r => r[c] || '').join(' ');
    const plates = []; for (let c = 0; c < w; c++) if (/ทะเบียน/.test(colTxt(c))) plates.push(c);
    const groups = []; for (let c = 0; c < w; c++) { const m = /(สด|ไฟไหม้|รถตัด)/.exec(hdr.map(r => r[c] || '').filter(t => /น้ำหนัก|อ้อย|รถตัด/.test(t)).join(' ')); if (m) groups.push({ c, label: m[1] }); }
    if (plates.length < 2 || groups.length < 2) return null;
    const blocks = plates.map((pc, k) => {
      const end = k + 1 < plates.length ? plates[k + 1] : w, g = groups.filter(x => x.c >= pc && x.c < end)[0] || groups.filter(x => x.c <= pc).pop();
      const b = { plate: pc, label: g ? g.label : '' };
      for (let c = pc + 1; c < end; c++) { const t = colTxt(c);
        if (/คิว/.test(t)) b.queue = c; else if (/ตัวอย่าง/.test(t)) b.sample = c; else if (/ยอด/.test(t)) b.tops = c; else if (/กาบ|ใบ/.test(t)) b.leaves = c; else if (/ราก|แขนง|ดิน|ทราย/.test(t)) b.soil = c; else if (/%|trash/i.test(t)) b.pct = c; }
      return b;
    });
    return { h, blocks };
  }
  function parseBlocks(rows) {
    const L = blockLayout(rows); if (!L) return null; const { h, blocks } = L;
    const items = [];
    rows.slice(h).forEach(r => {
      if (/รวม|เฉลี่ย|total/i.test(r[0] || '')) return;
      const tm = /(\d{1,2})[:.](\d{2})/.exec(r[0] || ''), time = tm ? ('0' + tm[1]).slice(-2) + ':' + tm[2] : '';
      blocks.forEach(b => {
        const g = k => (b[k] === undefined ? '' : cell(r[b[k]]));
        const nums = ['sample', 'tops', 'leaves', 'soil'].map(k => num(g(k)));
        if (!g('plate') && !nums.some(n => n > 0) && g('pct') === '') return;
        const t = typeFor(b.label), it = { plate: g('plate'), farmer: g('queue') ? 'คิว ' + g('queue') : '', cane: t ? t.name : 'อ้อย' + b.label, time, sample: nums[0], tops: nums[1], leaves: nums[2], soil: nums[3], pct: g('pct'), err: '' };
        const contam = it.tops + it.leaves + it.soil;
        if (!t) it.err = 'ยังไม่มีชนิด "อ้อย' + b.label + '" ในตั้งค่า (ผู้ดูแลเพิ่มก่อน)';
        else if (!it.sample && it.pct === '') it.err = 'ไม่มีน้ำหนักตัวอย่าง';
        else if (it.pct === '' && contam > it.sample + 1e-9) it.err = 'สิ่งปนเปื้อนรวม ' + fmt(contam) + ' กก. มากกว่าตัวอย่าง ' + fmt(it.sample) + ' กก. (' + fmt(contam / it.sample * 100, 0) + '%) ตรวจตัวเลข';
        items.push(it);
      });
    });
    return { items, note: 'พบตารางแบบแยกบล็อก ' + blocks.map(b => 'อ้อย' + b.label).join(' / ') + ' · ' + items.length + ' แถวที่มีข้อมูล' };
  }
  function parsePaste(text) {
    const rows = text.split(/\r?\n/).map(l => l.split('\t').map(c => c.trim())).filter(r => r.some(Boolean));
    if (!rows.length) return { items: [], note: '' };
    const blk = parseBlocks(rows); if (blk) return blk;
    const w = Math.max.apply(null, rows.map(r => r.length));
    const hdrRows = []; for (const r of rows) { if (r.filter(c => isNum(c)).length >= 2) break; hdrRows.push(r); if (hdrRows.length >= 3) break; }
    const map = {};
    for (let c = 0; c < w; c++) {
      const label = hdrRows.map(r => r[c] || '').join(' ');
      const hit = HDR.find(h => h[1].test(label) && map[h[0]] === undefined); if (hit) map[hit[0]] = c;
    }
    // ไม่มีหัวตาราง: ใช้ลำดับ ทะเบียน, ชนิด, ตัวอย่าง, ยอด, กาบใบ, ราก/ดิน
    let data = rows.slice(hdrRows.length), note = '';
    if (map.plate === undefined) { Object.assign(map, { plate: 0, cane: 1, sample: 2, tops: 3, leaves: 4, soil: 5 }); data = rows; note = 'ไม่พบหัวตาราง ใช้ลำดับคอลัมน์: ทะเบียน, ชนิด, น้ำหนักตัวอย่าง, ยอด, กาบใบ, ราก/ดิน/ทราย'; }
    const items = [];
    data.forEach(r => {
      const g = k => (map[k] === undefined ? '' : r[map[k]] || '');
      const plate = g('plate'); if (!plate || /รวม|เฉลี่ย|total/i.test(plate)) return;
      let cn = g('cane'); const t = S.cfg.types.find(x => x.name === cn) || S.cfg.types.find(x => cn && (x.name.indexOf(cn) >= 0 || cn.indexOf(x.name) >= 0));
      const it = { plate, farmer: g('farmer'), cane: t ? t.name : cn, time: /^\d{1,2}[:.]\d{2}/.test(g('time')) ? g('time').replace('.', ':').slice(0, 5) : '', sample: num(g('sample')), tops: num(g('tops')), leaves: num(g('leaves')), soil: num(g('soil')), err: '' };
      const contam = it.tops + it.leaves + it.soil, pct = num(g('pct'));
      if (!it.sample) { const base = num(g('sum')) || contam; if (base && pct) it.sample = Math.round(base / pct * 10000) / 100; }
      if (!t) it.err = 'ไม่รู้จักชนิดอ้อย "' + cn + '"'; else if (!it.sample) it.err = 'ไม่มีน้ำหนักตัวอย่าง'; else if (contam > it.sample + 1e-9) it.err = 'สิ่งปนเปื้อนมากกว่าตัวอย่าง';
      items.push(it);
    });
    return { items, note };
  }
  function drawPrev() {
    const { items, note } = parsePaste($('pText').value); S.parsed = items;
    const ok = items.filter(i => !i.err);
    $('pPrev').innerHTML = items.length ? (note ? '<p class="hint">' + esc(note) + '</p>' : '') + '<div style="overflow:auto;max-height:260px"><table class="prev"><tr><th>เวลา</th><th>ทะเบียน</th><th>ชนิด</th><th>ตัวอย่าง</th><th>ยอด</th><th>กาบใบ</th><th>ดิน</th><th>%</th><th></th></tr>' +
      items.map(i => { const c = calc(i, maxOf(i.cane)); return '<tr class="' + (i.err || c.over ? 'bad' : '') + '"><td>' + esc(i.time || '-') + '</td><td>' + esc(i.plate) + '</td><td>' + esc(i.cane) + '</td><td>' + fmt(i.sample) + '</td><td>' + fmt(i.tops) + '</td><td>' + fmt(i.leaves) + '</td><td>' + fmt(i.soil) + '</td><td>' + fmt(c.pct, 2) + '</td><td style="white-space:normal;min-width:160px">' + esc(i.err || (c.over ? '⚠ เกินเกณฑ์' : '✓')) + '</td></tr>'; }).join('') + '</table></div>' : '<p class="hint">ยังไม่มีข้อมูล</p>';
    $('btnImport').disabled = !ok.length; $('btnImport').textContent = ok.length ? 'นำเข้า ' + ok.length + ' คัน' + (items.length > ok.length ? ' (ข้ามแถวที่ผิด ' + (items.length - ok.length) + ')' : '') : 'นำเข้า';
  }
  $('pText').addEventListener('input', drawPrev);
  $('btnImport').onclick = async () => {
    const day = $('pDay').value, list = S.parsed.filter(i => !i.err).map(i => ({ plate: i.plate, farmer: i.farmer, cane: i.cane, sample: i.sample, tops: i.tops, leaves: i.leaves, soil: i.soil, pct: i.pct, day, time: i.time || TR.nowHM() }));
    $('btnImport').disabled = true;
    try { await save(list, 'pMsg'); $('pText').value = ''; drawPrev(); $('lDay').value = day; await load(); }
    catch (e) { if (e.code === 'AUTH') return showLogin(); setMsg('pMsg', esc(e.message), 'bad'); $('btnImport').disabled = false; }
  };
  // ---------- ตั้งค่า (admin) ----------
  function tRow(t) { return '<div class="trow"><input class="tn" value="' + esc(t.name) + '" placeholder="ชนิดอ้อย"><input class="tm" inputmode="decimal" value="' + (t.max == null ? '' : t.max) + '" placeholder="ห้ามเกิน %"><button class="btn sm" type="button" data-x>ลบ</button></div>'; }
  function bindX() { $('tRows').querySelectorAll('[data-x]').forEach(b => b.onclick = () => b.parentNode.remove()); }
  function drawCfg() { $('tRows').innerHTML = S.cfg.types.map(tRow).join(''); bindX(); $('aOn').checked = !!S.cfg.on; $('aMail').value = (S.cfg.emails || []).join(', '); $('aNote').value = S.cfg.note || ''; }
  $('tAdd').onclick = () => { $('tRows').insertAdjacentHTML('beforeend', tRow({ name: '', max: null })); bindX(); };
  $('cfgSave').onclick = async () => {
    const types = [].map.call($('tRows').querySelectorAll('.trow'), r => ({ name: r.querySelector('.tn').value, max: r.querySelector('.tm').value }));
    try { const r = await API.call('trashSaveCfg', { types, on: $('aOn').checked, emails: $('aMail').value, note: $('aNote').value }); S.cfg = Object.assign(S.cfg, r.cfg); $('cfgMsg').textContent = 'บันทึกแล้ว'; drawTypes(); drawCfg(); drawRecs(); preview(); }
    catch (e) { $('cfgMsg').textContent = e.message; }
  };
  TR.themeUi($('themeBtn'), $('themePop'));
  if (!API.session()) showLogin(); else enter();
})();
