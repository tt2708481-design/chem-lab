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
    try { await load(); } catch (e) { if (e.code === 'AUTH') return showLogin(); setMsg('fMsg', esc(e.message), 'bad'); }
  }
  $('btnLogin').onclick = async () => {
    $('loginErr').textContent = '';
    try { const r = await API.call('login', { username: $('user').value.trim(), password: $('pass').value }); API.setSession({ token: r.token, user: r.user }); $('pass').value = ''; enter(); }
    catch (e) { $('loginErr').textContent = e.message; }
  };
  $('pass').addEventListener('keydown', e => { if (e.key === 'Enter') $('btnLogin').click(); });
  $('btnOut').onclick = () => { API.clear(); showLogin(); };

  async function load() {
    const r = await API.call('getTrash', { day: $('lDay').value || todayStr() });
    S.cfg = r.cfg; S.recs = r.records; $('dCane').value = r.cane == null ? '' : r.cane; $('dCaneMsg').textContent = '';
    if (API.session().user.role === 'admin') { try { S.cfg = (await API.call('trashGetCfg')).cfg; } catch (e) {} }
    drawTypes(); drawRecs(); drawCfg(); preview();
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
    const f = form(); f.day = $('fDay').value; f.time = $('fTime').value; if (S.editId) f.id = S.editId;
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
  $('lDay').onchange = () => load().catch(e => setMsg('fMsg', esc(e.message), 'bad'));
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
  // ---------- วางตาราง ----------
  function setTab(one) { $('pOne').hidden = !one; $('pPaste').hidden = one; $('tabOne').classList.toggle('on', one); $('tabPaste').classList.toggle('on', !one); }
  $('tabOne').onclick = () => setTab(true); $('tabPaste').onclick = () => setTab(false);
  const HDR = [['time', /เวลา/], ['plate', /ทะเบียน|plate/i], ['farmer', /กลุ่มตัด|ชาวไร่|ชื่อ/], ['cane', /ชนิด/], ['pct', /%|เปอร์เซ็นต์/], ['sum', /^รวม|รวม$/], ['tops', /ยอด/], ['leaves', /กาบ|ใบ/], ['soil', /ราก|แขนง|ดิน|ทราย/], ['sample', /ตัวอย่าง|น้ำหนักอ้อย|น้ำหนักรวม/]];
  const isNum = v => /^-?\d+(\.\d+)?$/.test(String(v).replace(/,/g, '').trim());
  function parsePaste(text) {
    const rows = text.split(/\r?\n/).map(l => l.split('\t').map(c => c.trim())).filter(r => r.some(Boolean));
    if (!rows.length) return { items: [], note: '' };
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
    $('pPrev').innerHTML = items.length ? (note ? '<p class="hint">' + esc(note) + '</p>' : '') + '<div style="overflow:auto;max-height:260px"><table class="prev"><tr><th>ทะเบียน</th><th>ชนิด</th><th>ตัวอย่าง</th><th>ยอด</th><th>กาบใบ</th><th>ดิน</th><th>%</th><th></th></tr>' +
      items.map(i => { const c = calc(i, maxOf(i.cane)); return '<tr class="' + (i.err || c.over ? 'bad' : '') + '"><td>' + esc(i.plate) + '</td><td>' + esc(i.cane) + '</td><td>' + fmt(i.sample) + '</td><td>' + fmt(i.tops) + '</td><td>' + fmt(i.leaves) + '</td><td>' + fmt(i.soil) + '</td><td>' + fmt(c.pct, 2) + '</td><td>' + esc(i.err || (c.over ? '⚠ เกินเกณฑ์' : '✓')) + '</td></tr>'; }).join('') + '</table></div>' : '<p class="hint">ยังไม่มีข้อมูล</p>';
    $('btnImport').disabled = !ok.length; $('btnImport').textContent = ok.length ? 'นำเข้า ' + ok.length + ' คัน' + (items.length > ok.length ? ' (ข้ามแถวที่ผิด ' + (items.length - ok.length) + ')' : '') : 'นำเข้า';
  }
  $('pText').addEventListener('input', drawPrev);
  $('btnImport').onclick = async () => {
    const day = $('pDay').value, list = S.parsed.filter(i => !i.err).map(i => ({ plate: i.plate, farmer: i.farmer, cane: i.cane, sample: i.sample, tops: i.tops, leaves: i.leaves, soil: i.soil, day, time: i.time || TR.nowHM() }));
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
