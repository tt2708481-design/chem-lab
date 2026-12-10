// ตัวเรียก Apps Script (POST แบบ text/plain เลี่ยง preflight ของ CORS) — session เก็บใน sessionStorage 'chem_sess' = {token, user}
// error ที่โยนออกไปมี e.code === 'AUTH' เมื่อ session หมดอายุ (backend v3) และ TypeError เมื่อเชื่อมต่อไม่ได้/ช้าเกินไป
const API = (() => {
  const K = 'chem_sess';
  const TIMEOUT_MS = 30000;
  const session = () => { try { return JSON.parse(sessionStorage.getItem(K)); } catch (e) { return null; } };
  async function call(action, params) {
    const s = session();
    const body = Object.assign({ action }, params || {}, s && s.token ? { token: s.token } : {});
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
    let res;
    try {
      res = await fetch(CONFIG.API_URL, {
        method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(body), signal: ctl.signal
      });
    } catch (e) {
      console.error('API fetch error:', e);
      throw new TypeError(e.name === 'AbortError' ? 'เซิร์ฟเวอร์ตอบช้าเกินไป' : 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้');
    } finally { clearTimeout(timer); }
    if (!res.ok) throw new Error('เซิร์ฟเวอร์ตอบกลับผิดปกติ (' + res.status + ')');
    let j; try { j = await res.json(); } catch (e) { throw new Error('เซิร์ฟเวอร์ตอบกลับไม่ใช่ JSON (ตรวจว่า Deploy เป็น Anyone และใช้ลิงก์ /exec)'); }
    if (!j.ok) {
      const er = new Error(j.error || 'เกิดข้อผิดพลาด');
      if (/^unknown action/i.test(j.error || '')) {   // backend ยังเป็นเวอร์ชันเก่า ไม่รู้จักคำสั่งใหม่
        er.message = 'Apps Script ยังเป็นเวอร์ชันเก่า (ไม่รู้จักคำสั่ง "' + action + '")\nกรุณา Deploy → Manage deployments → ✎ → New version แล้วลองใหม่';
        er.code = 'OLD_BACKEND';
        throw er;
      }
      er.code = j.code || (/Login/.test(j.error || '') ? 'AUTH' : ''); // fallback เผื่อ backend ยังไม่ได้ Deploy ตัวใหม่
      if (er.code === 'AUTH') sessionStorage.removeItem(K);
      throw er;
    }
    return j;
  }
  return { call, session, setSession: s => sessionStorage.setItem(K, JSON.stringify(s)), clear: () => sessionStorage.removeItem(K) };
})();

// คอลัมน์เวลา: กำหนด type:'time' หรือ (ถ้าไม่ได้กำหนดชนิด) ชื่อคอลัมน์บอกว่าเป็นเวลา — ตรงกับ isTimeCol_ ใน Code.gs
function looksTime(label) { const s = String(label || ''); return /เวลา|^\s*time\b/i.test(s) && !/นาที|ชั่วโมง|วินาที|\(\s*(min|sec|hr)/i.test(s); }
function isTimeCol(c) { return !!c && (c.type ? c.type === 'time' : looksTime(c.label)); }
// หัวตารางหลายชั้น: คอลัมน์มี grp = ["ชื่อกลุ่มบน", "กลุ่มย่อย"] (ไม่บังคับ) ชื่อเต็มใช้ในกราฟ/CSV/รายการเลือก
function colGrp(c) { return Array.isArray(c && c.grp) ? c.grp.filter(Boolean) : []; }
function colTitle(c) { const g = colGrp(c); return (g.length ? g.join(' ') + ' · ' : '') + ((c && c.label) || ''); }
// สร้าง <thead> (ถ้าไม่มีกลุ่มเลย = แถวเดียวเหมือนเดิม) o.lead = <th> นำหน้า (เช่น เลขลำดับ), o.cell(c, ci) = {html, cls, attrs} ของหัวคอลัมน์ ci
function theadHtml(cols, o) {
  o = o || {};
  const h = s => String(s == null ? '' : s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  const cell = o.cell || (c => ({ html: h(c.label) }));
  const leaf = (c, ci, span) => { const x = cell(c, ci), cl = ((x.cls || '') + (span > 1 ? ' hl' : '')).trim(); return '<th' + (cl ? ' class="' + cl + '"' : '') + (x.attrs || '') + (span > 1 ? ' rowspan="' + span + '"' : '') + '>' + x.html + '</th>'; };
  const depth = cols.reduce((m, c) => Math.max(m, colGrp(c).length), 0);
  if (!depth) return '<thead><tr>' + (o.lead || '') + cols.map((c, ci) => leaf(c, ci, 1)).join('') + '</tr></thead>';
  const rows = []; for (let d = 0; d <= depth; d++) rows.push('');
  for (let ci = 0; ci < cols.length; ci++) {
    const g = colGrp(cols[ci]), L = g.length;
    for (let d = 0; d < L; d++) {
      // เริ่มกลุ่มที่ระดับ d เมื่อคอลัมน์ก่อนหน้ามีกลุ่มระดับ 0..d ไม่เหมือนกัน
      const pg = ci ? colGrp(cols[ci - 1]) : [];
      if (pg.length > d && pg.slice(0, d + 1).join('\u0001') === g.slice(0, d + 1).join('\u0001')) continue;
      let n = 1;
      while (ci + n < cols.length) { const ng = colGrp(cols[ci + n]); if (ng.length > d && ng.slice(0, d + 1).join('\u0001') === g.slice(0, d + 1).join('\u0001')) n++; else break; }
      rows[d] += '<th class="gh"' + (n > 1 ? ' colspan="' + n + '"' : '') + '>' + h(g[d]) + '</th>';
    }
    rows[L] += leaf(cols[ci], ci, depth + 1 - L);
  }
  const lead = o.lead ? o.lead.replace('<th', '<th rowspan="' + (depth + 1) + '"') : '';
  return '<thead class="grp">' + rows.map((r, i) => '<tr>' + (i === 0 ? lead : '') + r + '</tr>').join('') + '</thead>';
}
// "930" "9.30" "9:30 น." → "09:30" (อ่านไม่ได้คืน '')
function normTime(v) {
  const m = /^(\d{1,2})\s*[:.]?\s*(\d{2})(?::\d{2})?\s*(น\.)?$/.exec(String(v || '').trim());
  return m && +m[1] < 24 && +m[2] < 60 ? ('0' + +m[1]).slice(-2) + ':' + m[2] : '';
}

// ===================== Back-office UI kit (BO) =====================
// ใช้ร่วมกันหน้าออกแบบผลวิเคราะห์ (admin.html), หน้ากรอกผลวิเคราะห์ และหน้าแรก
//  - ธีมขาว/ดำ สลับได้ทุกหน้า (จำค่าไว้ใน localStorage 'chem_theme' ใช้ร่วมกับหน้าแสดงผล)
//  - popup ตอนโหลด/บันทึก/เผยแพร่ (หมุนรอ → ติ๊กถูก หรือแจ้งข้อผิดพลาด) และ popup ยืนยัน
const BO = (() => {
  const K = 'chem_theme';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const ic = n => (typeof icon === 'function' ? icon(n) : '');
  const CSS = `
/* ===== โทนขาว-ดำ สำหรับหน้าหลังบ้าน (.inp = หน้ากรอก, .adm = หน้าออกแบบ, dialog.bo = popup) ===== */
.inp, .adm, dialog.bo { --ok:#16a34a; --warn:#d97706; --crit:#dc2626; --glow:transparent; --b2-rgb:128,128,128; }
[data-theme="light"] .inp, [data-theme="light"] .adm, [data-theme="light"] dialog.bo {
  --bg:#f4f4f5; --surf:#ffffff; --surf2:#f4f4f5; --solid:#ffffff; --line:#e4e4e7; --line2:#cfcfd4;
  --text:#0a0a0a; --muted:#52525b; --faint:#9a9aa3; --ink:#0a0a0a; --on-ink:#ffffff; --cyan:#0a0a0a; --acc-rgb:10,10,10; --blue:#0a0a0a;
  --shadow:0 1px 2px rgba(0,0,0,.05), 0 10px 28px rgba(0,0,0,.07); --bar:#0a0a0a; }
[data-theme="dark"] .inp, [data-theme="dark"] .adm, [data-theme="dark"] dialog.bo {
  --bg:#0a0a0a; --surf:#151515; --surf2:#1d1d1d; --solid:#121212; --line:#2b2b2b; --line2:#454545;
  --text:#fafafa; --muted:#a3a3a3; --faint:#707070; --ink:#ffffff; --on-ink:#0a0a0a; --cyan:#ffffff; --acc-rgb:255,255,255; --blue:#ffffff;
  --shadow:0 1px 2px rgba(0,0,0,.4), 0 10px 28px rgba(0,0,0,.45); --bar:#000000; }
.inp, body.adm { background: var(--bg); color: var(--text); }
.inp .card::before, .adm .card::before { display: none; }
.inp .card, .adm .card { background: var(--surf); border-color: var(--line); border-radius: 14px; box-shadow: var(--shadow); backdrop-filter: none; }
.inp .login, .adm .login { position: relative; }
/* แถบบน: ดำเสมอทั้งสองธีม */
.inp header.bar, .adm header.bar { --text:#fafafa; --muted:#a3a3a3; --faint:#737373; --line:rgba(255,255,255,.18); --line2:rgba(255,255,255,.32);
  --surf:rgba(255,255,255,.08); --surf2:rgba(255,255,255,.06); --solid:#000; --cyan:#fff; --acc-rgb:255,255,255; --ink:#fff; --on-ink:#000;
  color:#fafafa; background:#000; border-bottom:1px solid #262626; box-shadow:none; }
/* ปุ่ม */
.inp .btn, .adm .btn, dialog.bo .btn { background: var(--surf); border: 1px solid var(--line2); color: var(--text); border-radius: 10px; box-shadow: none; font-weight: 500; }
.inp .btn:hover:not(:disabled), .adm .btn:hover:not(:disabled), dialog.bo .btn:hover:not(:disabled) { border-color: var(--ink); box-shadow: none; transform: none; }
.inp .btn.go, .inp .btn.primary, .adm .btn.go, .adm .btn.primary, dialog.bo .btn.go, dialog.bo .btn.primary { background: var(--ink); border-color: var(--ink); color: var(--on-ink); font-weight: 600; }
.inp .btn.go:hover:not(:disabled), .adm .btn.go:hover:not(:disabled), dialog.bo .btn.go:hover:not(:disabled) { opacity: .88; }
.inp .btn.danger, .adm .btn.danger, dialog.bo .btn.danger { background: transparent; border-color: var(--crit); color: var(--crit); }
dialog.bo .btn.danger.solid, .adm dialog .btn.danger.solid { background: var(--crit); color: #fff; }
.inp header.bar .btn, .adm header.bar .btn { background: rgba(255,255,255,.08); border-color: rgba(255,255,255,.28); color: #fafafa; }
.inp header.bar .btn:hover:not(:disabled), .adm header.bar .btn:hover:not(:disabled) { border-color: #fff; }
.inp header.bar .ib, .adm header.bar .ib { color: #fafafa; border-color: rgba(255,255,255,.28); }
.inp .ib, .adm .ib { border-radius: 10px; box-shadow: none; }
.inp .ib:hover, .adm .ib:hover { box-shadow: none; transform: none; border-color: var(--ink); color: var(--text); }
.inp header.bar .ib:hover, .adm header.bar .ib:hover { border-color: #fff; color: #fff; }
.bo-theme.float { position: absolute; top: 12px; right: 12px; }
.inp .tabs button.on, .adm .tabs button.on { background: var(--ink); color: var(--on-ink); border-color: var(--ink); }
.inp .tabs button, .adm .tabs button { border-radius: 10px; }
.inp .sw input, .adm .sw input, .adm .rad input, .adm .plist input { accent-color: var(--ink); }
.inp .grp, .adm .grp { color: var(--muted); }
.inp .chip, .adm .chip { background: var(--surf2); border-color: var(--line); color: var(--text); }
dialog.bo::backdrop, .adm .dlg::backdrop { background: rgba(0, 0, 0, .55); backdrop-filter: blur(3px); }
.adm .dlg, dialog.bo { border-color: var(--line2); border-radius: 16px; box-shadow: 0 24px 70px rgba(0, 0, 0, .4); background: var(--solid); color: var(--text); }
.adm .dlg-h, .adm .dlg-f { border-color: var(--line); }
/* ===== popup โหลด / บันทึก / ยืนยัน ===== */
.bo-pop { width: min(390px, 92vw); }
.bo-box { display: grid; justify-items: center; gap: 12px; padding: 30px 26px 26px; text-align: center; }
.bo-spin { width: 40px; height: 40px; border-radius: 50%; border: 3px solid var(--line2); border-top-color: var(--ink); animation: bospin .8s linear infinite; }
@keyframes bospin { to { transform: rotate(360deg); } }
.bo-ic { width: 48px; height: 48px; border-radius: 50%; display: grid; place-items: center; border: 2px solid currentColor; color: var(--text); }
.bo-ic svg { width: 24px; height: 24px; }
.bo-ic.ok { color: var(--ok); } .bo-ic.err { color: var(--crit); }
.bo-t { font-family: 'Prompt', 'Sarabun', sans-serif; font-weight: 600; font-size: 1.08rem; }
.bo-m { color: var(--muted); font-size: .93rem; white-space: pre-line; line-height: 1.55; }
.bo-acts { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; margin-top: 6px; }
.bo-acts .btn { min-width: 110px; padding: 9px 18px; }
/* ===== ตัวโหลดธีมเคมี: ขวดทดลองมีของเหลวเป็นคลื่น ฟองอากาศ และไอระเหย ===== */
.bo-box.load { gap: 8px; min-width: 260px; padding: 26px 32px 24px; }
.bo-flask { width: 96px; height: 112px; overflow: visible; margin-bottom: 4px; }
.bo-flask .bo-body { fill: var(--surf2); }
.bo-flask .bo-glass { fill: none; stroke: var(--text); stroke-width: 3.5; stroke-linecap: round; stroke-linejoin: round; }
.bo-flask .bo-liq { transform: translateY(84px); animation: boLevel 2.4s ease-in-out infinite alternate; }
.bo-flask .bo-wave { fill: var(--ink); animation: boWave 1.6s linear infinite; }
.bo-flask .bo-bub { fill: var(--on-ink); opacity: .9; animation: boBub 1.9s ease-in infinite; }
.bo-flask .bo-bub.b2 { animation-delay: .5s; } .bo-flask .bo-bub.b3 { animation-delay: 1s; } .bo-flask .bo-bub.b4 { animation-delay: 1.4s; } .bo-flask .bo-bub.b5 { animation-delay: .8s; }
.bo-flask .bo-vap { fill: none; stroke: var(--muted); stroke-width: 1.5; opacity: .6; animation: boVap 2.2s ease-out infinite; }
.bo-flask .bo-vap.v2 { animation-delay: 1.1s; }
@keyframes boLevel { from { transform: translateY(96px); } to { transform: translateY(70px); } }
@keyframes boWave { to { transform: translateX(-60px); } }
@keyframes boBub { 0% { transform: translateY(0); opacity: 0; } 15% { opacity: .9; } 100% { transform: translateY(-34px); opacity: 0; } }
@keyframes boVap { 0% { transform: translateY(6px); opacity: 0; } 30% { opacity: .8; } 100% { transform: translateY(-10px); opacity: 0; } }
.bo-dots i { display: inline-block; width: 4px; height: 4px; margin-left: 3px; border-radius: 50%; background: currentColor; animation: boDot 1.2s infinite both; }
.bo-dots i:nth-child(2) { animation-delay: .2s; } .bo-dots i:nth-child(3) { animation-delay: .4s; }
@keyframes boDot { 0%, 80%, 100% { opacity: .25; transform: scale(.8); } 40% { opacity: 1; transform: scale(1.25); } }
.bo-bar { width: 150px; height: 4px; margin-top: 6px; border-radius: 99px; background: var(--line); overflow: hidden; }
.bo-bar i { display: block; width: 38%; height: 100%; border-radius: 99px; background: var(--ink); animation: boBar 1.3s ease-in-out infinite; }
@keyframes boBar { from { transform: translateX(-110%); } to { transform: translateX(300%); } }
`;
  let pop = null, seq = 0, styled = false;

  // ----- ธีม -----
  const theme = () => (document.documentElement.dataset.theme === 'light' ? 'light' : 'dark');
  (function applySaved() { try { const t = JSON.parse(localStorage.getItem(K)); if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t; } catch (e) { /* ใช้ค่าเดิม */ } })();
  function paintTheme() {
    document.querySelectorAll('.bo-theme').forEach(b => { const l = theme() === 'light'; b.innerHTML = ic(l ? 'moon' : 'sun'); b.title = l ? 'เปลี่ยนเป็นธีมดำ' : 'เปลี่ยนเป็นธีมขาว'; });
  }
  function setTheme(t) { document.documentElement.dataset.theme = t; try { localStorage.setItem(K, JSON.stringify(t)); } catch (e) { /* ไม่เป็นไร */ } paintTheme(); }
  document.addEventListener('click', e => { if (e.target.closest('.bo-theme')) setTheme(theme() === 'light' ? 'dark' : 'light'); });
  // mode: 'start' | 'end' (ในแถบ/กลุ่มปุ่ม) หรือ 'float' (ลอยมุมขวาบนของการ์ด เช่นหน้าล็อกอิน)
  function mountTheme(el, mode) {
    if (!el || el.querySelector(':scope > .bo-theme')) return;
    el.insertAdjacentHTML(mode === 'start' || !mode ? 'afterbegin' : 'beforeend', '<button type="button" class="ib bo-theme' + (mode === 'float' ? ' float' : '') + '"></button>');
    paintTheme();
  }
  function init() {
    if (!styled) { styled = true; const st = document.createElement('style'); st.id = 'boStyle'; st.textContent = CSS; document.head.appendChild(st); }
    paintTheme();
  }

  // ----- popup -----
  function dlg() {
    if (pop) return pop;
    pop = document.createElement('dialog'); pop.className = 'dlg bo bo-pop';
    pop.addEventListener('cancel', e => { if (pop.dataset.lock === '1') e.preventDefault(); });
    document.body.appendChild(pop);
    return pop;
  }
  function show(html, lock) { const d = dlg(); d.dataset.lock = lock ? '1' : '0'; d.innerHTML = html; if (!d.open) d.showModal(); }
  function hide() { if (pop && pop.open) pop.close(); }
  document.addEventListener('click', e => { if (e.target.closest('[data-bo-close]')) hide(); });
  const FLASK = '<svg class="bo-flask" viewBox="0 0 120 140" aria-hidden="true"><defs><clipPath id="boFl"><path d="M50 10 V48 L18 112 Q12 128 30 128 H90 Q108 128 102 112 L70 48 V10 Z"/></clipPath></defs>' +
    '<path class="bo-body" d="M50 10 V48 L18 112 Q12 128 30 128 H90 Q108 128 102 112 L70 48 V10 Z"/>' +
    '<g clip-path="url(#boFl)"><g class="bo-liq"><path class="bo-wave" d="M-120 0 q15 -9 30 0' + ' t30 0'.repeat(11) + ' V140 H-120 Z"/></g>' +
    '<circle class="bo-bub b1" cx="46" cy="118" r="3"/><circle class="bo-bub b2" cx="64" cy="122" r="4.5"/><circle class="bo-bub b3" cx="82" cy="116" r="3.2"/><circle class="bo-bub b4" cx="56" cy="124" r="2.2"/><circle class="bo-bub b5" cx="74" cy="124" r="2.6"/></g>' +
    '<path class="bo-glass" d="M46 10 H74 M50 10 V48 L18 112 Q12 128 30 128 H90 Q108 128 102 112 L70 48 V10"/>' +
    '<circle class="bo-vap v1" cx="55" cy="3" r="3"/><circle class="bo-vap v2" cx="66" cy="-1" r="2.4"/></svg>';
  const loadBox = (text, sub) => '<div class="bo-box load">' + FLASK + '<div class="bo-t">' + esc(text) + '</div><div class="bo-m">' + esc(sub || 'กรุณารอสักครู่') + '<span class="bo-dots"><i></i><i></i><i></i></span></div><div class="bo-bar"><i></i></div></div>';
  const box = (iconHtml, title, msg, acts) => '<div class="bo-box">' + iconHtml + (title ? '<div class="bo-t">' + esc(title) + '</div>' : '') + (msg ? '<div class="bo-m">' + esc(msg) + '</div>' : '') + (acts || '') + '</div>';

  // run(ข้อความตอนรอ, ฟังก์ชัน async, ข้อความสำเร็จ|ฟังก์ชัน(ผลลัพธ์)->ข้อความ, {quiet: true|[รหัส error ที่ไม่ต้องขึ้น popup]})
  // รอ → (สำเร็จ) ติ๊กถูกแล้วปิดเอง / (ผิดพลาด) popup แจ้งข้อความ + ปุ่มปิด แล้วโยน error ต่อให้ผู้เรียกจัดการ
  async function run(text, fn, ok, opts) {
    opts = opts || {};
    const my = ++seq;
    show(loadBox(text || 'กำลังดำเนินการ…', opts.sub), true);
    try {
      const r = await fn();
      if (my === seq) {
        const okText = typeof ok === 'function' ? ok(r) : ok;
        if (okText) { show(box('<div class="bo-ic ok">' + ic('circle-check') + '</div>', okText), false); setTimeout(() => { if (my === seq) hide(); }, 1100); }
        else hide();
      }
      return r;
    } catch (e) {
      const code = e && e.code;
      const quiet = opts.quiet === true || (Array.isArray(opts.quiet) && opts.quiet.indexOf(code) >= 0) || code === 'AUTH';
      if (my === seq) {
        if (quiet) hide();
        else show(box('<div class="bo-ic err">' + ic('triangle-alert') + '</div>', 'ไม่สำเร็จ', (e && e.message) || String(e), '<div class="bo-acts"><button class="btn go" type="button" data-bo-close>ปิด</button></div>'), false);
      }
      throw e;
    }
  }

  // popup ยืนยัน (แทน confirm ของเบราว์เซอร์) คืน Promise<boolean>
  function confirmBox(msg, o) {
    o = o || {};
    return new Promise(res => {
      const d = document.createElement('dialog'); d.className = 'dlg bo bo-pop';
      d.innerHTML = box('<div class="bo-ic ' + (o.danger ? 'err' : '') + '">' + ic('triangle-alert') + '</div>', o.title || 'ยืนยันการดำเนินการ', msg,
        '<div class="bo-acts"><button class="btn ' + (o.danger ? 'danger solid' : 'go') + '" data-y type="button">' + esc(o.ok || 'ยืนยัน') + '</button><button class="btn" data-n type="button">' + esc(o.cancel || 'ยกเลิก') + '</button></div>');
      let out = false;
      d.addEventListener('click', e => { if (e.target.closest('[data-y]')) { out = true; d.close(); } else if (e.target.closest('[data-n]')) d.close(); });
      d.addEventListener('close', () => { d.remove(); res(out); });
      document.body.appendChild(d); d.showModal();
    });
  }

  return { init, theme, setTheme, mountTheme, run, confirm: confirmBox, close: hide, esc };
})();
