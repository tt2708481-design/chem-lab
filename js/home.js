// หน้าแรก: เลือกแผนก (สไตล์ห้องควบคุม) — แถบสถานะ + การ์ดแผนก ไอคอน สีประจำแผนก เวลาอัปเดตล่าสุด รีเฟรชอัตโนมัติ
(function () {
  // สไตล์ของหน้านี้ฝังไว้ในไฟล์นี้ ไม่ต้องพึ่งไฟล์ css แยกหรือแก้ index.html
  const HOME_CSS = `
/* หน้าแรกเลือกแผนก — สไตล์ห้องควบคุม (ใช้ร่วมกับ css/style.css ต้องโหลดหลัง style.css) */
.home {
  min-height: 100vh;
  background-image:
    linear-gradient(rgba(var(--acc-rgb), .035) 1px, transparent 1px),
    linear-gradient(90deg, rgba(var(--acc-rgb), .035) 1px, transparent 1px);
  background-size: 44px 44px;
}
.home .hd, .home .hstat, .home main, .home .ft { max-width: 1280px; }

/* ===== หัวหน้า: โลโก้/ชื่อระบบ ซ้าย — นาฬิกา/สถานะ ขวา ===== */
.home .hd { grid-template-columns: minmax(0, 1fr) auto; column-gap: 24px; padding-top: 32px; }
.home .hd > * { grid-column: 1; }
.home .hd > .hclock { grid-column: 2; grid-row: 1 / span 4; justify-self: end; text-align: right; display: grid; gap: 4px; justify-items: end; align-content: start; }
.home .eyebrow { margin-top: 6px; }
.hclock .t { font-family: 'Prompt', sans-serif; font-weight: 600; font-size: clamp(1.7rem, 3.4vw, 2.6rem); line-height: 1; color: var(--cyan); font-variant-numeric: tabular-nums; text-shadow: 0 0 22px var(--glow); }
.hclock .d { color: var(--muted); font-size: .88rem; }
.hpill { display: inline-flex; align-items: center; gap: 8px; margin-top: 6px; padding: 3px 12px; border-radius: 999px; border: 1px solid; font-size: .82rem; font-weight: 600; }
.hpill i { width: 8px; height: 8px; border-radius: 50%; background: currentColor; }
.hpill.on { color: var(--ok); border-color: var(--ok); background: color-mix(in srgb, var(--ok) 13%, transparent); box-shadow: 0 0 14px color-mix(in srgb, var(--ok) 30%, transparent); }
.hpill.on i { animation: hpulse 1.6s ease-in-out infinite; }
.hpill.off { color: var(--crit); border-color: var(--crit); background: color-mix(in srgb, var(--crit) 12%, transparent); }
.hpill.idle { color: var(--warn); border-color: var(--warn); background: color-mix(in srgb, var(--warn) 12%, transparent); }
@keyframes hpulse { 50% { opacity: .35; transform: scale(.8); } }

/* ===== แถบสรุป 4 ช่อง ===== */
.hstat { width: 100%; margin: 6px auto 0; padding: 12px 24px 0; display: grid; gap: 12px; grid-template-columns: repeat(4, minmax(0, 1fr)); }
.hs { display: flex; align-items: center; gap: 12px; padding: 12px 14px; border: 1px solid var(--line); border-radius: 12px; background: var(--surf); backdrop-filter: blur(8px); }
.hs-ic { width: 40px; height: 40px; flex: none; display: grid; place-items: center; border-radius: 10px; color: var(--cyan); border: 1px solid var(--line2); background: linear-gradient(135deg, rgba(var(--acc-rgb), .16), rgba(var(--b2-rgb), .1)); font-size: 1.15rem; }
.hs.ok .hs-ic { color: var(--ok); } .hs.bad .hs-ic { color: var(--crit); }
.hs-l { color: var(--muted); font-size: .8rem; }
.hs-v { font-family: 'Prompt', sans-serif; font-weight: 600; font-size: 1.35rem; line-height: 1.15; font-variant-numeric: tabular-nums; }
.hs.ok .hs-v { color: var(--ok); } .hs.bad .hs-v { color: var(--crit); }
.hs-s { color: var(--faint); font-size: .76rem; }

/* ===== การ์ดแผนก ===== */
.home .deps { grid-template-columns: repeat(auto-fill, minmax(310px, 1fr)); gap: 18px; }
.dpt {
  --dc: var(--cyan);
  position: relative; display: flex; flex-direction: column; gap: 10px; min-height: 250px; padding: 18px 20px 16px;
  border: 1px solid var(--line); border-radius: 16px; overflow: hidden;
  background:
    radial-gradient(420px 160px at 100% -10%, color-mix(in srgb, var(--dc) 14%, transparent), transparent 70%),
    var(--surf);
  backdrop-filter: blur(10px); box-shadow: var(--shadow), inset 0 1px 0 rgba(255, 255, 255, .04);
  transition: transform .18s ease, border-color .18s ease, box-shadow .18s ease;
}
.dpt::before { content: ""; position: absolute; left: 0; right: 0; top: 0; height: 4px; background: linear-gradient(90deg, var(--dc), transparent 85%); }
.dpt:hover { transform: translateY(-3px); border-color: color-mix(in srgb, var(--dc) 65%, var(--line)); box-shadow: 0 14px 34px rgba(0, 0, 0, .38), 0 0 0 1px color-mix(in srgb, var(--dc) 40%, transparent), 0 0 30px color-mix(in srgb, var(--dc) 16%, transparent); }
.dpt-top { display: flex; align-items: center; gap: 10px; }
.dpt-ic { width: 46px; height: 46px; flex: none; display: grid; place-items: center; font-size: 1.45rem; border-radius: 12px; color: color-mix(in srgb, var(--dc) 72%, var(--text));
  border: 1px solid color-mix(in srgb, var(--dc) 45%, transparent); background: color-mix(in srgb, var(--dc) 14%, transparent); box-shadow: 0 0 18px color-mix(in srgb, var(--dc) 22%, transparent); }
.dpt:hover .dpt-ic.spin .ic { animation: dspin 2.6s linear infinite; }
@keyframes dspin { to { transform: rotate(360deg); } }
.dpt-code { font-size: .72rem; letter-spacing: .16em; font-weight: 600; color: var(--muted); padding: 2px 8px; border: 1px solid var(--line); border-radius: 6px; background: var(--surf2); }
.dpt-st { margin-left: auto; display: inline-flex; align-items: center; gap: 6px; font-size: .78rem; font-weight: 600; padding: 2px 10px; border-radius: 999px; border: 1px solid; }
.dpt-st i { width: 7px; height: 7px; border-radius: 50%; background: currentColor; }
.dpt-st.on { color: var(--ok); border-color: color-mix(in srgb, var(--ok) 60%, transparent); background: color-mix(in srgb, var(--ok) 12%, transparent); }
.dpt-st.on i { animation: hpulse 1.6s ease-in-out infinite; }
.dpt-st.off { color: var(--faint); border-color: var(--line); }
.dpt-name { margin: 2px 0 0; font-family: 'Prompt', 'Sarabun', sans-serif; font-weight: 600; font-size: clamp(1.25rem, 2.3vw, 1.65rem); line-height: 1.25; }
.dpt-sub { color: var(--muted); font-size: .85rem; margin-top: -4px; }
.dpt .chips { gap: 6px; align-content: flex-start; }
.dpt .chip { font-size: .8rem; padding: 2px 10px; background: color-mix(in srgb, var(--dc) 10%, transparent); border-color: color-mix(in srgb, var(--dc) 35%, transparent); }
.dpt .chip.more { color: var(--muted); background: transparent; border-style: dashed; }
.dpt-time { margin-top: auto; display: flex; align-items: center; gap: 6px; color: var(--muted); font-size: .82rem; padding-top: 8px; border-top: 1px dashed var(--line); }
.dpt-time .ic { color: color-mix(in srgb, var(--dc) 72%, var(--text)); }
.dpt-foot { display: flex; align-items: stretch; gap: 10px; margin-top: 4px; }
.dpt-go { flex: 1; display: inline-flex; align-items: center; justify-content: center; gap: 10px; min-height: 46px; padding: 0 16px; border-radius: 12px; border: 1px solid color-mix(in srgb, var(--dc) 80%, #000);
  background: linear-gradient(180deg, color-mix(in srgb, var(--dc) 82%, #fff), var(--dc)); color: #0b1b12; font-weight: 700; font-size: 1.02rem; text-decoration: none;
  box-shadow: 0 6px 16px color-mix(in srgb, var(--dc) 32%, transparent), inset 0 1px 0 rgba(255, 255, 255, .45); transition: transform .15s, box-shadow .15s, filter .15s; }
.dpt-go::after { content: ""; position: absolute; inset: 0; z-index: 1; }   /* คลิกที่ใดของการ์ดก็เปิดแผนก */
.dpt-go .ic { width: 1.25em; height: 1.25em; transition: transform .15s; }
.dpt:hover .dpt-go { filter: brightness(1.05); box-shadow: 0 8px 22px color-mix(in srgb, var(--dc) 45%, transparent), inset 0 1px 0 rgba(255, 255, 255, .45); }
.dpt:hover .dpt-go .ic { transform: translateX(5px); }
.dpt-tv { position: relative; z-index: 2; display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 46px; padding: 0 16px; border-radius: 12px; border: 2px solid color-mix(in srgb, var(--dc) 70%, var(--line));
  color: var(--text); font-weight: 600; font-size: .95rem; text-decoration: none; background: color-mix(in srgb, var(--dc) 10%, var(--surf)); transition: all .15s; }
.dpt-tv .ic { width: 1.2em; height: 1.2em; color: color-mix(in srgb, var(--dc) 75%, var(--text)); }
.dpt-tv:hover { background: color-mix(in srgb, var(--dc) 26%, var(--surf)); border-color: var(--dc); transform: translateY(-1px); }

/* ปุ่มท้ายหน้า */
.home .ft { padding-top: 14px; }
.fbtns { display: flex; flex-wrap: wrap; gap: 12px; }
.home .ft .fbtn { display: inline-flex; align-items: center; gap: 12px; min-height: 52px; padding: 8px 20px; border-radius: 12px; border: 1px solid var(--line2); background: var(--surf); color: var(--text); text-decoration: none; font-weight: 600; font-size: 1rem; box-shadow: var(--shadow); transition: all .15s; }
.home .ft .fbtn .ic { width: 1.4em; height: 1.4em; color: var(--cyan); }
.home .ft .fbtn small { display: block; font-weight: 400; font-size: .78rem; color: var(--muted); line-height: 1.2; }
.home .ft .fbtn:hover { border-color: var(--cyan); transform: translateY(-2px); color: var(--text); }
.home .ft .fbtn.pri { background: linear-gradient(180deg, #f7d154, #e0a812); border-color: #f7d154; color: #2b1d00; }
.home .ft .fbtn.pri .ic, .home .ft .fbtn.pri small { color: #4a3300; }
.home .ft .fbtn.pri:hover { filter: brightness(1.05); color: #2b1d00; }
.dpt.sk { min-height: 250px; border-radius: 16px; }

@media (max-width: 900px) {
  .hstat { grid-template-columns: repeat(2, minmax(0, 1fr)); padding-inline: 16px; }
  .home .hd { padding-inline: 16px; }
  .home main { padding-inline: 16px; }
}
@media (max-width: 640px) {
  .home .hd { grid-template-columns: 1fr; }
  .home .hd > .hclock { grid-column: 1; grid-row: auto; justify-self: start; text-align: left; justify-items: start; margin-top: 6px; }
  .home .deps { grid-template-columns: 1fr; }
  .dpt { min-height: 0; }
  .home .ft .fbtn { width: 100%; }
}

/* โครงโหลด (skeleton) ของการ์ด */
.dpt.sk { background: linear-gradient(90deg, var(--surf) 25%, var(--surf2) 50%, var(--surf) 75%); background-size: 200% 100%; animation: shimmer 1.4s linear infinite; box-shadow: none; }
.dpt.sk::before { display: none; }
`;
  if (!document.getElementById('homeStyle')) { const st = document.createElement('style'); st.id = 'homeStyle'; st.textContent = HOME_CSS; document.head.appendChild(st); }
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // ค่าที่ผู้ใช้เลือกไว้ต่อแผนก (เก็บในเบราว์เซอร์ จนกว่าจะเปลี่ยนเอง)
  const pickOf = code => { try { const a = JSON.parse(localStorage.getItem('chem_pick_' + code) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } };

  // ไอคอนเพิ่มเติมสำหรับหน้านี้ (Lucide, ISC License) เพิ่มเข้า ICONS จาก icons.js โดยไม่ต้องแก้ไฟล์นั้น
  Object.assign(ICONS, {
    "arrow-right": "<path d=\"M5 12h14\" /> <path d=\"m12 5 7 7-7 7\" />",
    "factory": "<path d=\"M2 20a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8l-7 5V8l-7 5V4a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z\" /> <path d=\"M17 18h1\" /> <path d=\"M12 18h1\" /> <path d=\"M7 18h1\" />",
    "flame": "<path d=\"M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z\" />",
    "cooking-pot": "<path d=\"M2 12h20\" /> <path d=\"M20 12v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8\" /> <path d=\"m4 8 16-4\" /> <path d=\"m8.86 6.78-.45-1.81a2 2 0 0 1 1.45-2.43l1.94-.48a2 2 0 0 1 2.43 1.46l.45 1.8\" />",
    "package": "<path d=\"m7.5 4.27 9 5.15\" /> <path d=\"M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z\" /> <path d=\"m3.3 7 8.7 5 8.7-5\" /> <path d=\"M12 22V12\" />",
    "droplets": "<path d=\"M7 16.3c2.2 0 4-1.83 4-4.05 0-1.16-.57-2.26-1.71-3.19S7.29 6.75 7 5.3c-.29 1.45-1.14 2.84-2.29 3.76S3 11.1 3 12.25c0 2.22 1.8 4.05 4 4.05z\" /> <path d=\"M12.56 6.6A10.97 10.97 0 0 0 14 3.02c.5 2.5 2 4.9 4 6.5s3 3.5 3 5.5a6.98 6.98 0 0 1-11.91 4.97\" />"
  });
  // เลือกไอคอนจากชื่อ/รหัสแผนก (ไม่ตรงคำไหนใช้ขวดทดลอง) และสีประจำแผนก (วนตามลำดับ)
  const ICON_MAP = [[/ลูกหีบ|หีบ|mill/i, 'factory'], [/หม้อต้ม|ไอน้ำ|boiler/i, 'flame'], [/เคี่ยว|pan/i, 'cooking-pot'],
    [/ปั่น|centrifug/i, 'refresh-cw'], [/บรรจุ|รีไฟน์|refine|pack/i, 'package'], [/ตก|ผลึก|cryst/i, 'droplets']];
  const iconFor = d => { const s = (d.dept || '') + ' ' + (d.name || '') + ' ' + d.code; const m = ICON_MAP.filter(x => x[0].test(s))[0]; return m ? m[1] : 'flask-conical'; };
  const PALETTE = ['#f2c230', '#4ade80', '#fb923c', '#2dd4bf', '#60a5fa', '#c084fc', '#f472b6'];

  const H = { r: null, lastOk: 0, fails: 0, loaded: false };
  const pad = n => String(n).padStart(2, '0');
  const hm = d => pad(d.getHours()) + ':' + pad(d.getMinutes());
  function ago(ms) {
    const s = Math.floor((Date.now() - ms) / 1000);
    if (s < 60) return 'เมื่อสักครู่';
    if (s < 3600) return Math.floor(s / 60) + ' นาทีที่แล้ว';
    if (s < 86400) return Math.floor(s / 3600) + ' ชม. ที่แล้ว';
    return Math.floor(s / 86400) + ' วันที่แล้ว';
  }
  const when = ms => { const d = new Date(ms), t = new Date(); return (d.toDateString() === t.toDateString() ? '' : d.toLocaleDateString('th-TH', { day: 'numeric', month: 'short' }) + ' ') + hm(d); };

  $('sys').textContent = CONFIG.TITLE || 'ระบบแสดงผลวิเคราะห์ แผนกเคมี';

  // ส่วนที่แทรกเพิ่ม: นาฬิกา/สถานะ ที่หัวหน้า + แถบสรุป (ไม่ต้องแก้ index.html)
  const hd = $('sys').parentNode;
  hd.insertAdjacentHTML('beforeend', '<div class="hclock"><div class="t" id="hmTime">--:--:--</div><div class="d" id="hmDate"></div>' +
    '<span class="hpill off" id="hmPill"><i></i><b>กำลังเชื่อมต่อ</b></span></div>');
  hd.insertAdjacentHTML('afterend', '<section class="hstat" id="hmStat" hidden></section>');
  if (typeof BO !== 'undefined') { BO.init(); BO.mountTheme(document.querySelector('.hclock'), 'end'); }   // ปุ่มสลับธีมขาว/ดำ
  const ft = document.querySelector('#vHome .ft');
  if (ft && !$('admHomeLink')) ft.innerHTML = '<div class="fbtns">' +
    '<a class="fbtn pri" href="#input">' + icon('pencil-line') + '<span>กรอกผลวิเคราะห์<small>สำหรับเจ้าหน้าที่เคมี</small></span></a>' +
    '<a class="fbtn" href="trash.html">' + icon('truck') + '<span>ดูค่า TRASH<small>สิ่งปนเปื้อนในอ้อยรายคัน</small></span></a>' +
    '<a class="fbtn" href="trash-report.html">' + icon('truck') + '<span>รายงานค่า TRASH<small>ช่วงวัน/เดือน/สะสม · PDF · Excel</small></span></a>' +
    '<a class="fbtn" href="trash-input.html">' + icon('pencil-line') + '<span>กรอกค่า TRASH<small>สำหรับเจ้าหน้าที่</small></span></a>' +
    '<a class="fbtn" id="admHomeLink" href="admin.html">' + icon('settings') + '<span>ออกแบบผลวิเคราะห์ / จัดการแผนก<small>สำหรับผู้ดูแลระบบ</small></span></a></div>';
  $('deps').innerHTML = '<div class="dpt sk"></div>'.repeat(6);

  function clock() {
    const n = new Date();
    $('hmTime').textContent = n.toLocaleTimeString('th-TH', { hour12: false });
    $('hmDate').textContent = n.toLocaleDateString('th-TH', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  }
  function pill() {
    const ok = H.lastOk && H.fails < 2, p = $('hmPill');
    p.className = 'hpill ' + (ok ? 'on' : (H.lastOk ? 'off' : 'idle'));
    p.querySelector('b').textContent = ok ? 'ONLINE' : (H.lastOk ? 'OFFLINE · แสดงข้อมูลล่าสุด' : 'กำลังเชื่อมต่อ');
  }

  function paint() {
    const r = H.r; if (!r) return;
    const names = {}; r.available.forEach(a => { names[a.id] = a.name; });
    const pub = r.published || {};
    let latest = 0;
    const tiles = r.departments.map((d, i) => {
      const mine = pickOf(d.code).filter(id => names[id]);
      const ids = mine.length ? mine : d.defaults.map(x => x.id);
      const list = ids.map(id => names[id] || id);
      const ts = ids.map(id => (pub[id] ? +new Date(pub[id]) : 0)).filter(Boolean);
      const at = ts.length ? Math.max.apply(null, ts) : 0;
      latest = Math.max(latest, at);
      const url = 'index.html?d=' + encodeURIComponent(d.code);
      const shown = list.slice(0, 4).map(n => '<span class="chip">' + esc(n) + '</span>').join('') + (list.length > 4 ? '<span class="chip more">+' + (list.length - 4) + '</span>' : '');
      const ic = iconFor(d);
      return '<article class="dpt" style="--dc:' + PALETTE[i % PALETTE.length] + '">' +
        '<div class="dpt-top"><span class="dpt-ic' + (ic === 'refresh-cw' ? ' spin' : '') + '">' + icon(ic) + '</span><span class="dpt-code">' + esc(d.code) + '</span>' +
        '<span class="dpt-st ' + (at ? 'on' : 'off') + '"><i></i>' + (at ? 'มีข้อมูล' : 'ยังไม่มีข้อมูล') + '</span></div>' +
        '<h2 class="dpt-name">' + esc(d.dept || d.name) + '</h2>' +
        '<div class="dpt-sub">' + (mine.length ? 'ที่คุณเลือกไว้' : 'ผลวิเคราะห์ที่แสดง') + ' · ' + list.length + ' รายการ</div>' +
        '<div class="chips">' + (shown || '<span class="meta">ยังไม่ได้กำหนด เลือกเองได้ในหน้าถัดไป</span>') + '</div>' +
        '<div class="dpt-time">' + icon('clock') + (at ? 'อัปเดตล่าสุด ' + when(at) + ' · ' + ago(at) : 'ยังไม่มีการเผยแพร่ผล') + '</div>' +
        '<div class="dpt-foot"><a class="dpt-go" href="' + esc(url) + '">เปิดดูผลวิเคราะห์ ' + icon('arrow-right') + '</a>' +
        '<a class="dpt-tv" href="' + esc(url + '&tv=1') + '" title="เปิดโหมดจอ TV">' + icon('tv') + '<span>โหมด TV</span></a></div></article>';
    });
    $('deps').innerHTML = tiles.length ? tiles.join('') : '<div class="hnote">ยังไม่มีแผนกในระบบ</div>';

    const ok = H.lastOk && H.fails < 2;
    const st = [
      ['building-2', 'แผนก', r.departments.length, 'จอแสดงผลที่เปิดใช้งาน'],
      ['flask-conical', 'รายการผลวิเคราะห์', r.available.length, 'พร้อมให้เลือกดู'],
      ['activity', 'อัปเดตล่าสุด', latest ? hm(new Date(latest)) : '—', latest ? ago(latest) : 'ยังไม่มีการเผยแพร่'],
      [ok ? 'wifi' : 'wifi-off', 'สถานะระบบ', ok ? 'ONLINE' : 'OFFLINE', 'ตรวจทุก 30 วินาที']
    ];
    $('hmStat').hidden = false;
    $('hmStat').innerHTML = st.map((s, i) => '<div class="hs' + (i === 3 ? (ok ? ' ok' : ' bad') : '') + '"><span class="hs-ic">' + icon(s[0]) + '</span><div><div class="hs-l">' + s[1] +
      '</div><div class="hs-v">' + esc(s[2]) + '</div><div class="hs-s">' + esc(s[3]) + '</div></div></div>').join('');
  }

  async function load() {
    try { H.r = await API.call('getHome'); H.lastOk = Date.now(); H.fails = 0; H.loaded = true; paint(); }
    catch (e) {
      H.fails++;
      if (!H.loaded) {
        $('deps').innerHTML = '<div class="hnote err">โหลดรายชื่อแผนกไม่สำเร็จ: ' + esc(e.message) + '<br><button class="btn" id="retry" type="button">ลองอีกครั้ง</button></div>';
        $('retry').onclick = () => { $('deps').innerHTML = '<div class="dpt sk"></div>'.repeat(6); load(); };
      } else paint();
    }
    pill();
  }

  clock(); setInterval(clock, 1000);
  setInterval(() => { if (!$('vHome').hidden && !document.hidden) load(); }, 30000); // รีเฟรชข้อมูลหน้าแรกเอง
  setInterval(() => { if (!$('vHome').hidden) paint(); }, 20000);                       // อัปเดตข้อความ "x นาทีที่แล้ว"
  load();
})();