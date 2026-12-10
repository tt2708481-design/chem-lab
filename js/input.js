// หน้ากรอกผลวิเคราะห์: ล็อกอิน → เลือกหมวด/ค้นหา/เลือกผลวิเคราะห์ (+ เลือกหม้อ) → กรอก/วางจาก Excel → บันทึกร่าง / เผยแพร่
(function () {
  'use strict';
  if (typeof BO === 'undefined') {      // วางไฟล์ไม่ครบชุด: ต้องใช้ api.js เวอร์ชันใหม่คู่กัน
    window.ChemInput = { enter() { const v = document.getElementById('vInput'); if (v) v.insertAdjacentHTML('afterbegin', '<div style="padding:14px 18px;margin:12px;background:#b91c1c;color:#fff;border-radius:10px;font-weight:600;white-space:pre-line">ไฟล์ js/api.js ยังเป็นเวอร์ชันเก่า\nกรุณาวางทับ js/api.js (พร้อม input.js) แล้วกด Ctrl+F5</div>'); } };
    return;
  }
  BO.init();

  // สไตล์เฉพาะหน้านี้ฝังไว้ในไฟล์นี้ (สีมาจากตัวแปรธีมขาว/ดำใน api.js: --ink = สีหลัก, --on-ink = สีตัวอักษรบนสีหลัก)
  const INPUT_CSS = `
.inp main.work > .col.card:first-child { align-content: start; }
@media (min-width: 1000px) { .inp main.work > .col.card:first-child { position: sticky; top: 14px; } .inp main.work { grid-template-columns: 390px minmax(0, 1fr); } }

/* ตัวเลือกผลวิเคราะห์ */
.picker { display: grid; gap: 10px; }
.pk-h { display: flex; justify-content: space-between; align-items: baseline; font-family: 'Prompt', 'Sarabun', sans-serif; font-weight: 600; }
.pk-cats { display: flex; flex-wrap: wrap; gap: 6px; }
.cchip { display: inline-flex; align-items: center; gap: 6px; padding: 4px 12px; border-radius: 999px; border: 1px solid var(--line2); background: var(--surf); color: var(--text); cursor: pointer; font-size: .85rem; transition: all .15s; }
.cchip i { font-style: normal; font-size: .72rem; color: var(--muted); }
.cchip:hover { border-color: var(--ink); }
.cchip.on { background: var(--ink); border-color: var(--ink); color: var(--on-ink); }
.cchip.on i { color: inherit; opacity: .7; }
.pk-s { display: flex; align-items: center; gap: 8px; padding: 0 12px; border: 1px solid var(--line2); border-radius: 10px; background: var(--surf); color: var(--muted); }
.pk-s:focus-within { border-color: var(--ink); box-shadow: 0 0 0 3px rgba(var(--acc-rgb), .12); }
.pk-s input { flex: 1; min-width: 0; border: 0; background: transparent; padding: 10px 0; outline: none; color: var(--text); }
.pk-list { display: grid; gap: 6px; max-height: 330px; overflow: auto; padding: 2px 4px 2px 0; }
@keyframes pkIn { from { opacity: 0; transform: translateY(12px) scale(.97); } to { opacity: 1; transform: none; } }
.pk-list.anim .pk-i { animation: pkIn .4s cubic-bezier(.2, .8, .2, 1) both; animation-delay: calc(var(--i, 0) * 40ms); }
.pk-g { margin-top: 6px; font-size: .75rem; letter-spacing: .08em; font-weight: 600; color: var(--muted); }
.pk-g:first-child { margin-top: 0; }
.pk-i { display: flex; align-items: center; gap: 10px; width: 100%; text-align: left; padding: 9px 10px; border: 1px solid var(--line); border-radius: 12px; background: var(--surf); color: var(--text); cursor: pointer; transition: border-color .15s, background .15s; }
.pk-i:hover { border-color: var(--ink); }
.pk-i.on { border-color: var(--ink); background: rgba(var(--acc-rgb), .07); box-shadow: inset 3px 0 0 var(--ink); }
.pk-ic { width: 36px; height: 36px; flex: none; display: grid; place-items: center; border-radius: 10px; color: var(--text); border: 1px solid var(--line2); background: var(--surf2); }
.pk-t { display: grid; min-width: 0; flex: 1; line-height: 1.3; }
.pk-t b { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pk-t small { color: var(--muted); font-size: .78rem; }
.pk-dot { width: 9px; height: 9px; flex: none; border-radius: 50%; background: var(--line2); }
.pk-dot.on { background: var(--ok); }
.pk-u { display: grid; gap: 8px; padding-top: 10px; border-top: 1px dashed var(--line2); }
.pk-u .lbl { color: var(--muted); font-size: .85rem; }
.upills { display: flex; flex-wrap: wrap; gap: 6px; }
.upill { display: inline-flex; align-items: center; gap: 6px; padding: 6px 14px; border-radius: 999px; border: 1px solid var(--line2); background: var(--surf); color: var(--text); cursor: pointer; transition: all .15s; }
.upill:hover { border-color: var(--ink); }
.upill.on { background: var(--ink); border-color: var(--ink); color: var(--on-ink); font-weight: 600; }
.upill i { width: 7px; height: 7px; border-radius: 50%; background: var(--ok); }
.inp textarea#paste { min-height: 110px; }

/* หัวตารางด้านขวา: ชื่อ + สถานะ + ความคืบหน้า */
.ihead { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px 20px; }
.ihead h2 { margin: 0; font-family: 'Prompt', 'Sarabun', sans-serif; font-weight: 600; font-size: clamp(1.15rem, 2.2vw, 1.5rem); line-height: 1.25; }
.ihead .sub { color: var(--muted); font-size: .85rem; }
.iprog { display: grid; gap: 4px; min-width: 210px; }
.iprog .tx { display: flex; justify-content: space-between; color: var(--muted); font-size: .82rem; font-variant-numeric: tabular-nums; }
.ibar { height: 8px; border-radius: 99px; background: var(--surf2); border: 1px solid var(--line); overflow: hidden; }
.ibar i { display: block; height: 100%; width: 0; background: var(--ink); transition: width .25s ease; }

/* วันที่/เวลาของผลวิเคราะห์ */
.asbar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; padding: 10px 12px; border: 1px solid var(--line2); border-radius: 12px; background: var(--surf2); }
.asbar .lbl { display: inline-flex; align-items: center; gap: 8px; font-weight: 600; }
.asbar input[type=date], .asbar input[type=time] { width: auto; padding: 6px 10px; }
.asbar.auto input { border-color: color-mix(in srgb, var(--ok) 55%, var(--line2)); }
.asbar .btn { padding: 6px 14px; }
.asbar .note { font-size: .82rem; color: var(--muted); }
.asbar input[type=date], .asbar input[type=time], .asbar select { width: auto; padding: 6px 10px; background: var(--surf); color: var(--text); border: 1px solid var(--line2); border-radius: 8px; }
[data-theme="dark"] .asbar input { color-scheme: dark; }
.asbar.past { border-color: var(--warn); }
.asbar.past .note { color: var(--warn); font-weight: 600; }
.inp table.pv th.rn, .inp table.pv td.rn { width: 1%; min-width: 36px; padding: 0 8px; text-align: center; color: var(--muted); font-size: .8rem; user-select: none; }
table.pv td.rn::before { content: attr(data-n); }
table.pv th.rn + th, table.pv td.rn + td, table.pv td.rn + td input.cell { text-align: left; }
.tcell { display: flex; align-items: center; }
.tcell input.cell { min-width: 64px; }
.tnow { flex: none; display: grid; place-items: center; width: 28px; height: 28px; margin-right: 3px; padding: 0; border: 1px solid var(--line2); border-radius: 8px; background: var(--surf); color: var(--muted); cursor: pointer; }
.tnow:hover { color: var(--text); border-color: var(--ink); }
.tnow svg { width: 15px; height: 15px; }
.asbar.auto .note { color: var(--ok); }

/* ตารางกรอก */
table.pv input.cell { background: transparent; color: var(--text); }
table.pv input.cell::placeholder { color: var(--faint); opacity: .85; text-align: right; }
table.pv tbody tr:nth-child(even) { background: rgba(var(--acc-rgb), .035); }
table.pv tr.done td:first-child { box-shadow: inset 3px 0 0 var(--ink); }
table.pv td:first-child input.cell[readonly] { font-weight: 600; color: var(--text); }
table.pv input.cell:focus { background: rgba(var(--acc-rgb), .09); outline: 2px solid var(--ink); outline-offset: -2px; }
table.pv th { background: var(--surf2); color: var(--muted); }
table.pv tr.summary td { background: var(--surf2); border-top: 2px solid var(--ink); }
table.pv tr.summary input.cell { color: var(--text); font-weight: 700; }
.inp .slotbar { border-color: var(--line2); }

/* แถบปุ่ม: ติดขอบล่างจอ ไม่ต้องเลื่อนหาปุ่มเมื่อตารางยาว */
.inp .actions { position: sticky; bottom: 0; z-index: 5; padding: 12px 0 6px; background: linear-gradient(to top, var(--surf) 72%, transparent); }
.inp .actions .btn { padding: 10px 22px; font-weight: 600; }
.inp .actions .btn:not(.go):not(.primary) { font-weight: 500; }
`;
  if (!document.getElementById('inputStyle')) { const st = document.createElement('style'); st.id = 'inputStyle'; st.textContent = INPUT_CSS; document.head.appendChild(st); }

  // ไอคอนเพิ่มเติม (Lucide, ISC License)
  Object.assign(ICONS, {
    "calendar": "<path d=\"M8 2v4\" /> <path d=\"M16 2v4\" /> <rect width=\"18\" height=\"18\" x=\"3\" y=\"4\" rx=\"2\" /> <path d=\"M3 10h18\" />",
    "save": "<path d=\"M15.2 3a2 2 0 0 1 1.4.6l3.8 3.8a2 2 0 0 1 .6 1.4V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z\" /> <path d=\"M17 21v-7a1 1 0 0 0-1-1H8a1 1 0 0 0-1 1v7\" /> <path d=\"M7 3v4a1 1 0 0 0 1 1h7\" />",
    "send": "<path d=\"M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z\" /> <path d=\"m21.854 2.147-10.94 10.939\" />",
    "trash-2": "<path d=\"M3 6h18\" /> <path d=\"M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6\" /> <path d=\"M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2\" /> <line x1=\"10\" x2=\"10\" y1=\"11\" y2=\"17\" /> <line x1=\"14\" x2=\"14\" y1=\"11\" y2=\"17\" />"
  });

  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const S = { tpls: [], cats: [], cat: '', tpl: null, unit: null, rows: [], busy: false, dirty: false, q: '', pub: {}, info: {}, asAuto: true, filled: 0, err: 0, day: '', follow: true, active: null, rolling: false };
  const isNum = v => /^-?\d+(\.\d+)?$/.test(String(v).replace(/,/g, ''));
  const cols = () => S.tpl.config.columns, mk = () => S.tpl.config.emptyMarker || 'E', isIdx = () => S.tpl.config.rowStyle === 'number';
  const units = () => (S.tpl && S.tpl.config.units) || [];
  const catOf = t => (t.config && t.config.category) || '';
  // id ที่ใช้เก็บข้อมูล: แม่แบบปกติ = id, แม่แบบแยกหม้อ = id@รหัสหม้อ
  const eid = () => S.tpl.id + (units().length ? '@' + S.unit : '');
  const ttl = () => { const u = units().find(x => x.key === S.unit); return S.tpl.name + (u ? ' · ' + u.label : ''); };
  const msg = (t, ok) => { $('msg').textContent = t || ''; $('msg').className = t ? (ok ? 'ok' : 'err') : ''; };
  const cell = (r, c) => document.querySelector('.cell[data-r="' + r + '"][data-c="' + c + '"]');
  const pad = n => String(n).padStart(2, '0');
  const fmt = ms => { const d = new Date(ms), t = new Date(); return (d.toDateString() === t.toDateString() ? '' : pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + ' ') + pad(d.getHours()) + ':' + pad(d.getMinutes()); };
  const LAST_K = 'chem_in_last';
  const lastSel = () => { try { return JSON.parse(localStorage.getItem(LAST_K)) || {}; } catch (e) { return {}; } };
  const saveSel = () => { try { localStorage.setItem(LAST_K, JSON.stringify({ t: S.tpl && S.tpl.id, u: S.unit, c: S.cat })); } catch (e) { /* ไม่เป็นไร */ } };

  // ค่าตั้งต้นของคอลัมน์ (def): เติมให้ทุกแถวอัตโนมัติ แถวที่มีแต่ค่าตั้งต้น/ว่าง/E ถือว่ายังไม่ได้กรอก (ส่งเป็น E และไม่นับในค่าเฉลี่ย)
  const defOf = ci => { const c = cols()[ci]; return c && c.def != null && c.def !== '' ? String(c.def) : ''; };
  const isT = ci => isTimeCol(cols()[ci]);
  const rowFilled = r => r.some((v, ci) => ci > 0 && !isT(ci) && v !== '' && v.toUpperCase() !== mk() && v !== defOf(ci));
  const blankRow = i => cols().map((c, ci) => (isTimeCol(c) ? (S.tpl.config.times || [])[i] || '' : ci === 0 ? (isIdx() ? String(i + 1) : String((S.tpl.config.rowNames || [])[i] || '')) : defOf(ci)));
  const blank = n => Array.from({ length: n }, (_, i) => blankRow(i));
  const hasData = () => S.rows.some(rowFilled);
  const guard = async () => !S.dirty || BO.confirm('มีข้อมูลที่ยังไม่ได้บันทึกหรือเผยแพร่\nต้องการทิ้งการแก้ไขนี้และเปลี่ยนรายการหรือไม่?', { title: 'มีการแก้ไขที่ยังไม่ได้บันทึก', ok: 'ทิ้งและเปลี่ยน', danger: true });

  // ---------- สร้างส่วนหน้าจอเพิ่ม (แทรกด้วย JS ไม่ต้องแก้ HTML) ----------
  $('confirmDlg').classList.add('bo');
  BO.mountTheme($('loginView'), 'float');
  BO.mountTheme(document.querySelector('.inp .who'), 'start');
  const oldLabel = $('tplSel').parentNode; oldLabel.hidden = true;     // ซ่อน dropdown เดิม ใช้ตัวเลือกใหม่แทน
  oldLabel.insertAdjacentHTML('afterend',
    '<div class="picker" id="picker"><div class="pk-h"><span>เลือกผลวิเคราะห์</span><span class="meta" id="pkCount"></span></div>' +
    '<div class="pk-cats" id="pkCats" hidden></div>' +
    '<label class="pk-s">' + icon('search') + '<input id="pkQ" type="search" placeholder="พิมพ์ค้นหาผลวิเคราะห์…" autocomplete="off"></label>' +
    '<div class="pk-list" id="pkList"></div><div class="pk-u" id="pkUnits" hidden></div></div>');
  $('summary').insertAdjacentHTML('beforebegin',
    '<div class="ihead"><div><h2 id="inTitle">กรุณาเลือกผลวิเคราะห์</h2><div class="sub" id="inSub"></div></div>' +
    '<div class="iprog"><div class="tx"><span>ความคืบหน้า</span><span id="inProg">0/0 แถว</span></div><div class="ibar"><i id="inBar"></i></div></div></div>');
  $('btnDraft').insertAdjacentHTML('afterbegin', icon('save'));
  $('btnPublish').insertAdjacentHTML('afterbegin', icon('send'));
  $('btnClear').insertAdjacentHTML('afterbegin', icon('trash-2'));
  $('slotBar').insertAdjacentHTML('beforebegin',
    '<div class="asbar auto" id="asBar"><span class="lbl">' + icon('calendar') + 'วันที่/เวลาของผลวิเคราะห์</span>' +
    '<input type="date" id="asDate" title="เลือกวันที่เพื่อดูหรือกรอกข้อมูลของวันนั้น"><input type="time" id="asTime">' +
    '<button class="btn" id="asNow" type="button">' + icon('clock') + 'ใช้เวลาปัจจุบัน</button><select id="asDays" title="วันที่มีข้อมูลบันทึกไว้" hidden></select><span class="note" id="asNote"></span></div>');

  // ---------- วันที่/เวลาของผลวิเคราะห์ + ข้อมูลรายวัน ----------
  // วันที่ = วันของข้อมูลที่กำลังกรอก (เปลี่ยนวัน = โหลดข้อมูลของวันนั้น) | เวลา: อัตโนมัติ จนกว่าจะแก้เอง
  const nowParts = () => { const d = new Date(); return { date: d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()), time: pad(d.getHours()) + ':' + pad(d.getMinutes()) }; };
  const today = () => nowParts().date;
  const isPast = () => S.day !== today();
  const fmtDay = s => new Date(s + 'T00:00').toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' });
  const asOfVal = () => { const n = nowParts(); return S.day + 'T' + (S.asAuto && !isPast() ? n.time : $('asTime').value || (isPast() ? '23:59' : n.time)); };
  const fmtAs = s => { const d = new Date(s); return isNaN(d) ? String(s) : d.toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' }) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); };
  function paintAs() {
    $('asDate').value = S.day; $('asDate').max = today();
    if (S.asAuto && !isPast()) $('asTime').value = nowParts().time;
    $('asNote').textContent = isPast() ? 'ข้อมูลย้อนหลัง: เผยแพร่แล้วเก็บเข้าวันนั้น ไม่ขึ้นจอวันนี้' : S.asAuto ? 'วันนี้ · เวลาอัตโนมัติตอนกดบันทึก/เผยแพร่' : 'วันนี้ · กำหนดเวลาเอง';
    $('asBar').classList.toggle('auto', S.asAuto && !isPast());
    $('asBar').classList.toggle('past', isPast());
  }
  async function goDay(day) {
    if (!S.tpl || !day || day === S.day) return paintAs();
    if (day > today()) { paintAs(); return msg('เลือกวันในอนาคตไม่ได้', false); }
    if (!(await guard())) return paintAs();
    S.day = day; return load();
  }
  $('asDate').addEventListener('change', e => goDay(e.target.value));
  $('asDays').addEventListener('change', e => goDay(e.target.value));
  $('asTime').addEventListener('input', () => { S.asAuto = false; S.dirty = true; paintAs(); });

  // ลงเวลาปัจจุบันในช่องเวลาของตาราง
  function putTime(r, c) {
    const v = nowParts().time, el = cell(r, c);
    S.rows[r][c] = v; if (el) el.value = v;
    S.dirty = true; check();
    msg('ลงเวลา ' + v + ' ในแถว ' + (r + 1) + ' ช่อง "' + colTitle(cols()[c]) + '" แล้ว', true);
  }
  function stampTime() {
    if (!S.tpl) return;
    const tc = cols().map((_, ci) => ci).filter(isT);
    if (!tc.length) return msg('ตั้งเวลาของผลวิเคราะห์เป็นเวลาปัจจุบันแล้ว', true);
    let r, c;
    if (S.active && S.rows[S.active.r]) {          // แถวที่คลิกล่าสุด: ใช้ช่องเวลาที่อยู่ใกล้ช่องนั้นทางซ้าย
      r = S.active.r; c = tc.filter(x => x <= S.active.c).pop(); if (c === undefined) c = tc[0];
    } else {                                       // ยังไม่ได้คลิกแถว: แถวที่กรอกผลแล้วแต่ยังไม่มีเวลา → แถวว่างแรก
      c = tc[0];
      r = S.rows.findIndex(x => rowFilled(x) && !x[c]);
      if (r < 0) r = S.rows.findIndex(x => !rowFilled(x) && !x[c]);
      if (r < 0) return msg('ช่องเวลามีค่าครบทุกแถวแล้ว คลิกแถวที่ต้องการก่อน แล้วกดอีกครั้ง', false);
    }
    putTime(r, c);
  }
  $('asNow').onclick = async () => {
    if (!S.tpl) return;
    if (isPast()) return goDay(today());
    S.asAuto = true; paintAs(); stampTime();
  };

  async function loadDays() {
    const key = eid();
    try {
      const r = await API.call('getDays', { templateId: key });
      if (!S.tpl || eid() !== key) return;
      const list = r.days.slice(); if (!list.some(d => d.date === today())) list.unshift({ date: today() });
      $('asDays').innerHTML = list.map(d => '<option value="' + d.date + '"' + (d.date === S.day ? ' selected' : '') + '>' + esc(fmtDay(d.date)) + (d.date === today() ? ' (วันนี้)' : d.published ? ' · เผยแพร่แล้ว' : d.draft ? ' · ร่าง' : '') + '</option>').join('');
      $('asDays').hidden = false;
    } catch (e) { $('asDays').hidden = true; }
  }

  // สำรองในเครื่อง: ใช้เฉพาะกรณีขึ้นวันใหม่แล้วบันทึกร่างของวันเก่าไม่สำเร็จ (เช่น เน็ตหลุด/หมดเวลาล็อกอิน)
  const BK = 'chem_in_backup';
  const backups = () => { try { return JSON.parse(localStorage.getItem(BK)) || {}; } catch (e) { return {}; } };
  const setBackup = (k, v) => { try { const b = backups(); if (v) b[k] = v; else delete b[k]; localStorage.setItem(BK, JSON.stringify(b)); return true; } catch (e) { return false; } };

  // หลังเที่ยงคืน: เก็บค่าที่ยังไม่ได้บันทึกเป็นร่างของวันเก่า แล้วเริ่มตารางว่างของวันใหม่
  async function rollover() {
    if (S.rolling || S.busy || !S.tpl || !S.follow || !isPast() || $('appView').classList.contains('hidden')) return;
    S.rolling = true;
    const old = S.day, key = eid();
    document.querySelectorAll('dialog[open]').forEach(d => d.close());
    let note = 'ขึ้นวันใหม่แล้ว เริ่มตารางใหม่ · ข้อมูลวันที่ ' + fmtDay(old) + ' เลือกดูได้จากช่องวันที่';
    if (S.dirty) {
      const tbl = build();
      try { await API.call('saveDraft', { templateId: key, table: tbl }); note = 'ขึ้นวันใหม่แล้ว ค่าที่ยังไม่ได้เผยแพร่ถูกบันทึกเป็นร่างของวันที่ ' + fmtDay(old); }
      catch (e) {
        if (!setBackup(key + '|' + old, tbl)) { S.follow = false; S.rolling = false; paintAs(); return msg('ขึ้นวันใหม่แล้ว แต่บันทึกร่างของวันเก่าไม่สำเร็จ: ' + e.message + ' (ค่ายังอยู่บนจอ)', false); }
        note = 'ขึ้นวันใหม่แล้ว บันทึกร่างไม่สำเร็จ (' + e.message + ') ค่าของวันที่ ' + fmtDay(old) + ' สำรองไว้ในเครื่องนี้ เลือกวันนั้นเพื่อเรียกคืน';
      }
    }
    S.day = today(); S.dirty = false; $('paste').value = '';
    await load(); msg(note, true); S.rolling = false;
  }
  setInterval(() => { if (!S.tpl) return; if (S.follow && isPast()) rollover(); else if (S.asAuto && !isPast()) paintAs(); }, 5000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) rollover(); });
  S.day = today(); paintAs();

  // ---------- ตัวเลือกผลวิเคราะห์ / หมวด / หม้อ ----------
  function lastPub(t) {
    const us = (t.config && t.config.units) || [], ids = us.length ? us.map(u => t.id + '@' + u.key) : [t.id];
    const ts = ids.map(id => (S.pub[id] ? +new Date(S.pub[id]) : 0)).filter(Boolean);
    return ts.length ? Math.max.apply(null, ts) : 0;
  }
  function itemHtml(t, i) {
    const us = t.config.units || [], at = lastPub(t), n = Math.max(0, (t.config.columns || []).length - 1);
    return '<button type="button" class="pk-i' + (S.tpl && S.tpl.id === t.id ? ' on' : '') + '" data-id="' + esc(t.id) + '" style="--i:' + (i || 0) + '"><span class="pk-ic">' + icon('flask-conical') + '</span>' +
      '<span class="pk-t"><b>' + esc(t.name) + '</b><small>' + n + ' คอลัมน์ · ' + (t.config.rowCount || 24) + ' แถว' + (us.length ? ' · ' + us.length + ' ' + esc(t.config.unitLabel || 'หม้อ') : '') +
      ' · ' + (at ? 'เผยแพร่ ' + fmt(at) : 'ยังไม่เผยแพร่') + '</small></span><span class="pk-dot' + (at ? ' on' : '') + '"></span></button>';
  }
  function renderPicker() {
    const q = S.q.trim().toLowerCase();
    // ชิปหมวด: แสดงเมื่อมีหมวดที่ผู้ใช้เข้าถึงได้
    const counts = {}; S.tpls.forEach(t => { const k = catOf(t); counts[k] = (counts[k] || 0) + 1; });
    const cats = S.cats.filter(c => counts[c.id]);
    if (S.cat && S.cat !== '__none' && !cats.some(c => c.id === S.cat)) S.cat = '';
    const chip = (v, l, n) => '<button type="button" class="cchip' + (S.cat === v ? ' on' : '') + '" data-c="' + esc(v) + '">' + esc(l) + ' <i>' + n + '</i></button>';
    $('pkCats').hidden = !cats.length;
    $('pkCats').innerHTML = cats.length ? chip('', 'ทั้งหมด', S.tpls.length) + cats.map(c => chip(c.id, c.name, counts[c.id])).join('') + (counts[''] ? chip('__none', 'ไม่มีหมวด', counts['']) : '') : '';
    let list = S.tpls.filter(t => !q || (t.name + ' ' + t.id).toLowerCase().indexOf(q) >= 0);
    if (S.cat === '__none') list = list.filter(t => !catOf(t)); else if (S.cat) list = list.filter(t => catOf(t) === S.cat);
    $('pkCount').textContent = list.length === S.tpls.length ? S.tpls.length + ' รายการ' : list.length + ' / ' + S.tpls.length + ' รายการ';
    let html, k = 0;
    const ih = t => itemHtml(t, k++);
    if (!list.length) html = '<div class="hint">ไม่พบผลวิเคราะห์ที่ตรงกับคำค้น</div>';
    else if (!S.cat && cats.length) {            // มุมมองทั้งหมด: จัดกลุ่มตามหมวด
      html = cats.map(c => ({ c, l: list.filter(t => catOf(t) === c.id) })).filter(x => x.l.length).map(x => '<div class="pk-g">' + esc(x.c.name) + '</div>' + x.l.map(ih).join('')).join('');
      const none = list.filter(t => !catOf(t)); if (none.length) html += '<div class="pk-g">ไม่มีหมวด</div>' + none.map(ih).join('');
    } else html = list.map(ih).join('');
    $('pkList').innerHTML = html;
    const us = units();
    $('pkUnits').hidden = !us.length;
    if (us.length) {
      $('pkUnits').innerHTML = '<div class="lbl">เลือก' + esc(S.tpl.config.unitLabel || 'หม้อ') + '</div><div class="upills">' +
        us.map(u => '<button type="button" class="upill' + (u.key === S.unit ? ' on' : '') + '" data-u="' + esc(u.key) + '">' + esc(u.label) + (S.pub[S.tpl.id + '@' + u.key] ? '<i title="เคยเผยแพร่แล้ว"></i>' : '') + '</button>').join('') + '</div>';
    }
  }
  function setupUnits(pref) { const us = units(); S.unit = us.length ? (us.some(u => u.key === pref) ? pref : us[0].key) : null; }
  function pick(id, uKey) { S.tpl = S.tpls.find(t => t.id === id); S.day = today(); setupUnits(uKey); saveSel(); renderPicker(); return load(); }
  $('pkQ').addEventListener('input', e => { S.q = e.target.value; renderPicker(); });
  $('pkQ').addEventListener('keydown', e => { if (e.key !== 'Enter') return; e.preventDefault(); const b = $('pkList').querySelector('.pk-i'); if (b) b.click(); });
  $('pkCats').addEventListener('click', e => {
    const b = e.target.closest('.cchip'); if (!b) return;
    S.cat = b.dataset.c; saveSel();
    $('pkList').classList.add('anim'); renderPicker();                      // สลับหมวด: รายการเด้งขึ้นมาทีละใบ
    setTimeout(() => $('pkList').classList.remove('anim'), 900);
  });
  $('pkList').addEventListener('click', async e => {
    const b = e.target.closest('.pk-i'); if (!b || (S.tpl && b.dataset.id === S.tpl.id)) return;
    if (await guard()) pick(b.dataset.id);
  });
  $('pkUnits').addEventListener('click', async e => {
    const b = e.target.closest('.upill'); if (!b || b.dataset.u === S.unit) return;
    if (!(await guard())) return;
    S.unit = b.dataset.u; saveSel(); renderPicker(); load();
  });

  // ---------- ตารางกรอก ----------
  function avgs() {
    const fr = S.rows.filter(rowFilled);            // เฉลี่ยเฉพาะแถวที่กรอกจริง (ไม่นับแถวที่มีแต่ค่าตั้งต้น)
    return cols().map((c, ci) => {
      if (ci === 0) return (S.tpl.config.summaryLabels || ['เฉลี่ย'])[0];
      if (c.avg === false || isTimeCol(c)) return '';
      const v = fr.map(r => r[ci]).filter(isNum);
      if (!v.length) return mk();
      const d = c.dec != null ? c.dec : Math.max.apply(null, v.map(x => (x.split('.')[1] || '').length));
      return (v.reduce((a, x) => a + parseFloat(x.replace(/,/g, '')), 0) / v.length).toFixed(d);
    });
  }
  // เลขลำดับแถว: ไว้อ่านเท่านั้น ไม่ใช่ช่องกรอก ไม่ถูกบันทึก (ตารางที่มี NO./ลำดับ อยู่แล้วไม่เพิ่มซ้ำ)
  const hasRn = () => !isIdx() && !/^\s*(no\.?|ลำดับ)/i.test((cols()[0] || {}).label || '');
  // ถ้า Copy มาติดคอลัมน์ลำดับ (เลข 1,2,3… ต่อกัน หรือช่องว่าง) ที่เกินจากตาราง ให้ตัดทิ้ง
  const dropSeq = g => (g.length && g.every(l => l.length === cols().length + 1) && (g.every(l => l[0] === '') || g.every((l, i) => /^\d+$/.test(l[0]) && +l[0] === +g[0][0] + i)) ? g.map(l => l.slice(1)) : g);
  function render() {
    // ช่องที่ยังว่างแสดงตัว E จาง ๆ (placeholder) และจะถูกส่งเป็น E ตอนบันทึก/เผยแพร่
    $('pv').innerHTML = theadHtml(cols(), { lead: hasRn() ? '<th class="rn" title="ลำดับ">#</th>' : '' }) + '<tbody>' +
      S.rows.map((r, ri) => '<tr>' + (hasRn() ? '<td class="rn" data-n="' + (ri + 1) + '"></td>' : '') + r.map((v, ci) => {
        const t = isT(ci), inp = '<input class="cell" data-r="' + ri + '" data-c="' + ci + '" value="' + esc(v) + '"' + (t ? ' placeholder="--:--" inputmode="numeric"' : ci > 0 ? ' placeholder="' + esc(mk()) + '"' : '') +
          (ci === 0 && isIdx() && !t ? ' readonly' : '') + ' autocomplete="off">';
        return '<td>' + (t ? '<div class="tcell">' + inp + '<button type="button" class="tnow" tabindex="-1" data-tr="' + ri + '" data-tc="' + ci + '" title="ใส่เวลาปัจจุบัน">' + icon('clock') + '</button></div>' : inp) + '</td>';
      }).join('') + '</tr>').join('') +
      '</tbody>' + (S.tpl.config.noSummary ? '' : '<tfoot><tr class="summary">' + (hasRn() ? '<td class="rn"></td>' : '') + avgs().map(v => '<td><input class="cell" readonly value="' + esc(v) + '"></td>').join('') + '</tr></tfoot>');
    check();
  }
  function check() {
    const w = []; let filled = 0, err = 0;
    const trs = $('pv').querySelectorAll('tbody tr');
    S.rows.forEach((r, ri) => {
      const rf = rowFilled(r);
      if (rf) filled++;
      if (trs[ri]) trs[ri].classList.toggle('done', rf);
      r.forEach((v, ci) => {
        const bad = ci > 0 && !isT(ci) && cols()[ci].avg !== false && v !== '' && v.toUpperCase() !== mk() && !isNum(v);
        if (bad) { err++; if (w.length < 5) w.push('แถว ' + (ri + 1) + ' ช่อง ' + colTitle(cols()[ci]) + ': "' + v + '" ไม่ใช่ตัวเลข'); }
        const el = cell(ri, ci); if (el) el.closest('td').className = bad ? 'k-error' : (v === '' && ci > 0 && !isT(ci) ? 'k-empty' : '');
      });
    });
    $('warns').innerHTML = w.map(t => '<li class="error">' + esc(t) + '</li>').join('');
    $('summary').textContent = 'กรอกแล้ว ' + filled + ' จาก ' + S.rows.length + ' แถว (ช่องที่เว้นว่างจะเป็น ' + mk() + ')' + (err ? ' · ค่าผิดรูปแบบ ' + err + ' ช่อง' : '');
    $('inProg').textContent = filled + '/' + S.rows.length + ' แถว';
    $('inBar').style.width = (S.rows.length ? Math.round(filled / S.rows.length * 100) : 0) + '%';
    S.filled = filled; S.err = err;
    $('btnDraft').disabled = !S.tpl; $('btnPublish').disabled = !S.tpl;   // เผยแพร่ได้เสมอ แม้ตารางว่าง (ช่องว่างส่งเป็น E)
  }
  function head() {
    if (!S.tpl) return;
    $('inTitle').textContent = ttl();
    const i = S.info || {}, bits = ['ข้อมูลวันที่ ' + fmtDay(S.day) + (isPast() ? ' (ย้อนหลัง)' : ' (วันนี้)')];
    if (i.asOf) bits.push('ผลวิเคราะห์ ณ ' + fmtAs(i.asOf));
    if (i.liveAt) bits.push('เผยแพร่ล่าสุด v' + i.ver + ' · ' + fmt(+new Date(i.liveAt)));
    if (i.draftAt) bits.push('ร่างบันทึกเมื่อ ' + fmt(+new Date(i.draftAt)));
    if (!i.liveAt) bits.push('ยังไม่ได้เผยแพร่');
    $('inSub').textContent = bits.join('   ·   ');
  }
  // แยกข้อความที่วางจาก Excel: ตัดเฉพาะบรรทัดว่างท้ายสุด เก็บแถวว่างกลางตารางไว้เพื่อให้ลำดับแถวตรงกับต้นฉบับ
  const parse = tx => {
    const lines = tx.replace(/\r/g, '').split('\n');
    while (lines.length && lines[lines.length - 1].trim() === '') lines.pop();
    return lines.map(l => l.split('\t').map(v => v.trim()));
  };
  function fill(g, r0, c0) {
    g.forEach((line, i) => line.forEach((v, j) => { const r = r0 + i, c = c0 + j; if (S.rows[r] && c < cols().length && !(c === 0 && isIdx())) S.rows[r][c] = isT(c) ? normTime(v) || (v.toUpperCase() === mk() ? '' : v) : v; }));
    S.dirty = true; render();
  }
  $('pv').addEventListener('input', e => {
    const t = e.target; if (!t.dataset.r) return;
    S.rows[+t.dataset.r][+t.dataset.c] = t.value.trim(); S.dirty = true;
    const a = avgs(); $('pv').querySelectorAll('tfoot input').forEach((el, i) => { el.value = a[i]; }); check();
  });
  $('pv').addEventListener('focusin', e => { if (e.target.dataset.r) S.active = { r: +e.target.dataset.r, c: +e.target.dataset.c }; });
  $('pv').addEventListener('click', e => { const b = e.target.closest('.tnow'); if (b) { S.active = { r: +b.dataset.tr, c: +b.dataset.tc }; putTime(S.active.r, S.active.c); } });
  $('pv').addEventListener('change', e => {   // จัดรูปแบบเวลา เช่น 930 → 09:30
    const t = e.target; if (!t.dataset.r || !isT(+t.dataset.c)) return;
    const v = normTime(t.value); if (v) { t.value = v; S.rows[+t.dataset.r][+t.dataset.c] = v; }
  });
  $('pv').addEventListener('keydown', e => {
    if (e.key !== 'Enter' || !e.target.dataset.r) return; e.preventDefault();
    let r = +e.target.dataset.r, c = +e.target.dataset.c;
    if ($('enterDir').value === 'down') r++; else c++;
    if (c >= cols().length) { c = isIdx() ? 1 : 0; r++; }
    const n = cell(r, c); if (n) { n.focus(); n.select(); }
  });
  // ตัดส่วนที่ไม่ใช่ข้อมูลออกจากที่ Copy มา: หัวตาราง/ชื่อเรื่องด้านบน (หลายชั้นก็ได้) และแถวสรุป (รวม/เฉลี่ย) ท้ายตาราง
  const SUMROW = /^(รวม|เฉลี่ย|ค่าเฉลี่ย|total|sum|avg|average)/i;
  const titles = () => cols().map(colTitle).join(' ').toLowerCase();
  const strip = (g, strict) => {
    g = g.slice(); const tt = titles();
    // strict (Copy มาวางที่ช่องใดช่องหนึ่ง): ตัดเฉพาะแถวหัวที่มีคำตรงกับชื่อคอลัมน์ เพื่อไม่ตัดข้อมูลที่เป็นข้อความล้วน เช่น ทะเบียนรถ
    const head = r => isHeader(r) && (!strict || r.some(v => v && tt.indexOf(v.toLowerCase()) >= 0));
    let k = 0; while (k < g.length && (head(g[k]) || (g[k].every(v => v === '') && g.slice(k).some(head)))) k++;
    g = g.slice(k);
    while (!S.tpl.config.noSummary && g.length > 1 && SUMROW.test(g[g.length - 1][0] || '') && !normTime(g[g.length - 1][0])) g.pop();
    return g;
  };
  $('pv').addEventListener('paste', e => {
    const t = e.target, tx = (e.clipboardData || window.clipboardData).getData('text');
    if (!t.dataset.r || !/[\t\n]/.test(tx.trim())) return;
    e.preventDefault(); const g = strip(parse(tx), true); fill(+t.dataset.c === 0 ? dropSeq(g) : g, +t.dataset.r, +t.dataset.c);
  });
  // แถวหัวตาราง = มีข้อความที่ไม่ใช่ตัวเลข/ตัว E และไม่มีตัวเลขในคอลัมน์ที่ 2 เป็นต้นไป (แถวว่างทั้งแถวไม่ถือเป็นหัวตาราง)
  const isHeader = r => !normTime(r[0]) && r.some(v => v !== '' && v.toUpperCase() !== mk() && !isNum(v)) && !r.some((v, j) => j > 0 && isNum(v));
  $('paste').addEventListener('input', () => {
    let g = parse($('paste').value); if (!g.length || !S.tpl) return;
    g = strip(g, false); if (!g.length) return;                                       // ข้ามหัวตาราง (หลายชั้นก็ได้) และแถวสรุปท้ายตาราง
    if (isIdx() && g[0] && g[0].length === cols().length) g = g.map(l => l.slice(1)); // ตัดคอลัมน์ NO. ที่วางมา
    else if (!isIdx()) g = dropSeq(g);
    fill(g, 0, isIdx() ? 1 : 0); msg('วางข้อมูล ' + g.length + ' แถว ตรวจสอบก่อนเผยแพร่', true);
  });
  $('btnClear').onclick = async () => {
    if (!S.tpl) return;
    if (hasData() && !(await BO.confirm('ล้างข้อมูลที่กรอกทั้งหมดในตารางนี้?', { title: 'ล้างข้อมูล', ok: 'ล้างข้อมูล', danger: true }))) return;
    S.rows = blank(S.tpl.config.rowCount || 24); S.active = null; $('paste').value = ''; S.dirty = true; msg(''); render();
  };

  // ---------- โหลด / บันทึก / เผยแพร่ (มี popup ทุกขั้น) ----------
  async function load() {
    const n = S.tpl.config.rowCount || 24, key = eid(), day = S.day;
    S.follow = !isPast(); S.active = null; $('asDays').hidden = true;
    S.rows = blank(n); S.dirty = false; S.info = {}; S.asAuto = !isPast(); $('asTime').value = isPast() ? '23:59' : ''; paintAs(); render(); head(); msg('');
    try {
      const r = await BO.run('กำลังโหลดข้อมูล…', () => API.call('getCurrent', { templateId: key, date: day }));
      if (!S.tpl || eid() !== key || S.day !== day) return;                       // ผู้ใช้เปลี่ยนรายการระหว่างรอ
      const useDraft = r.draft && (!r.live || r.draft.savedAt > r.live.publishedAt), src = useDraft ? r.draft.table : r.live && r.live.table;
      S.info = { ver: r.live && r.live.version, liveAt: r.live && r.live.publishedAt, draftAt: r.draft && r.draft.savedAt, asOf: r.live && r.live.table && r.live.table.asOf };
      // ร่างที่เคยกำหนดวันที่/เวลาเองไว้ ให้คืนค่านั้นกลับมา (ที่เหลือใช้เวลาปัจจุบันอัตโนมัติ)
      if (src && src.asOf && (isPast() || (useDraft && src.asAuto === false))) { S.asAuto = false; $('asTime').value = String(src.asOf).split('T')[1]; }
      paintAs();
      if (src) {
        const d = src.rows.filter(x => x.t === 'data');
        // จับคู่ด้วยรหัสคอลัมน์ (ข้อมูลวันเก่าอาจมาจากตารางก่อนแก้คอลัมน์)
        const at = cols().map((c, ci) => (src.columns ? src.columns.indexOf(c.key) : ci));
        S.rows = blank(Math.max(n, d.length)).map((b, i) => {
          if (!d[i]) return b;
          const row = at.map((j, ci) => (j < 0 || d[i].c[j] === undefined ? b[ci] : d[i].c[j] === mk() ? '' : String(d[i].c[j])));
          if (rowFilled(row)) return row;
          return b.map((v, ci) => (ci === 0 || isT(ci) ? row[ci] || v : v));   // แถวที่ยังไม่ได้กรอก: คืนค่าตั้งต้นของคอลัมน์ให้
        });
        render();
      }
      head();
      if (!r.day) return msg('Apps Script ยังเป็นเวอร์ชันเก่า ระบบรายวันยังไม่ทำงาน กรุณา Deploy Code.gs ใหม่ (New version)', false);
      msg(useDraft ? 'โหลดร่างที่บันทึกไว้แล้ว' : r.live ? 'โหลดค่าที่เผยแพร่ของวันนี้/วันที่เลือก แก้ไขแล้วเผยแพร่ใหม่ได้' : '', true);
      const bk = backups()[key + '|' + day];
      if (bk) {
        const at = cols().map(c => bk.columns.indexOf(c.key));
        S.rows = bk.rows.filter(x => x.t === 'data').map((x, i) => at.map((j, ci) => (j < 0 ? blankRow(i)[ci] : x.c[j] === mk() ? '' : x.c[j])));
        S.dirty = true; render(); msg('เรียกคืนค่าที่สำรองไว้ในเครื่อง กรุณากดบันทึกร่างหรือเผยแพร่', true);
      }
      loadDays();
    } catch (e) { msg(e.message, false); if (e.code === 'AUTH') showLogin(); }
  }
  // ส่งเข้า backend: แถวที่ยังไม่ได้กรอก (ว่าง/มีแต่ค่าตั้งต้น) ส่งเป็น E ทั้งแถว เพื่อไม่ให้จอนับเป็นรอบที่มีผล
  const build = () => ({
    columns: cols().map(c => c.key),
    rows: S.rows.map(r => { const f = rowFilled(r); return { t: 'data', c: r.map((v, i) => (i === 0 ? v : isT(i) ? v || mk() : (!f || v === '' || v.toUpperCase() === mk() ? mk() : v))) }; }).concat(S.tpl.config.noSummary ? [] : [{ t: 'summary', c: avgs() }]),
    asOf: asOfVal(), asAuto: S.asAuto
  });
  async function send(act) {
    if (S.busy) return;
    if (S.follow && isPast()) return rollover();
    S.busy = true;
    try {
      const tbl = build(), now = new Date().toISOString();
      const r = await BO.run(act === 'publish' ? 'กำลังเผยแพร่ผลวิเคราะห์…' : 'กำลังบันทึกร่าง…', () => API.call(act, { templateId: eid(), table: tbl }),
        x => (act === 'publish' ? (x.unchanged ? 'ข้อมูลเหมือนที่เผยแพร่ไว้แล้ว' : x.archived ? 'เก็บเข้าข้อมูลย้อนหลังแล้ว' : 'เผยแพร่แล้ว (เวอร์ชัน ' + x.version + ')') : 'บันทึกร่างแล้ว'));
      S.dirty = false; setBackup(eid() + '|' + S.day, null);
      if (act === 'publish') {
        if (!r.unchanged) { if (!r.archived) S.pub[eid()] = now; S.info.liveAt = now; S.info.ver = r.version; S.info.asOf = tbl.asOf; }
        msg(r.unchanged ? 'ข้อมูลเหมือนที่เผยแพร่ไว้แล้ว ไม่มีการเปลี่ยนแปลง' : r.archived ? 'บันทึกผลของวันที่ ' + fmtDay(r.day) + ' เข้าข้อมูลย้อนหลังแล้ว (จอวันนี้ไม่เปลี่ยน)' : 'เผยแพร่แล้ว (เวอร์ชัน ' + r.version + ') จอแสดงผลจะอัปเดตเอง' +
          (r.alerts ? ' · ⚠ พบค่าเกินเกณฑ์ ' + r.alerts + ' รายการ' + (r.mailSent ? ' ส่งอีเมลแจ้งเตือนแล้ว ' + r.mailSent + ' รายการ' : '') + (r.mailError ? ' (ส่งอีเมลไม่สำเร็จ: ' + r.mailError + ')' : '') : ''), !r.mailError);
      } else { S.info.draftAt = now; msg('บันทึกร่างแล้ว', true); }
      head(); renderPicker(); loadDays();
    } catch (e) { msg(e.message, false); if (e.code === 'AUTH') showLogin(); }
    S.busy = false;
  }
  $('btnDraft').onclick = () => send('saveDraft');
  $('btnPublish').onclick = () => {
    if (!S.tpl) return;
    const warn = [];
    if (!S.filled) warn.push('ตารางนี้ยังไม่มีผลวิเคราะห์ จะเผยแพร่เป็นช่องว่างทั้งหมด (' + mk() + ')');
    if (S.err) warn.push('มีค่าผิดรูปแบบ ' + S.err + ' ช่อง (ไม่ใช่ตัวเลข) จะถูกส่งตามที่พิมพ์');
    $('confirmText').innerHTML = 'เผยแพร่ "<b>' + esc(ttl()) + '</b>" ' + (isPast() ? 'เป็น<b>ข้อมูลย้อนหลัง</b> (ไม่ขึ้นจอวันนี้)' : 'ขึ้นจอแสดงผลทันที') + '<br>ผลวิเคราะห์ ณ <b>' + esc(fmtAs(asOfVal())) + '</b>' +
      (warn.length ? '<br><span style="color:var(--warn)">' + warn.map(esc).join('<br>') + '</span>' : '') + '<br>ต้องการดำเนินการต่อหรือไม่?';
    $('confirmDlg').showModal();
  };
  $('btnConfirm').onclick = () => { $('confirmDlg').close(); send('publish'); };
  $('btnCancel').onclick = () => $('confirmDlg').close();

  // ---------- เข้าสู่ระบบ ----------
  function showLogin() { $('loginView').hidden = false; $('appView').classList.add('hidden'); }
  async function enter() {
    if (!API.session()) return showLogin();
    try {
      const r = await BO.run('กำลังโหลดรายการผลวิเคราะห์…', () => API.call('getTemplates'), null, { quiet: true });
      S.tpls = r.templates; S.cats = r.categories || []; S.pub = r.published || {};
      const me = API.session().user;
      $('loginView').hidden = true; $('appView').classList.remove('hidden'); $('whoName').textContent = me.name;
      if (me.role === 'admin' && !$('admLink')) $('whoName').parentNode.insertAdjacentHTML('afterbegin', '<a id="admLink" class="btn" href="admin.html">ออกแบบผลวิเคราะห์</a>');
      S.q = ''; $('pkQ').value = ''; S.tpl = null;
      const last = lastSel(); S.cat = last.c || '';
      const t0 = S.tpls.find(t => t.id === last.t) || S.tpls[0];
      if (t0) pick(t0.id, last.u);
      else { renderPicker(); msg('บัญชีนี้ยังไม่ได้รับสิทธิ์ผลวิเคราะห์ใดเลย', false); }
    } catch (e) { showLogin(); $('loginMsg').textContent = e.message; }
  }
  $('btnLogin').onclick = async () => {
    $('loginMsg').textContent = '';
    try {
      const r = await BO.run('กำลังเข้าสู่ระบบ…', () => API.call('login', { username: $('user').value.trim(), password: $('pass').value }), null, { quiet: true });
      API.setSession({ token: r.token, user: r.user }); $('pass').value = ''; enter();
    } catch (e) { $('loginMsg').textContent = e.message; }
  };
  $('pass').addEventListener('keydown', e => { if (e.key === 'Enter') $('btnLogin').click(); });
  $('btnLogout').onclick = async () => { if (!(await guard())) return; API.clear(); S.tpl = null; S.dirty = false; showLogin(); };
  window.addEventListener('beforeunload', e => { if (S.dirty) { e.preventDefault(); e.returnValue = ''; } });
  window.ChemInput = { enter };
})();
