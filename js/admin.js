// หน้าออกแบบผลวิเคราะห์ (admin.html): หมวด (บอร์ด + เปิดดูในหมวด + ย้าย) + ผลวิเคราะห์ + คลังคอลัมน์ + แผนก
(function () {
  'use strict';
  // ตรวจว่าวางไฟล์ครบชุดเดียวกันไหม ถ้าไม่ครบให้บอกชัดเจน (แทนที่จะเงียบแล้วปุ่มไม่ทำงาน)
  function fatal(text) {
    document.body.insertAdjacentHTML('afterbegin', '<div style="position:sticky;top:0;z-index:99999;padding:14px 18px;background:#b91c1c;color:#fff;font:600 15px/1.6 Sarabun,sans-serif;white-space:pre-line">' + text + '</div>');
  }
  if (typeof BO === 'undefined') { fatal('ไฟล์ js/api.js ยังเป็นเวอร์ชันเก่า (ไม่มีชุดธีมและ popup)\nกรุณาวางทับ js/api.js แล้วกด Ctrl+F5'); return; }
  const NEED = ['vBoard', 'boardGrid', 'vCat', 'catGrid', 'rail', 'selBar', 'newCatName', 'btnAddCat', 'dlgMove', 'dlgPull', 'dlgCat', 'dlgImp', 'dlgTpl', 'dlgCol', 'dlgDep', 'dlCats', 'warnBox', 'edCatHint', 'imCatHint'];
  const miss = NEED.filter(id => !document.getElementById(id));
  if (miss.length) { fatal('ไฟล์ admin.html ไม่ตรงกับ admin.js (ขาด: ' + miss.join(', ') + ')\nกรุณาวางทับให้ครบชุดเดียวกัน: admin.html, css/admin.css, js/admin.js, js/api.js แล้วกด Ctrl+F5'); return; }
  BO.init();
  const NEED_VER = 9;      // เวอร์ชัน Apps Script ขั้นต่ำที่หน้านี้ต้องใช้ (ping → codeVersion)
  const $ = id => document.getElementById(id);
  const esc = BO.esc;
  if (typeof ICONS !== 'undefined') Object.assign(ICONS, {
    "folder": "<path d=\"M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z\" />",
    "trash-2": "<path d=\"M3 6h18\" /> <path d=\"M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6\" /> <path d=\"M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2\" /> <line x1=\"10\" x2=\"10\" y1=\"11\" y2=\"17\" /> <line x1=\"14\" x2=\"14\" y1=\"11\" y2=\"17\" />",
    "arrow-left": "<path d=\"m12 19-7-7 7-7\" /> <path d=\"M19 12H5\" />",
    "arrow-right": "<path d=\"M5 12h14\" /> <path d=\"m12 5 7 7-7 7\" />",
    "grip-vertical": "<circle cx=\"9\" cy=\"12\" r=\"1\" /> <circle cx=\"9\" cy=\"5\" r=\"1\" /> <circle cx=\"9\" cy=\"19\" r=\"1\" /> <circle cx=\"15\" cy=\"12\" r=\"1\" /> <circle cx=\"15\" cy=\"5\" r=\"1\" /> <circle cx=\"15\" cy=\"19\" r=\"1\" />"
  });

  // <PARSE> ตัวอ่านโครงสร้างจากข้อมูลที่ Copy มาจาก Excel (ฟังก์ชันล้วน ไม่แตะหน้าจอ)
  const clean = s => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  const isNumS = v => /^-?\d+(\.\d+)?$/.test(String(v).replace(/,/g, ''));
  const decOf = v => { const m = /\.(\d+)$/.exec(String(v).replace(/,/g, '')); return m ? m[1].length : 0; };
  const isE = v => v === '' || String(v).toUpperCase() === 'E' || /^#(DIV\/0!|VALUE!|REF!|N\/A|NAME\?|NUM!)/i.test(v);
  const SUM_RE = /^(เฉลี่ย|ค่าเฉลี่ย|รวม|average|avg|total|sum)/i;
  const UNIT_RE = /^(.*[ก-๙].*?)\s+(\d+)$/;
  const NO_RE = /^(no\.?|ลำดับ(ที่)?)$/i;
  const KEY_RE = /^(stk\.?\s*no\.?|เวลา|time|รอบเวลา|วันที่|วัน-เดือน-ปี|รายการ|ตัวอย่าง|ชนิด\S{0,12})$/i;
  const isTimeV = v => /:/.test(v) && !!normTime(v);
  const MAX_COLS = 40;
  const libKey = s => String(s || '').replace(/\s+/g, ' ').trim().toLowerCase();

  // ข้อความคั่นด้วย Tab จาก Excel: ช่องที่มีขึ้นบรรทัดใหม่ในเซลล์จะถูกครอบด้วย "..."
  function splitTsv(text) {
    const s = String(text || '').replace(/\r/g, ''), rows = [[]];
    let v = '', i = 0;
    while (i < s.length) {
      if (v === '' && s[i] === '"') {
        const m = /^"((?:[^"]|"")*)"(?=\t|\n|$)/.exec(s.slice(i));
        if (m) { v = m[1].replace(/""/g, '"'); i += m[0].length; continue; }
      }
      if (s[i] === '\t' || s[i] === '\n') { rows[rows.length - 1].push(clean(v)); v = ''; if (s[i] === '\n') rows.push([]); }
      else v += s[i];
      i++;
    }
    rows[rows.length - 1].push(clean(v));
    while (rows.length && rows[rows.length - 1].every(x => x === '')) rows.pop();
    return rows;
  }

  function parseSheet(text) {
    let rows = splitTsv(text);
    if (!rows.length) return { error: 'ยังไม่ได้วางข้อมูล' };
    let W = 0;
    rows.forEach(r => r.forEach((v, i) => { if (v !== '' && i + 1 > W) W = i + 1; }));
    if (W < 2) return { error: 'ข้อมูลที่วางต้องมีอย่างน้อย 2 คอลัมน์ (คอลัมน์แรก + ผลวิเคราะห์) ให้ Copy จาก Excel โดยตรงเพื่อให้คั่นด้วย Tab' };
    rows = rows.map(r => { const x = r.slice(0, W); while (x.length < W) x.push(''); return x; });
    const isInt = v => /^\d+$/.test(v);
    const textRow = r => r.some(v => v !== '' && !isE(v)) && !r.some(v => isNumS(v) || isTimeV(v));

    // แถวหัวตาราง: ช่องแรกเป็น NO./ลำดับ หรือ Stk. No./เวลา ฯลฯ ถ้าไม่มี ใช้แถวก่อนแถวข้อมูลแถวแรก
    let anchor = rows.findIndex(r => NO_RE.test(r[0])), numbered = anchor >= 0;
    if (anchor < 0) anchor = rows.findIndex(r => KEY_RE.test(r[0]));
    if (anchor < 0) {
      const d = rows.findIndex(r => isInt(r[0]));
      if (d > 0) { anchor = d - 1; numbered = true; }
      else {
        anchor = rows.findIndex((r, i) => rows[i + 1] && r.slice(1).some(v => v !== '' && !isNumS(v)) && rows[i + 1].slice(1).some(isNumS));
        if (anchor < 0 && rows.every(textRow)) anchor = rows.length - 1;      // วางมาเฉพาะหัวตาราง
      }
    }
    if (anchor < 0) return { error: 'ไม่พบแถวหัวตาราง ให้ Copy โดยรวมแถวชื่อคอลัมน์มาด้วย (เช่น แถวที่ขึ้นต้นด้วย NO., Stk. No. หรือ เวลา)' };

    // หัวตารางหลายชั้น: ชั้นบน (ช่องแรกว่าง สูงสุด 2 แถว) + แถวหลัก + ชั้นย่อยด้านล่าง (ช่องแรกว่างและเป็นข้อความ)
    const hdr = [anchor];
    for (let i = anchor - 1; i >= 0 && hdr.length < 3; i--) { if (rows[i][0] === '' && rows[i].some(v => v !== '')) hdr.unshift(i); else break; }
    let bottom = anchor;
    const hdrCont = r => r && textRow(r) && (r[0] === '' || (!SUM_RE.test(r[0]) && !isTimeV(r[0]) && !isNumS(r[0]) && r.slice(1).some(v => v !== '' && !isE(v))));
    while (hdrCont(rows[bottom + 1])) hdr.push(++bottom);
    const meta = [].concat.apply([], rows.slice(0, hdr[0])).filter(Boolean);

    const data = []; let summary = null, sIdx = -1;
    for (let i = bottom + 1; i < rows.length; i++) {
      const r = rows[i];
      if (numbered ? isInt(r[0]) : !SUM_RE.test(r[0])) { data.push(r); continue; }
      if (numbered && r[0] === '' && rows.slice(i + 1).some(x => isInt(x[0]))) continue;   // แถวย่อยของตัวอย่างเดียวกัน (เช่น ซ้ำที่ 2)
      if (r[0] !== '') summary = SUM_RE.test(r[0]) ? r : null;
      else if (r.some(isNumS)) summary = r;
      sIdx = i; break;
    }
    // ตารางแบบรายงานสรุป: มีแถว "รวม" แล้วยังมีแถวข้อความต่อท้าย (เช่น % สิ่งปนเปื้อน) = ทุกแถวเป็นข้อมูล ไม่ต้องมีแถวสรุปเฉลี่ยของระบบ
    let report = false;
    if (!numbered && summary && sIdx >= 0) {
      const tail = rows.slice(sIdx + 1).filter(r => r.some(v => v !== ''));
      if (tail.length && tail.every(r => r[0] !== '' && !isTimeV(r[0]) && !isNumS(r[0]))) { data.push(summary); tail.forEach(r => data.push(r)); summary = null; report = true; }
    }

    // ชั้นหัวเรื่องเหนือแถวหลัก: ไม่เอาค่าตัวเลขและป้ายที่ลงท้ายด้วย ":" (เช่น Factor A : 0) มาต่อเป็นชื่อคอลัมน์
    const cellAt = (i, ci) => (i < anchor && (isNumS(rows[i][ci]) || /:$/.test(rows[i][ci])) ? '' : rows[i][ci]);
    // ชั้นกลุ่ม: ชั้นบนที่เซลล์น้อยมาก (เซลล์รวม) เทียบกับชั้นถัดไป เช่น "น้ำหนักอ้อยสด (กก.)" คร่อมหลายคอลัมน์
    const cnt = i => { let n = 0; for (let ci = 1; ci < W; ci++) if (cellAt(i, ci)) n++; return n; };
    let nGrp = 0;
    while (nGrp < 2 && nGrp < hdr.length - 1 && cnt(hdr[nGrp]) >= 1 && cnt(hdr[nGrp]) * 2 <= cnt(hdr[nGrp + 1])) nGrp++;
    const leafRows = hdr.slice(nGrp), grpRows = hdr.slice(0, nGrp);
    const lab = ci => leafRows.map(i => cellAt(i, ci)).filter(Boolean).join(' ');
    const firstLabel = (hdr.map(i => rows[i][0]).filter(Boolean).join(' ') || (numbered ? 'NO.' : 'รายการ')).slice(0, 30);
    // ชื่อกลุ่มของแต่ละคอลัมน์ (เซลล์ที่รวมใน Excel จะมีข้อความแค่เซลล์แรก ให้ลากไปทางขวา)
    // หยุดลากเมื่อ: คอลัมน์ว่างคั่น | ชื่อคอลัมน์ซ้ำกับคอลัมน์นำหน้าที่ไม่มีกลุ่ม (เช่น ทะเบียนรถ ที่ซ้ำเป็นชุด ๆ) | ชื่อซ้ำในกลุ่มเดียวกัน
    const grpOf = [], prefix = {};
    if (nGrp) {
      const cur = [], seenIn = [];
      for (let ci = 1; ci < W; ci++) {
        const leaf = libKey(lab(ci)), hasData = data.some(r => !isE(r[ci]));
        if (!leaf && !hasData) { grpOf[ci] = []; continue; }          // คอลัมน์ว่าง (ไม่ถูกสร้างเป็นฟิลด์) ไม่ตัดกลุ่ม
        const g = [];
        for (let k = 0; k < nGrp; k++) {
          const t = cellAt(grpRows[k], ci);
          if (t) { cur[k] = t; for (let j = k + 1; j < nGrp; j++) cur[j] = ''; seenIn[k] = {}; }
          else if (cur[k] && (prefix[leaf] || (seenIn[k] && seenIn[k][leaf]))) { cur[k] = ''; for (let j = k + 1; j < nGrp; j++) cur[j] = ''; }
          g.push(cur[k] || '');
          if (cur[k] && seenIn[k]) seenIn[k][leaf] = 1;
        }
        const path = []; for (let k = 0; k < nGrp; k++) { if (!g[k]) break; path.push(g[k]); }
        if (!path.length && leaf) prefix[leaf] = 1;
        grpOf[ci] = path;
      }
    }
    const firstTime = !numbered && (looksTime(firstLabel) || (data.length > 0 && data.every(r => isE(r[0]) || isTimeV(r[0]))&& data.some(r => isTimeV(r[0]))));
    // ค่าตั้งต้น: คอลัมน์ที่ทุกแถวเป็นค่าเดียวกัน และมีแถวที่คอลัมน์อื่น (ที่ไม่ใช่ค่าตั้งต้น) เป็น E/ว่างทั้งหมด = แถวที่ยังไม่ได้กรอก
    const cand = {};
    for (let ci = 1; ci < W; ci++) { const v0 = data[0] ? data[0][ci] : ''; if (data.length >= 2 && isNumS(v0) && data.every(r => r[ci] === v0)) cand[ci] = true; }
    const emptyExcept = (r, ci) => r.every((v, j) => j === 0 || j === ci || cand[j] || isE(v));
    const columns = [], seen = {};
    let timeSrc = firstTime ? 0 : -1, skipped = 0;
    for (let ci = 1; ci < W; ci++) {
      const head = lab(ci), all = data.map(r => r[ci]), vals = all.filter(v => !isE(v));
      if (!head && !vals.length) { skipped++; continue; }            // คอลัมน์ว่างคั่นตาราง
      let label = (head || 'คอลัมน์ ' + ci).slice(0, 36);
      const grp = grpOf[ci] || [], gk = grp.join('\u0001') + '\u0002';
      if (seen[gk + label.toLowerCase()]) { let n = 2; while (seen[gk + (label + ' (' + n + ')').toLowerCase()]) n++; label += ' (' + n + ')'; }
      seen[gk + label.toLowerCase()] = 1;
      const time = vals.length ? vals.every(isTimeV) || (looksTime(label) && vals.every(v => !!normTime(v))) : looksTime(label);
      if (time && timeSrc < 0 && vals.length) timeSrc = ci;
      const textual = !time && vals.some(v => !isNumS(v)), sv = summary ? summary[ci] : null;
      // แถวสรุปมีตัวเลข: ช่องที่ว่าง/E = ไม่เฉลี่ย | แถวสรุปยังไม่มีตัวเลข (ตารางเปล่า): ช่องที่เป็น E = ยังเฉลี่ย, ช่องว่าง = ไม่เฉลี่ย
      const sums = summary ? summary.slice(1) : [], avg = !time && !textual && (sums.some(isNumS) ? !isE(sv) || /^#/.test(sv) : !sums.some(v => v !== '') || sv !== '');       // มีแถวสรุปในข้อมูล: คอลัมน์ที่แถวสรุปว่าง = ไม่เฉลี่ย
      let dec = null;
      if (avg) { const md = vals.filter(isNumS).reduce((m, v) => Math.max(m, decOf(v)), 0); dec = sv && isNumS(sv) ? Math.min(6, decOf(sv)) : (md > 0 ? Math.min(6, md) : null); }
      const def = !time && cand[ci] && data.some(r => emptyExcept(r, ci)) ? data[0][ci] : '';
      columns.push({ label, grp, avg, dec, def, text: textual, time });
    }
    if (!columns.length) return { error: 'ไม่พบคอลัมน์ผลวิเคราะห์' };
    if (nGrp && grpRows[0] < anchor && columns.every(c => c.grp.length && c.grp[0] === columns[0].grp[0])) {      // ชั้นบนมีชื่อเดียวคลุมทั้งตาราง = ชื่อเรื่อง
      meta.unshift(columns[0].grp[0]); columns.forEach(c => { c.grp = c.grp.slice(1); });
    }
    const total = columns.length;
    columns.length = Math.min(total, MAX_COLS);
    const times = timeSrc >= 0 ? data.map(r => normTime(r[timeSrc])) : [];
    while (times.length && !times[times.length - 1]) times.pop();
    let sumLabel = ((summary && summary.find(v => SUM_RE.test(v))) || 'เฉลี่ย').slice(0, 30);
    const sumWasTotal = /^(รวม|total|sum)$/i.test(sumLabel) && columns.some(c => c.avg);     // แถวสรุปของระบบคือค่าเฉลี่ย ไม่ใช่ผลรวม
    if (sumWasTotal) sumLabel = 'เฉลี่ย';
    const unitM = meta.map(m => UNIT_RE.exec(m)).filter(Boolean)[0];
    const dateLike = m => /^\d{1,2}[-\/ ][A-Za-z]{3}[-\/ ]\d{2,4}$|^\d{1,4}[-\/]\d{1,2}([-\/]\d{1,4})?$/.test(m);
    const nameHint = meta.filter(m => !UNIT_RE.test(m) && !/^(yes|no|true|false)$/i.test(m) && !isNumS(m) && !dateLike(m)).sort((a, b) => b.length - a.length)[0] || '';
    const ignored = meta.filter(m => m !== nameHint && !(unitM && m === unitM[0]));
    return { firstLabel, firstTime, rowStyle: numbered ? 'number' : 'blank', rowCount: data.length ? Math.min(100, data.length) : 15, noData: !data.length,
      summaryLabel: sumLabel, sumWasTotal, hasSummary: !!summary, columns, times: times.slice(0, 100),
      truncated: total - columns.length, skipped, nameHint: nameHint.slice(0, 60), unit: unitM ? { label: unitM[1], n: +unitM[2] } : null, ignored, headerRows: hdr.length, groups: nGrp, noSummary: report, rowNames: report ? data.map(r => r[0].slice(0, 40)) : [] };
  }
  // </PARSE>
  const D = { templates: [], columns: [], displays: [], categories: [] };
  const AS = { view: 'board', sel: new Set(), selMode: false, hi: '', flash: '' };   // view: 'board' | รหัสหมวด | '__none' | '__all'
  const ED = { id: null, cols: [], units: [], learn: false };
  const IM = { res: null, applied: false };
  const CT = { id: null }, CL = { key: null }, DP = { code: null }, MV = { ids: [] }, DR = { id: null };
  const msg = (el, t, ok) => { el.textContent = t || ''; el.className = t ? (ok ? 'ok' : 'err') : ''; };
  const styleVal = () => document.querySelector('input[name=edStyle]:checked').value;
  const catOf = t => (t.config && t.config.category) || '';
  const catName = id => { const c = D.categories.find(x => x.id === id); return c ? c.name : ''; };
  const tplById = id => D.templates.find(t => t.id === id);
  const tplsIn = v => (v === '__all' ? D.templates : v === '__none' ? D.templates.filter(t => !catOf(t)) : D.templates.filter(t => catOf(t) === v));
  const viewTitle = v => (v === '__all' ? 'ทั้งหมด' : v === '__none' ? 'ไม่มีหมวด' : catName(v));
  const isSpecial = v => v === '__all' || v === '__none';
  const viewCatText = () => (AS.view !== 'board' && !isSpecial(AS.view) ? catName(AS.view) : '');

  // ---------- เข้าสู่ระบบ ----------
  BO.mountTheme($('loginView'), 'float');
  BO.mountTheme(document.querySelector('.who'), 'start');
  function showLogin(m) { $('loginView').hidden = false; $('appView').classList.add('hidden'); $('loginMsg').textContent = m || ''; }
  // เรียก backend พร้อม popup โหลด/บันทึก: หมดเวลาเข้าสู่ระบบ → กลับหน้าล็อกอิน
  async function act(text, fn, ok, opts) {
    try { return await BO.run(text, fn, ok, opts); }
    catch (e) {
      if (e.code === 'AUTH') { document.querySelectorAll('dialog[open]').forEach(d => { if (!d.classList.contains('bo-pop')) d.close(); }); showLogin(e.message); }
      throw e;
    }
  }
  async function load() {
    const r = await API.call('getAdminData');
    D.templates = r.templates; D.columns = r.columns; D.displays = r.displays; D.categories = r.categories || [];
    renderAll();
  }
  function renderAll() { refreshCatList(); renderView(); renderLib(); renderDeps(); }
  async function enter() {
    if (!API.session()) return showLogin();
    try {
      await BO.run('กำลังโหลดข้อมูล…', async () => {
        const p = await API.call('ping'), m = /v(\d+)/.exec(String(p.codeVersion || ''));
        if (!m || +m[1] < NEED_VER) {
          const er = new Error('Apps Script ยังเป็นเวอร์ชัน ' + (p.codeVersion || 'เก่า') + ' (หน้านี้ต้องใช้ v' + NEED_VER + ' ขึ้นไป)\nกรุณา Deploy → Manage deployments → ✎ → New version แล้วรีเฟรชหน้านี้');
          er.code = 'OLD_BACKEND'; throw er;
        }
        await load();
      }, null, { quiet: true });
      $('loginView').hidden = true; $('appView').classList.remove('hidden'); $('whoName').textContent = API.session().user.name;
    } catch (e) { if (e.code !== 'OLD_BACKEND') API.clear(); showLogin(e.message); }
  }
  $('btnLogin').onclick = async () => {
    $('loginMsg').textContent = '';
    try {
      const r = await BO.run('กำลังเข้าสู่ระบบ…', () => API.call('login', { username: $('user').value.trim(), password: $('pass').value }), null, { quiet: true });
      API.setSession({ token: r.token, user: r.user }); $('pass').value = ''; enter();
    } catch (e) { $('loginMsg').textContent = e.message; }
  };
  $('pass').addEventListener('keydown', e => { if (e.key === 'Enter') $('btnLogin').click(); });
  $('btnLogout').onclick = () => { API.clear(); showLogin(); };

  // ---------- แท็บ ----------
  const TABS = ['tpl', 'col', 'dep'];
  function switchTab(name) {
    $('tabs').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.tab === name));
    TABS.forEach(t => { $('pane' + t[0].toUpperCase() + t.slice(1)).hidden = t !== name; });
  }
  $('tabs').querySelectorAll('button').forEach(b => b.onclick = () => switchTab(b.dataset.tab));

  // ---------- ช่องหมวดแบบพิมพ์ได้ (พิมพ์ชื่อหมวด: ตรงกับที่มี = ใช้เดิม / ชื่อใหม่ = สร้างให้อัตโนมัติ) ----------
  function refreshCatList() { $('dlCats').innerHTML = D.categories.map(c => '<option value="' + esc(c.name) + '"></option>').join(''); }
  const lev = (a, b) => {                        // ระยะแก้ไขระหว่างข้อความ (Levenshtein) ใช้จับชื่อหมวดที่พิมพ์ผิดนิดหน่อย
    const p = []; for (let j = 0; j <= b.length; j++) p[j] = j;
    for (let i = 1; i <= a.length; i++) { let prev = p[0]; p[0] = i; for (let j = 1; j <= b.length; j++) { const t = p[j]; p[j] = Math.min(p[j] + 1, p[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = t; } }
    return p[b.length];
  };
  function similarCat(text) {                    // หมวดที่ชื่อ "คล้าย" ที่พิมพ์ (แต่ไม่เหมือนเป๊ะ)
    const x = clean(text).toLowerCase(); if (!x) return null;
    let best = null, bd = 99;
    D.categories.forEach(c => { const y = c.name.toLowerCase(); if (y === x) return; const d = lev(x, y), lim = Math.max(2, Math.floor(Math.max(x.length, y.length) * 0.2)); if (d <= lim && d < bd) { bd = d; best = c; } });
    return best;
  }
  function updHint(inp, hint) {
    const t = clean(inp.value);
    if (!t) { hint.innerHTML = 'ไม่ระบุหมวด'; hint.className = 'chint'; return; }
    if (D.categories.some(c => c.name.toLowerCase() === t.toLowerCase())) { hint.innerHTML = '✓ ใช้หมวดที่มีอยู่'; hint.className = 'chint'; return; }
    const sm = similarCat(t);
    hint.className = 'chint new';
    hint.innerHTML = '✦ จะสร้างหมวดใหม่ "' + esc(t) + '" ให้อัตโนมัติ' + (sm ? ' · พิมพ์ผิดหรือเปล่า? หมายถึง <button type="button" class="sugg" data-n="' + esc(sm.name) + '">' + esc(sm.name) + '</button> ?' : '');
  }
  [['edCat', 'edCatHint'], ['imCat', 'imCatHint']].forEach(p => {
    $(p[0]).addEventListener('input', () => updHint($(p[0]), $(p[1])));
    $(p[1]).addEventListener('click', e => { const b = e.target.closest('.sugg'); if (b) { $(p[0]).value = b.dataset.n; updHint($(p[0]), $(p[1])); } });   // กดชื่อที่แนะนำ = แก้คำผิดทันที
  });
  async function resolveCat(text) {              // คืนรหัสหมวดจากชื่อที่พิมพ์ (สร้างให้ถ้ายังไม่มี) ว่าง = ไม่มีหมวด
    const t = clean(text); if (!t) return '';
    const hit = D.categories.find(c => c.name.toLowerCase() === t.toLowerCase()); if (hit) return hit.id;
    const r = await API.call('saveCategory', { name: t }); D.categories = r.categories; refreshCatList(); return r.id;
  }

  // ---------- มุมมองที่ 1: บอร์ดหมวด ----------
  function renderView() {
    if (AS.view !== 'board' && !isSpecial(AS.view) && !D.categories.some(c => c.id === AS.view)) AS.view = 'board';
    const board = AS.view === 'board';
    $('vBoard').hidden = !board; $('vCat').hidden = board;
    if (board) renderBoard(); else renderCatView();
  }
  function renderBoard() {
    const none = D.templates.filter(t => !catOf(t));
    const tools = () => '<span class="cc-tools"><button type="button" class="cc-btn" data-a="rename" title="แก้ชื่อหมวด (กรณีพิมพ์ผิด)">' + icon('pencil-line') + '<span>แก้ชื่อ</span></button>' +
      '<button type="button" class="cc-btn" data-a="del" title="ลบหมวด">' + icon('trash-2') + '</button></span>';
    const card = (v, name, list, i, sp) => '<div role="button" tabindex="0" class="cat-card' + (sp ? ' sp' : '') + (AS.hi === v ? ' hi' : '') + '" data-v="' + esc(v) + '" style="--i:' + i + '" title="กดเพื่อเปิดดูผลวิเคราะห์ในหมวดนี้">' +
      '<span class="cc-top"><span class="cc-ic">' + icon('folder') + '</span>' + (sp ? '' : tools()) + '<span class="cc-n">' + list.length + '</span></span><b class="cc-name">' + esc(name) + '</b>' +
      '<span class="cc-chips">' + (list.slice(0, 3).map(t => '<span class="chip">' + esc(t.name) + '</span>').join('') + (list.length > 3 ? '<span class="chip more">+' + (list.length - 3) + '</span>' : '') || '<span class="meta">ยังไม่มีผลวิเคราะห์ กดเพื่อเปิดแล้วเพิ่ม</span>') + '</span>' +
      '<span class="cc-go">เปิดดู ' + icon('arrow-right') + '</span></div>';
    let i = 0, html = D.categories.map(c => card(c.id, c.name, tplsIn(c.id), i++, false)).join('');
    if (none.length) html += card('__none', 'ไม่มีหมวด', none, i++, true);
    if (D.templates.length) html += card('__all', 'ทั้งหมด', D.templates, i++, true);
    if (!D.categories.length && !D.templates.length) html = '<div class="card guide"><h3>เริ่มต้นใช้งาน 3 ขั้นตอน</h3><ol><li>พิมพ์ชื่อหมวดในช่องด้านบน เช่น <b>กากอ้อย เค้ก น้ำตาล</b> แล้วกด Enter</li><li>กดที่การ์ดหมวดที่สร้างเพื่อเปิดเข้าไปข้างใน</li><li>กด <b>"+ สร้างผลวิเคราะห์ในหมวดนี้"</b> หรือ <b>"สร้างจากข้อมูลที่วาง"</b> เพื่อเพิ่มตาราง</li></ol></div>';
    $('boardGrid').innerHTML = html;
    const hi = $('boardGrid').querySelector('.hi'); if (hi && hi.scrollIntoView) hi.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  $('boardGrid').addEventListener('click', e => {
    const card = e.target.closest('.cat-card'); if (!card) return;
    const tool = e.target.closest('.cc-btn');
    if (tool) {                                              // ปุ่มบนการ์ด: แก้ชื่อ / ลบ (ไม่เปิดหมวด)
      const c = D.categories.find(x => x.id === card.dataset.v); if (!c) return;
      return tool.dataset.a === 'rename' ? openCat(c) : deleteCat(c);
    }
    openView(card.dataset.v);
  });
  $('boardGrid').addEventListener('keydown', e => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const card = e.target.closest && e.target.closest('.cat-card'); if (!card || e.target.closest('.cc-btn')) return;
    e.preventDefault(); openView(card.dataset.v);
  });
  function openView(v) {
    AS.view = v; AS.sel.clear(); AS.selMode = false; AS.hi = '';
    renderView();
    const el = v === 'board' ? $('vBoard') : $('vCat');
    el.classList.remove('enter'); void el.offsetWidth; el.classList.add('enter');   // เล่นแอนิเมชันเข้าใหม่
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  async function addCategory() {
    const name = clean($('newCatName').value), m = $('addCatMsg');
    if (!name) { m.textContent = 'พิมพ์ชื่อหมวดก่อน แล้วกด Enter หรือกดปุ่ม "+ เพิ่มหมวด"'; m.className = 'addmsg err'; $('newCatName').focus(); return; }
    m.textContent = '';
    try {
      const r = await act('กำลังสร้างหมวด…', () => API.call('saveCategory', { name }), 'สร้างหมวด "' + name + '" แล้ว');
      AS.hi = r.id; $('newCatName').value = ''; await load();
      m.textContent = 'สร้างหมวด "' + name + '" แล้ว · กดที่การ์ดเพื่อเปิดเข้าไปเพิ่มผลวิเคราะห์ · พิมพ์ผิด? กดปุ่ม "แก้ชื่อ" บนการ์ดได้เลย'; m.className = 'addmsg ok';
    } catch (e) { m.textContent = e.message; m.className = 'addmsg err'; }
  }
  $('btnAddCat').onclick = addCategory;
  $('newCatName').addEventListener('input', () => {          // พิมพ์ชื่อคล้ายหมวดที่มีอยู่ → เตือนก่อนสร้างซ้ำ
    const sm = similarCat($('newCatName').value), m = $('addCatMsg');
    if (sm) { m.textContent = 'มีหมวด "' + sm.name + '" อยู่แล้ว ถ้าพิมพ์ผิดให้แก้ชื่อก่อนกดเพิ่ม'; m.className = 'addmsg'; } else if (m.className.indexOf('ok') < 0) { m.textContent = ''; m.className = 'addmsg'; }
  });
  $('newCatName').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); addCategory(); } });
  $('btnNew').onclick = () => openEditor(null, 'new');
  $('btnImport').onclick = () => openImport('');

  // ---------- มุมมองที่ 2: ผลวิเคราะห์ในหมวด ----------
  function tplCard(t, i) {
    const c = t.config || {}, n = Math.max(0, (c.columns || []).length - 1), us = c.units || [];
    const chips = (us.length ? '<span class="chip">' + esc(c.unitLabel || 'หม้อ') + ' ' + us.length + ' หม้อ</span>' : '') +
      t.displays.map(code => { const d = D.displays.find(x => x.code === code); return '<span class="chip">' + esc(d ? (d.dept || d.name) : code) + '</span>'; }).join('');
    const cn = catOf(t) ? catName(catOf(t)) : '';
    const badge = isSpecial(AS.view) ? '<span class="catbadge' + (cn ? '' : ' none') + '">' + esc(cn || 'ไม่มีหมวด') + '</span>' : '';
    return '<article class="card tpl pop' + (t.active ? '' : ' off') + (AS.sel.has(t.id) ? ' sel' : '') + (AS.flash === t.id ? ' flash' : '') + '" draggable="true" data-id="' + esc(t.id) + '" style="--i:' + i + '">' +
      '<div class="tpl-top"><span class="grip" title="ลากไปวางที่หมวดอื่นเพื่อย้าย">' + icon('grip-vertical') + '</span><span class="selbox"><i class="box"></i></span>' +
      '<div class="tpl-h"><b>' + esc(t.name) + '</b><span class="meta">' + esc(t.id) + (t.active ? '' : ' · ปิดใช้งาน') + '</span></div>' + badge + '</div>' +
      '<div class="meta">' + n + ' คอลัมน์ · ' + (c.rowCount || '-') + ' แถว · ' + (c.rowStyle === 'number' ? 'ลำดับอัตโนมัติ' : 'พิมพ์ลำดับเอง') + '</div>' +
      '<div class="chips">' + (chips || '<span class="meta">ยังไม่ได้กำหนดแผนกเริ่มต้น</span>') + '</div>' +
      '<div class="tpl-a"><button class="btn" data-a="edit" type="button">แก้ไข</button><button class="btn" data-a="move" type="button">ย้ายหมวด</button><button class="btn" data-a="copy" type="button">ทำสำเนา</button>' +
      '<button class="btn" data-a="toggle" type="button">' + (t.active ? 'ปิดใช้งาน' : 'เปิดใช้งาน') + '</button></div></article>';
  }
  function updSelBar() { $('selBar').hidden = !AS.selMode; $('selN').textContent = AS.sel.size; $('btnSelMode').textContent = AS.selMode ? 'ออกจากโหมดเลือก' : 'เลือกหลายรายการ'; $('vCat').classList.toggle('selmode', AS.selMode); }
  function renderCatView() {
    const v = AS.view, special = isSpecial(v), list = tplsIn(v);
    $('catTitle').textContent = viewTitle(v); $('catCount').textContent = list.length + ' ผลวิเคราะห์';
    $('catTitle').classList.toggle('editable', !special); $('catTitle').title = special ? '' : 'คลิกเพื่อแก้ชื่อหมวด';
    $('btnRenameCat').hidden = special; $('btnDelCat').hidden = special; $('btnCatPull').hidden = special;
    $('btnCatNew').textContent = special ? '+ สร้างผลวิเคราะห์ใหม่' : '+ สร้างผลวิเคราะห์ในหมวดนี้';
    $('btnSelMode').hidden = !list.length;
    updSelBar();
    const zones = D.categories.filter(c => c.id !== v).map(c => '<span class="rz" data-c="' + esc(c.id) + '">' + esc(c.name) + '</span>').join('') + (v === '__none' ? '' : '<span class="rz" data-c="">ไม่มีหมวด</span>');
    $('rail').innerHTML = list.length && zones ? '<span>ลากการ์ดมาวางที่หมวดอื่นเพื่อย้าย:</span>' + zones : '';
    $('catGrid').innerHTML = list.length ? list.map(tplCard).join('') :
      '<div class="empty-cat"><div class="cc-ic">' + icon('folder') + '</div><b>ยังไม่มีผลวิเคราะห์ใน' + (special ? 'รายการนี้' : 'หมวดนี้') + '</b><div class="btns"><button class="btn go" data-e="new" type="button">+ สร้างผลวิเคราะห์</button>' +
      '<button class="btn" data-e="import" type="button">สร้างจากข้อมูลที่วาง</button>' + (special ? '' : '<button class="btn" data-e="pull" type="button">ดึงที่มีอยู่เข้าหมวดนี้</button>') + '</div></div>';
    AS.flash = '';
  }
  $('btnBack').onclick = () => openView('board');
  $('btnCatNew').onclick = () => openEditor(null, 'new', { catText: viewCatText() });
  $('btnCatImport').onclick = () => openImport(viewCatText());
  $('btnCatPull').onclick = () => openPull();
  $('catTitle').onclick = () => { if (!isSpecial(AS.view)) $('btnRenameCat').onclick(); };
  $('btnRenameCat').onclick = () => { const c = D.categories.find(x => x.id === AS.view); if (c) openCat(c); };
  async function deleteCat(c) {
    const n = tplsIn(c.id).length;
    if (!(await BO.confirm('ลบหมวด "' + c.name + '" ?' + (n ? '\nผลวิเคราะห์ ' + n + ' รายการในหมวดนี้จะกลายเป็น "ไม่มีหมวด" (ข้อมูลไม่หาย)' : ''), { title: 'ลบหมวด', ok: 'ลบหมวด', danger: true }))) return;
    const here = AS.view === c.id;
    try { await act('กำลังลบหมวด…', () => API.call('deleteCategory', { id: c.id }), 'ลบหมวดแล้ว'); await load(); if (here) openView('board'); } catch (e) { /* popup แจ้งแล้ว */ }
  }
  $('btnDelCat').onclick = () => { const c = D.categories.find(x => x.id === AS.view); if (c) return deleteCat(c); };

  // เลือกหลายรายการ
  $('btnSelMode').onclick = () => { AS.selMode = !AS.selMode; if (!AS.selMode) { AS.sel.clear(); $('catGrid').querySelectorAll('.tpl.sel').forEach(c => c.classList.remove('sel')); } updSelBar(); };
  $('btnSelCancel').onclick = () => { AS.selMode = false; AS.sel.clear(); $('catGrid').querySelectorAll('.tpl.sel').forEach(c => c.classList.remove('sel')); updSelBar(); };
  $('btnSelAll').onclick = () => { tplsIn(AS.view).forEach(t => AS.sel.add(t.id)); $('catGrid').querySelectorAll('.tpl').forEach(c => c.classList.add('sel')); updSelBar(); };
  $('btnSelMove').onclick = async () => {
    if (!AS.sel.size) { await BO.confirm('ยังไม่ได้เลือกผลวิเคราะห์\nกดที่การ์ดเพื่อเลือก แล้วค่อยกดย้าย', { title: 'ยังไม่ได้เลือก', ok: 'ตกลง', cancel: 'ปิด' }); return; }
    openMove(Array.from(AS.sel));
  };
  $('catGrid').addEventListener('click', async e => {
    const em = e.target.closest('[data-e]');                    // ปุ่มในหน้าว่าง
    if (em) { if (em.dataset.e === 'new') return $('btnCatNew').click(); if (em.dataset.e === 'import') return $('btnCatImport').click(); return openPull(); }
    const card = e.target.closest('.tpl'); if (!card) return;
    const id = card.dataset.id;
    if (AS.selMode) { if (AS.sel.has(id)) AS.sel.delete(id); else AS.sel.add(id); card.classList.toggle('sel', AS.sel.has(id)); updSelBar(); return; }
    const b = e.target.closest('button[data-a]'), t = tplById(id); if (!b || !t) return;
    if (b.dataset.a === 'edit') return openEditor(t, 'edit');
    if (b.dataset.a === 'copy') return openEditor(t, 'copy');
    if (b.dataset.a === 'move') return openMove([id]);
    try { await act('กำลังบันทึก…', () => API.call('setTemplateActive', { id: t.id, active: !t.active }), t.active ? 'ปิดใช้งานแล้ว' : 'เปิดใช้งานแล้ว'); await load(); } catch (er) { /* popup แจ้งแล้ว */ }
  });

  // ลากการ์ดไปวางที่หมวดอื่น (แถบ "ลากการ์ดมาวาง")
  $('catGrid').addEventListener('dragstart', e => {
    const card = e.target.closest && e.target.closest('.tpl'); if (!card || AS.selMode) return;
    DR.id = card.dataset.id; card.classList.add('drag'); $('rail').classList.add('on');
    try { e.dataTransfer.setData('text/plain', DR.id); e.dataTransfer.effectAllowed = 'move'; } catch (x) { /* ไม่เป็นไร */ }
  });
  $('catGrid').addEventListener('dragend', () => {
    DR.id = null; $('rail').classList.remove('on');
    $('catGrid').querySelectorAll('.drag').forEach(c => c.classList.remove('drag')); $('rail').querySelectorAll('.over').forEach(z => z.classList.remove('over'));
  });
  $('rail').addEventListener('dragover', e => { const z = e.target.closest('.rz'); if (z) { e.preventDefault(); z.classList.add('over'); } });
  $('rail').addEventListener('dragleave', e => { const z = e.target.closest('.rz'); if (z) z.classList.remove('over'); });
  $('rail').addEventListener('drop', e => {
    const z = e.target.closest('.rz'); if (!z || !DR.id) return;
    e.preventDefault(); const ids = [DR.id]; DR.id = null; $('rail').classList.remove('on'); moveIds(ids, z.dataset.c);
  });

  // ---------- ย้ายหมวด / ดึงเข้าหมวด ----------
  async function moveIds(ids, catId, newName) {
    try {
      await act('กำลังย้ายผลวิเคราะห์…', async () => {
        const dest = newName ? await resolveCat(newName) : catId;
        return API.call('moveTemplates', { ids, category: dest });
      }, r => 'ย้าย ' + r.moved + ' รายการแล้ว');
      AS.sel.clear(); AS.selMode = false; await load();
    } catch (e) { /* popup แจ้งแล้ว */ }
  }
  function openMove(ids) {
    MV.ids = ids;
    const cur = {}; ids.forEach(id => { cur[catOf(tplById(id) || { config: {} })] = 1; });
    const same = Object.keys(cur).length === 1 ? Object.keys(cur)[0] : null;
    $('mvInfo').textContent = ids.length === 1 ? 'ย้าย "' + (tplById(ids[0]) || {}).name + '" ไปยังหมวด (กดที่หมวดปลายทาง)' : 'ย้าย ' + ids.length + ' รายการไปยังหมวด (กดที่หมวดปลายทาง)';
    const btn = (v, name, n) => '<button type="button" class="mvb' + (same === v ? ' cur' : '') + '" data-c="' + esc(v) + '">' + icon('folder') + '<span>' + esc(name) + '</span>' + (same === v ? '<em>หมวดปัจจุบัน</em>' : '') + '<i>' + n + '</i></button>';
    $('mvList').innerHTML = D.categories.map(c => btn(c.id, c.name, tplsIn(c.id).length)).join('') + btn('', 'ไม่มีหมวด', tplsIn('__none').length);
    $('mvNew').value = ''; msg($('mvMsg'), ''); $('dlgMove').showModal();
  }
  $('mvList').addEventListener('click', e => { const b = e.target.closest('.mvb'); if (!b || b.classList.contains('cur')) return; $('dlgMove').close(); moveIds(MV.ids, b.dataset.c); });
  const mvNew = () => {
    const n = clean($('mvNew').value);
    if (!n) { msg($('mvMsg'), 'พิมพ์ชื่อหมวดใหม่ก่อน', false); $('mvNew').focus(); return; }
    $('dlgMove').close(); moveIds(MV.ids, '', n);
  };
  $('btnMvNew').onclick = mvNew;
  $('mvNew').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); mvNew(); } });
  function openPull() {
    const others = D.templates.filter(t => catOf(t) !== AS.view), groups = {};
    others.forEach(t => { (groups[catOf(t)] = groups[catOf(t)] || []).push(t); });
    const keys = D.categories.map(c => c.id).concat(['']).filter(k => groups[k]);
    $('plTitle').textContent = 'ดึงผลวิเคราะห์เข้าหมวด "' + viewTitle(AS.view) + '"';
    $('plList').innerHTML = keys.length ? keys.map(k => '<div class="pl-g">' + esc(k ? catName(k) : 'ไม่มีหมวด') + '</div>' +
      groups[k].map(t => '<label><input type="checkbox" value="' + esc(t.id) + '"> ' + esc(t.name) + '</label>').join('')).join('') : '<div class="hint">ไม่มีผลวิเคราะห์ในหมวดอื่นให้ดึงเข้ามา</div>';
    msg($('plMsg'), ''); $('dlgPull').showModal();
  }
  $('btnPull').onclick = () => {
    const ids = [].map.call($('plList').querySelectorAll('input:checked'), x => x.value);
    if (!ids.length) return msg($('plMsg'), 'ติ๊กเลือกผลวิเคราะห์ที่ต้องการย้ายเข้ามาก่อน', false);
    $('dlgPull').close(); moveIds(ids, AS.view);
  };

  // ---------- เปลี่ยนชื่อหมวด ----------
  function openCat(c) {
    CT.id = c.id; $('ctTitle').textContent = 'เปลี่ยนชื่อหมวด'; $('ctName').value = c.name; msg($('ctMsg'), '');
    $('dlgCat').showModal(); setTimeout(() => $('ctName').focus(), 50);
  }
  $('btnSaveCat').onclick = async () => {
    const name = clean($('ctName').value), oldId = CT.id, cur = D.categories.find(c => c.id === oldId);
    if (!name) { msg($('ctMsg'), 'พิมพ์ชื่อหมวดก่อน', false); $('ctName').focus(); return; }
    if (cur && cur.name === name) { $('dlgCat').close(); return; }
    const dup = D.categories.find(c => c.id !== oldId && c.name.toLowerCase() === name.toLowerCase());
    try {
      if (dup) {                                              // ชื่อตรงกับหมวดอื่น = เสนอรวมหมวด
        const ids = tplsIn(oldId).map(t => t.id), here = AS.view === oldId;
        $('dlgCat').close();
        if (!(await BO.confirm('มีหมวด "' + dup.name + '" อยู่แล้ว\nรวมผลวิเคราะห์ ' + ids.length + ' รายการจาก "' + (cur ? cur.name : '') + '" เข้าหมวดนั้น แล้วลบหมวดที่พิมพ์ผิดนี้ใช่ไหม?', { title: 'รวมหมวด', ok: 'รวมหมวด' }))) return;
        await act('กำลังรวมหมวด…', async () => { if (ids.length) await API.call('moveTemplates', { ids, category: dup.id }); return API.call('deleteCategory', { id: oldId }); }, 'รวมหมวดแล้ว');
        await load(); if (here) openView(dup.id);
        return;
      }
      await act('กำลังบันทึกชื่อหมวด…', () => API.call('saveCategory', { id: oldId, name }), 'แก้ชื่อหมวดแล้ว'); await load(); $('dlgCat').close();
    } catch (e) { /* popup แจ้งแล้ว */ }
  };
  $('ctName').addEventListener('keydown', e => { if (e.key === 'Enter') $('btnSaveCat').click(); });

  // ---------- ตัวแก้ไขผลวิเคราะห์ ----------
  // mode: 'new' | 'edit' | 'copy' | 'import' (import = โครงที่ระบบอ่านได้จากข้อมูลที่วาง ให้ตรวจก่อนบันทึก) / pre.catText = ชื่อหมวดตั้งต้น
  function openEditor(t, mode, pre) {
    const c = t ? (t.config || {}) : {}, isEdit = mode === 'edit';
    ED.id = isEdit ? t.id : null; ED.learn = mode === 'import';
    $('edTitle').textContent = isEdit ? 'แก้ไขผลวิเคราะห์' : mode === 'copy' ? 'ทำสำเนาผลวิเคราะห์' : mode === 'import' ? 'ตรวจสอบก่อนสร้าง (อ่านจากข้อมูลที่วาง)' : 'สร้างผลวิเคราะห์ใหม่';
    $('edName').value = t ? t.name + (mode === 'copy' ? ' (สำเนา)' : '') : '';
    $('edCat').value = pre && pre.catText != null ? pre.catText : catName(catOf(t || { config: {} })); updHint($('edCat'), $('edCatHint'));
    $('edCode').value = ''; $('edCode').disabled = isEdit; $('edCode').placeholder = isEdit ? ED.id : 'สร้างอัตโนมัติ';
    $('edActive').checked = t ? t.active : true;
    const style = t ? (c.rowStyle === 'number' ? 'number' : 'blank') : 'number';   // แม่แบบเดิมที่ไม่ระบุ rowStyle = พิมพ์ลำดับเอง
    document.querySelector('input[name=edStyle][value=' + style + ']').checked = true;
    const cols = c.columns || [];
    $('edFirstLabel').value = cols[0] ? cols[0].label : 'NO.';
    ED.cols = cols.slice(1).map(x => ({ key: x.key, label: x.label, grp: Array.isArray(x.grp) ? x.grp.slice() : [], type: x.type, dec: x.dec == null ? null : x.dec, avg: x.avg !== false, def: x.def == null ? '' : String(x.def), lim: limOf(c, x.key) }));
    ED.firstType = cols[0] && cols[0].type;
    $('edTimes').value = (c.times || []).map(v => v || '-').join(', ');
    $('edNoSum').checked = !!c.noSummary; $('edRowNames').value = (c.rowNames || []).join('\n');
    const al = c.alert || {}; $('edAlertOn').checked = !!al.on; $('edAlertMail').value = (al.emails || []).join(', '); $('edAlertNote').value = al.note || '';
    $('edPaste').value = ''; ED.paste = null; $('edPasteInfo').innerHTML = ''; $('edPasteActs').hidden = true;
    $('edRows').value = c.rowCount || 15;
    $('edSumLabel').value = (c.summaryLabels && c.summaryLabels[0]) || 'เฉลี่ย';
    ED.units = (c.units || []).map(u => ({ key: isEdit ? u.key : undefined, label: u.label }));
    $('edUnitsOn').checked = ED.units.length > 0;
    $('edUnitLabel').value = c.unitLabel || 'หม้อ';
    const sel = isEdit ? t.displays : [];
    $('edDisplays').innerHTML = D.displays.filter(d => d.active).map(d => '<label><input type="checkbox" value="' + esc(d.code) + '"' + (sel.indexOf(d.code) >= 0 ? ' checked' : '') + '> ' + esc(d.dept || d.name) + '</label>').join('') ||
      '<span class="hint">ยังไม่มีแผนกในระบบ (เพิ่มในแท็บ "แผนก")</span>';
    msg($('edMsg'), ''); $('btnSaveTpl').disabled = false;
    renderCols(); renderUnits(); renderLibSelect();
    $('dlgTpl').showModal();
  }

  const kindOf = c => (isTimeCol(c) ? 'time' : c.avg ? 'avg' : 'noavg');
  function renderCols() {
    $('edCols').innerHTML = ED.cols.length ? ED.cols.map((c, i) =>
      '<div class="crow" data-i="' + i + '"><span class="grip">' + (i + 1) + '</span>' +
      '<input class="c-label" type="text" maxlength="40" value="' + esc(c.label) + '" placeholder="ชื่อคอลัมน์">' +
      '<input class="c-grp" type="text" maxlength="130" value="' + esc((c.grp || []).join(' | ')) + '" placeholder="ไม่มี" title="กลุ่มหัวตารางที่คร่อมหลายคอลัมน์ (คอลัมน์ติดกันที่ชื่อกลุ่มเหมือนกันจะรวมเป็นหัวเดียว) ถ้ามี 2 ชั้นให้คั่นด้วย |">' +
      '<input class="c-decv" type="number" min="0" max="6" step="1" value="' + (c.dec == null ? '' : c.dec) + '" placeholder="อัตโนมัติ"' + (isTimeCol(c) ? ' disabled' : '') + '>' +
      '<input class="c-defv" type="text" maxlength="20" value="' + esc(c.def || '') + '" placeholder="ไม่มี">' +
      '<input class="c-max" type="text" inputmode="decimal" maxlength="12" value="' + esc(c.lim && c.lim.max != null ? c.lim.max : '') + '" placeholder="–">' +
      '<input class="c-min" type="text" inputmode="decimal" maxlength="12" value="' + esc(c.lim && c.lim.min != null ? c.lim.min : '') + '" placeholder="–">' +
      '<select class="c-kind" title="ชนิดช่อง">' + [['avg', 'เฉลี่ย'], ['noavg', 'ไม่เฉลี่ย'], ['time', 'เวลา']].map(k => '<option value="' + k[0] + '"' + (k[0] === kindOf(c) ? ' selected' : '') + '>' + k[1] + '</option>').join('') + '</select>' +
      '<span class="acts"><button class="ib" data-a="up" type="button" title="เลื่อนขึ้น">' + icon('arrow-up') + '</button><button class="ib" data-a="down" type="button" title="เลื่อนลง">' + icon('arrow-down') + '</button>' +
      '<button class="ib" data-a="del" type="button" title="เอาออก">' + icon('x') + '</button></span></div>').join('')
      : '<div class="hint">ยังไม่มีคอลัมน์ เลือกจากคลังหรือสร้างใหม่ด้านล่าง</div>';
    renderPreview();
  }
  $('edCols').addEventListener('input', e => {
    const row = e.target.closest('.crow'); if (!row) return;
    const c = ED.cols[+row.dataset.i], t = e.target;
    if (t.classList.contains('c-label')) { c.label = t.value; row.querySelector('.c-kind').value = kindOf(c); row.querySelector('.c-decv').disabled = isTimeCol(c); }
    else if (t.classList.contains('c-grp')) c.grp = t.value.split('|').map(clean).filter(Boolean).slice(0, 2);
    else if (t.classList.contains('c-max') || t.classList.contains('c-min')) { c.lim = c.lim || {}; c.lim[t.classList.contains('c-max') ? 'max' : 'min'] = t.value.trim(); }
    else if (t.classList.contains('c-decv')) c.dec = t.value === '' ? null : +t.value;
    else if (t.classList.contains('c-defv')) c.def = t.value;
    else if (t.classList.contains('c-kind')) { c.type = t.value === 'time' ? 'time' : 'num'; c.avg = t.value === 'avg'; row.querySelector('.c-decv').disabled = t.value === 'time'; }
    renderPreview();
  });
  $('edCols').addEventListener('click', e => {
    const b = e.target.closest('button[data-a]'), row = e.target.closest('.crow'); if (!b || !row) return;
    const i = +row.dataset.i;
    if (b.dataset.a === 'del') ED.cols.splice(i, 1);
    else if (b.dataset.a === 'up' && i > 0) ED.cols.splice(i - 1, 0, ED.cols.splice(i, 1)[0]);
    else if (b.dataset.a === 'down' && i < ED.cols.length - 1) ED.cols.splice(i + 1, 0, ED.cols.splice(i, 1)[0]);
    renderCols(); renderLibSelect();
  });
  function renderLibSelect() {
    const used = {}; ED.cols.forEach(c => { used[c.key] = 1; });
    const av = D.columns.filter(c => !used[c.key]);
    $('edLib').innerHTML = av.length ? av.map(c => '<option value="' + esc(c.key) + '">' + esc(c.label) + '</option>').join('') : '<option value="">(ใช้ครบทุกคอลัมน์ในคลังแล้ว)</option>';
    $('btnAddLib').disabled = !av.length;
  }
  $('btnAddLib').onclick = () => {
    const c = D.columns.find(x => x.key === $('edLib').value); if (!c) return;
    ED.cols.push({ key: c.key, label: c.label, dec: c.dec, avg: c.avg, def: '' }); renderCols(); renderLibSelect();
  };
  $('btnNewCol').onclick = async () => {
    const label = $('ncLabel').value.trim();
    if (!label) return msg($('edMsg'), 'ใส่ชื่อคอลัมน์ใหม่ก่อน', false);
    try {
      const r = await act('กำลังบันทึกคอลัมน์…', () => API.call('saveColumn', { label, dec: $('ncDec').value === '' ? null : +$('ncDec').value, avg: $('ncAvg').checked }), 'เพิ่มในคลังแล้ว');
      D.columns.push(r.column); ED.cols.push({ key: r.column.key, label: r.column.label, dec: r.column.dec, avg: r.column.avg, def: '' });
      $('ncLabel').value = ''; $('ncDec').value = ''; $('ncAvg').checked = true;
      renderCols(); renderLibSelect(); renderLib(); msg($('edMsg'), '');
    } catch (e) { /* popup แจ้งแล้ว */ }
  };

  // ---------- หม้อ ----------
  function renderUnits() {
    $('unitBox').hidden = !$('edUnitsOn').checked;
    $('edUnits').innerHTML = ED.units.map((u, i) => '<div class="urow" data-i="' + i + '"><input class="u-label" type="text" maxlength="40" value="' + esc(u.label) + '" placeholder="ชื่อหม้อ">' +
      '<button class="ib" data-a="del" type="button" title="ลบหม้อ">' + icon('x') + '</button></div>').join('');
  }
  function genUnits(n) {
    const pre = $('edUnitLabel').value.trim() || 'หม้อ';
    for (let i = 1; i <= n; i++) { const l = pre + ' ' + i; if (!ED.units.some(u => u.label === l)) ED.units.push({ label: l }); }
  }
  $('edUnitsOn').onchange = () => { if ($('edUnitsOn').checked && !ED.units.length) genUnits(3); renderUnits(); };
  $('btnGenUnits').onclick = () => { genUnits(Math.max(1, Math.min(40, +$('edUnitCount').value || 1))); renderUnits(); };
  $('btnAddUnit').onclick = () => { ED.units.push({ label: '' }); renderUnits(); const l = $('edUnits').querySelectorAll('.u-label'); if (l.length) l[l.length - 1].focus(); };
  $('edUnits').addEventListener('input', e => { const r = e.target.closest('.urow'); if (r) ED.units[+r.dataset.i].label = e.target.value; });
  $('edUnits').addEventListener('click', async e => {
    const b = e.target.closest('button[data-a="del"]'), r = e.target.closest('.urow'); if (!b || !r) return;
    const u = ED.units[+r.dataset.i];
    if (u.key && !(await BO.confirm('ลบ "' + u.label + '" ? ข้อมูลของหม้อนี้จะไม่แสดงบนจออีก', { title: 'ลบหม้อ', ok: 'ลบ', danger: true }))) return;
    ED.units.splice(+r.dataset.i, 1); renderUnits();
  });

  // ---------- ตัวอย่างตาราง ----------
  const firstIsTime = () => styleVal() === 'blank' && isTimeCol({ type: looksTime($('edFirstLabel').value) ? ED.firstType : undefined, label: $('edFirstLabel').value });
  const readTimes = () => { const s = $('edTimes').value.trim(); return s ? s.split(/[,;\n\t]+|\s{1,}(?=\d|-)/).map(x => x.trim()).filter(Boolean) : []; };
  function renderPreview() {
    const num = styleVal() === 'number', head = [$('edFirstLabel').value.trim() || (num ? 'NO.' : 'Stk. No.')].concat(ED.cols.map(c => c.label || '…'));
    const times = readTimes().map(normTime), n = Math.max(3, Math.min(6, times.length));
    const row = i => '<tr>' + head.map((_, j) => {
      const t = j === 0 ? firstIsTime() : isTimeCol(ED.cols[j - 1]);
      return '<td>' + (t ? times[i - 1] || '--:--' : j === 0 ? (num ? i : '') : esc(ED.cols[j - 1].def || '')) + '</td>';
    }).join('') + '</tr>';
    const pcols = [{ label: head[0] }].concat(ED.cols.map(c => ({ label: c.label || '…', grp: c.grp })));
    $('edPreview').innerHTML = theadHtml(pcols) + '<tbody>' + Array.from({ length: n }, (_, i) => row(i + 1)).join('') + '</tbody>' +
      '<tfoot><tr><td>' + esc($('edSumLabel').value.trim() || 'เฉลี่ย') + '</td>' + ED.cols.map(c => '<td>' + (c.avg && !isTimeCol(c) ? '' : '–') + '</td>').join('') + '</tr></tfoot>';
  }
  $('edTimes').addEventListener('input', renderPreview);

  // ---------- วางตารางในตัวแก้ไข → สร้างช่องอัตโนมัติ ----------
  $('edPaste').addEventListener('input', () => {
    const has = !!$('edPaste').value.trim(), r = has ? parseSheet($('edPaste').value) : null;
    ED.paste = r && !r.error ? r : null;
    $('edPasteInfo').innerHTML = !has ? '' : r.error ? '<div class="err">' + esc(r.error) + '</div>' : readSummary(r);
    $('edPasteActs').hidden = !ED.paste;
  });
  function applyPaste(replace) {
    const r = ED.paste; if (!r) return;
    const found = toColumns(r, replace ? ED.cols : []);
    if (replace) {
      ED.cols = found;
      document.querySelector('input[name=edStyle][value=' + r.rowStyle + ']').checked = true;
      $('edFirstLabel').value = r.firstLabel; ED.firstType = r.firstTime ? 'time' : undefined;
      $('edRows').value = r.rowCount; $('edSumLabel').value = r.summaryLabel;
      $('edNoSum').checked = !!r.noSummary; $('edRowNames').value = (r.rowNames || []).join('\n');
      $('edTimes').value = r.times.map(v => v || '-').join(', ');
    } else {
      const have = {}; ED.cols.forEach(c => { have[gkey(c) + '#' + libNorm(c.label)] = 1; });
      ED.cols = ED.cols.concat(found.filter(c => !have[gkey(c) + '#' + libNorm(c.label)]));
      if (!$('edTimes').value.trim() && r.times.length) $('edTimes').value = r.times.map(v => v || '-').join(', ');
    }
    ED.cols.length = Math.min(ED.cols.length, 40); ED.learn = true;
    $('edPaste').value = ''; ED.paste = null; $('edPasteActs').hidden = true;
    $('edPasteInfo').innerHTML = '<div class="ok">สร้างช่องแล้ว ตรวจชื่อ/ชนิดในรายการด้านล่าง แล้วกดบันทึก</div>';
    renderCols(); renderLibSelect();
  }
  $('btnPasteReplace').onclick = () => applyPaste(true);
  $('btnPasteAdd').onclick = () => applyPaste(false);
  ['edFirstLabel', 'edSumLabel'].forEach(id => $(id).addEventListener('input', renderPreview));
  document.querySelectorAll('input[name=edStyle]').forEach(r => r.addEventListener('change', () => {
    const l = $('edFirstLabel').value.trim();
    if (!l || l === 'NO.' || l === 'Stk. No.') $('edFirstLabel').value = styleVal() === 'number' ? 'NO.' : 'Stk. No.';
    renderPreview();
  }));

  // ---------- บันทึกผลวิเคราะห์ ----------
  // เกณฑ์ที่เก็บเป็นช่วงปกติ [min,max] (±1e15 = ไม่กำหนดด้านนั้น)
  function limOf(c, key) {
    const l = c.limits && c.limits[key] && c.limits[key].ok; if (!l) return { min: '', max: '' };
    return { min: l[0] > -1e14 ? String(l[0]) : '', max: l[1] < 1e14 ? String(l[1]) : '' };
  }
  function collect() {
    const on = $('edUnitsOn').checked;
    const p = {
      id: ED.id || undefined, code: $('edCode').value.trim() || undefined, name: $('edName').value.trim(), active: $('edActive').checked,
      rowStyle: styleVal(), firstLabel: $('edFirstLabel').value.trim(),
      firstType: firstIsTime() ? 'time' : looksTime($('edFirstLabel').value) ? 'num' : undefined,
      times: readTimes().map(normTime),
      columns: ED.cols.map(c => ({ key: c.key, label: (c.label || '').trim(), grp: (c.grp || []).map(clean).filter(Boolean).slice(0, 2), lim: { min: c.lim ? c.lim.min : '', max: c.lim ? c.lim.max : '' }, type: isTimeCol(c) ? 'time' : looksTime(c.label) ? 'num' : undefined, dec: isTimeCol(c) ? null : c.dec, avg: c.avg && !isTimeCol(c), def: isTimeCol(c) ? '' : (c.def || '').trim() })),
      rowCount: +$('edRows').value, summaryLabel: $('edSumLabel').value.trim(),
      noSummary: $('edNoSum').checked, rowNames: $('edRowNames').value.split('\n').map(x => x.trim()),
      alert: { on: $('edAlertOn').checked, emails: $('edAlertMail').value.trim(), note: $('edAlertNote').value.trim() },
      unitLabel: on ? $('edUnitLabel').value.trim() : '',
      units: on ? ED.units.filter(u => u.label.trim()).map(u => ({ key: u.key, label: u.label.trim() })) : [],
      displays: [].map.call($('edDisplays').querySelectorAll('input:checked'), x => x.value)
    };
    if (ED.learn) p.learnColumns = true;
    return p;
  }
  async function save(confirmReset) {
    const p = collect(), catText = $('edCat').value, isNew = !ED.id;
    const bad = readTimes().filter(v => v !== '-' && !normTime(v));
    if (bad.length) return msg($('edMsg'), 'รอบเวลาไม่ถูกต้อง: ' + bad.join(', ') + ' (ใช้รูปแบบ 07:00)', false);
    if (confirmReset) p.confirmReset = true;
    try {
      const r = await act('กำลังบันทึกผลวิเคราะห์…', async () => { p.category = await resolveCat(catText); return API.call('saveTemplate', p); }, 'บันทึกผลวิเคราะห์แล้ว', { quiet: ['NEED_CONFIRM'] });
      if (isNew) AS.flash = r.id;
      await load(); $('dlgTpl').close();
      if (isNew) openView(p.category || '__none');       // สร้างใหม่: พาไปดูในหมวดที่เก็บ ให้เห็นการ์ดเด้งขึ้นมา
    } catch (e) {
      if (e.code === 'NEED_CONFIRM' && await BO.confirm(e.message, { title: 'ล้างข้อมูลเดิมของตารางนี้?', ok: 'ล้างและบันทึก', danger: true })) return save(true);
    }
  }
  $('btnSaveTpl').onclick = () => save(false);

  // ---------- สร้างจากข้อมูลที่วาง ----------
  function openImport(catText) {
    $('imName').value = ''; $('imPaste').value = ''; $('imResult').innerHTML = ''; msg($('imMsg'), '');
    $('imCat').value = catText || ''; updHint($('imCat'), $('imCatHint'));
    $('imUnitOn').checked = false; $('imUnitLabel').value = 'หม้อ'; $('imUnitCount').value = 3; IM.res = null; IM.applied = false;
    $('dlgImp').showModal(); setTimeout(() => $('imName').focus(), 50);
  }
  function readSummary(r) {
    const bd = c => '<div class="badge-r">' + (c.time ? '<span class="bdg k">เวลา</span>' : c.text ? '<span class="bdg">ข้อความ</span>' : c.avg ? '<span class="bdg k">เฉลี่ย' + (c.dec != null ? ' · ทศนิยม ' + c.dec : '') + '</span>' : '<span class="bdg">ไม่เฉลี่ย</span>') + (c.def ? '<span class="bdg k">ตั้งต้น ' + esc(c.def) + '</span>' : '') + '</div>';
    const notes = [];
    if (r.truncated) notes.push('เกิน 40 คอลัมน์ ตัดออก ' + r.truncated + ' คอลัมน์ท้าย (ควรแบ่ง Copy เป็นหลายตาราง)');
    if (r.noData) notes.push('วางมาเฉพาะหัวตาราง จึงตั้ง ' + r.rowCount + ' แถว (แก้ได้)');
    if (r.sumWasTotal) notes.push('แถว "รวม" ใน Excel เป็นผลรวม แต่แถวสรุปของระบบคำนวณเป็นค่าเฉลี่ย จึงตั้งชื่อแถวเป็น "เฉลี่ย"');
    if (r.groups) notes.push('พบหัวตารางหลายชั้น แยกชื่อกลุ่มให้แล้ว ตรวจในตัวอย่างด้านบน แก้กลุ่มได้ในรายการคอลัมน์');
    if (r.unit) notes.push('พบ "' + r.unit.label + ' ' + r.unit.n + '" ที่แถวหัวเรื่อง');
    if (r.ignored.length) notes.push('ข้ามค่าที่ไม่ใช่โครงตาราง: ' + r.ignored.join(' · ').slice(0, 200));
    return '<div class="imsum">อ่านได้ <b>' + r.columns.length + '</b> คอลัมน์ผลวิเคราะห์ · <b>' + r.rowCount + '</b> แถว · คอลัมน์แรก "' + esc(r.firstLabel) + '" (' + (r.firstTime ? 'เวลา' : r.rowStyle === 'number' ? 'ลำดับอัตโนมัติ' : 'ผู้กรอกพิมพ์เอง') + ')' +
      ' · แถวสรุป "' + esc(r.summaryLabel) + '"' + (r.hasSummary ? '' : ' (ไม่พบในข้อมูล ใช้ค่าเริ่มต้น)') + (r.times.length ? ' · รอบเวลา ' + esc(r.times.filter(Boolean).slice(0, 8).join(', ')) + (r.times.filter(Boolean).length > 8 ? ' …' : '') : '') + '</div>' +
      '<div class="tablewrap" style="margin-top:10px"><table class="prev">' + theadHtml([{ label: r.firstLabel }].concat(r.columns)) + '<tbody><tr class="badges"><td></td>' + r.columns.map(c => '<td>' + bd(c) + '</td>').join('') + '</tr></tbody></table></div>' +
      (notes.length ? '<div class="imnote">' + notes.map(esc).join('<br>') + '</div>' : '');
  }
  function renderImp(r) {
    if (r.error) { $('imResult').innerHTML = $('imPaste').value.trim() ? '<div class="err">' + esc(r.error) + '</div>' : ''; return; }
    $('imResult').innerHTML = readSummary(r);
  }
  $('imPaste').addEventListener('input', () => {
    const r = parseSheet($('imPaste').value); IM.res = r.error ? null : r;
    if (IM.res && !IM.applied) {     // เติมค่าที่เดาได้จากหัวเรื่อง ครั้งแรกที่อ่านสำเร็จ (ผู้ใช้แก้ทับได้)
      IM.applied = true;
      if (!$('imName').value.trim() && r.nameHint) $('imName').value = r.nameHint;
      if (r.unit) { $('imUnitOn').checked = true; $('imUnitLabel').value = r.unit.label; $('imUnitCount').value = Math.max(1, r.unit.n); }
    }
    renderImp(r); if (IM.res) msg($('imMsg'), '');
  });
  // เทียบชื่อคอลัมน์กับคลัง (ไม่สนช่องว่าง/จุดท้าย/ตัวพิมพ์) ถ้าตรงใช้คอลัมน์เดิมในคลัง ถ้าไม่ตรงสร้างรหัสใหม่ (ระบบจะจำเข้าคลังตอนบันทึก)
  const gkey = c => (c.grp || []).map(libNorm).join('|');
  const libNorm = s => clean(s).toLowerCase().replace(/\s*\.$/, '');
  // ชื่อตรงกับคอลัมน์เดิมของตาราง (current) หรือคลัง = ใช้รหัสเดิม (ข้อมูลเดิมไม่หลุด) ไม่ตรง = สร้างรหัสใหม่
  function toColumns(r, current) {
    const used = {}, stamp = Date.now().toString(36);
    return r.columns.map((c, i) => {
      const same = x => libNorm(x.label) === libNorm(c.label) && !used[x.key] && (!x.grp || gkey(x) === gkey(c));
      const hit = current.find(same) || D.columns.find(same);
      const key = hit ? hit.key : 'c' + stamp + i; used[key] = 1;
      return { key, label: c.label, grp: c.grp || [], type: c.time ? 'time' : looksTime(c.label) ? 'num' : undefined, dec: c.dec, avg: c.avg, def: c.def };
    });
  }
  function importPayload() {
    const r = IM.res, columns = toColumns(r, []);
    const on = $('imUnitOn').checked, ul = $('imUnitLabel').value.trim() || 'หม้อ', n = Math.max(1, Math.min(40, +$('imUnitCount').value || 1));
    return { rowStyle: r.rowStyle, firstLabel: r.firstLabel, firstType: r.firstTime ? 'time' : undefined, times: r.times, columns, rowCount: r.rowCount, summaryLabel: r.summaryLabel, noSummary: !!r.noSummary, rowNames: r.rowNames || [],
      unitLabel: on ? ul : '', units: on ? Array.from({ length: n }, (_, i) => ({ label: ul + ' ' + (i + 1) })) : [] };
  }
  // ตรวจก่อนสร้าง: ปุ่มกดได้เสมอ ถ้ายังไม่พร้อมจะบอกว่าขาดอะไร
  function impReady() {
    if (!$('imName').value.trim()) { msg($('imMsg'), 'กรุณาตั้งชื่อผลวิเคราะห์ก่อน (ช่องแรกด้านบน)', false); $('imName').focus(); return false; }
    if (!IM.res) { msg($('imMsg'), $('imPaste').value.trim() ? 'อ่านโครงสร้างจากข้อมูลที่วางไม่ได้ ดูข้อความสีแดงด้านบน' : 'ยังไม่ได้วางข้อมูล วางข้อมูลจาก Excel ในช่องด้านล่างก่อน', false); $('imPaste').focus(); return false; }
    msg($('imMsg'), ''); return true;
  }
  $('btnImpCreate').onclick = async () => {
    if (!impReady()) return;
    const name = $('imName').value.trim(), catText = $('imCat').value;
    try {
      let catId = '';
      const r = await act('กำลังสร้างผลวิเคราะห์…', async () => {
        catId = await resolveCat(catText);
        return API.call('saveTemplate', Object.assign(importPayload(), { name, category: catId, active: true, learnColumns: true }));
      }, 'สร้างผลวิเคราะห์แล้ว');
      AS.flash = r.id; await load(); $('dlgImp').close(); switchTab('tpl'); openView(catId || '__none');
    } catch (e) { msg($('imMsg'), e.message, false); }
  };
  $('btnImpEdit').onclick = () => {
    if (!impReady()) return;
    const name = $('imName').value.trim(), catText = $('imCat').value, p = importPayload();
    $('dlgImp').close();
    openEditor({ id: null, name, active: true, displays: [], config: { times: p.times, columns: [{ key: 'first', label: p.firstLabel, type: p.firstType }].concat(p.columns), rowStyle: p.rowStyle, rowCount: p.rowCount,
      summaryLabels: [p.summaryLabel], unitLabel: p.unitLabel, units: p.units } }, 'import', { catText });
  };

  // ---------- คลังคอลัมน์ ----------
  function renderLib() {
    $('libList').innerHTML = '<table class="dt"><thead><tr><th>ชื่อคอลัมน์</th><th>รหัส</th><th>ทศนิยม</th><th>เฉลี่ย</th><th></th></tr></thead><tbody>' +
      D.columns.map(c => '<tr data-key="' + esc(c.key) + '"><td>' + esc(c.label) + '</td><td>' + esc(c.key) + '</td><td>' + (c.dec == null ? 'อัตโนมัติ' : c.dec) + '</td><td>' + (c.avg ? 'ใช่' : 'ไม่') + '</td>' +
        '<td><button class="btn" data-a="edit" type="button">แก้ไข</button> <button class="btn danger" data-a="del" type="button">ลบ</button></td></tr>').join('') +
      (D.columns.length ? '' : '<tr><td colspan="5" class="empty">คลังว่าง</td></tr>') + '</tbody></table>';
  }
  $('libList').addEventListener('click', async e => {
    const b = e.target.closest('button[data-a]'), tr = e.target.closest('tr[data-key]'); if (!b || !tr) return;
    const c = D.columns.find(x => x.key === tr.dataset.key); if (!c) return;
    if (b.dataset.a === 'edit') return openCol(c);
    if (!(await BO.confirm('ลบ "' + c.label + '" ออกจากคลัง?\nตารางที่สร้างไปแล้วไม่ได้รับผลกระทบ', { title: 'ลบคอลัมน์ในคลัง', ok: 'ลบ', danger: true }))) return;
    try { await act('กำลังลบ…', () => API.call('deleteColumn', { key: c.key }), 'ลบแล้ว'); await load(); } catch (er) { /* popup แจ้งแล้ว */ }
  });
  function openCol(c) {
    CL.key = c ? c.key : null; $('clTitle').textContent = c ? 'แก้ไขคอลัมน์ในคลัง' : 'เพิ่มคอลัมน์ในคลัง';
    $('clLabel').value = c ? c.label : ''; $('clDec').value = c && c.dec != null ? c.dec : ''; $('clAvg').checked = c ? c.avg : true;
    msg($('clMsg'), ''); $('dlgCol').showModal();
  }
  $('btnNewLib').onclick = () => openCol(null);
  $('btnSaveCol').onclick = async () => {
    try {
      await act('กำลังบันทึกคอลัมน์…', () => API.call('saveColumn', { key: CL.key || undefined, label: $('clLabel').value.trim(), dec: $('clDec').value === '' ? null : +$('clDec').value, avg: $('clAvg').checked }), 'บันทึกแล้ว');
      await load(); $('dlgCol').close();
    } catch (e) { /* popup แจ้งแล้ว */ }
  };

  // ---------- แผนก ----------
  function renderDeps() {
    const base = location.href.replace(/[?#].*$/, '').replace(/[^/]*$/, '') + 'index.html';
    $('depList').innerHTML = D.displays.length ? D.displays.map(d => {
      const names = d.templates.map(id => { const t = tplById(id); return '<span class="chip">' + esc(t ? t.name : id) + '</span>'; }).join('');
      const url = base + '?d=' + encodeURIComponent(d.code);
      return '<article class="card tpl' + (d.active ? '' : ' off') + '"><div class="tpl-h"><b>' + esc(d.dept || d.name) + '</b><span class="meta">' + esc(d.code) + (d.active ? '' : ' · ปิดใช้งาน') + ' · ตรวจทุก ' + d.pollSec + ' วินาที</span></div>' +
        '<div class="chips">' + (names || '<span class="meta">ยังไม่ได้เลือกผลวิเคราะห์เริ่มต้น</span>') + '</div>' +
        '<div class="meta"><a href="' + esc(url) + '" target="_blank" rel="noopener">เปิดจอ</a> · <a href="' + esc(url + '&tv=1') + '" target="_blank" rel="noopener">เปิดโหมด TV</a></div>' +
        '<div class="tpl-a" data-code="' + esc(d.code) + '"><button class="btn" data-a="edit" type="button">แก้ไข</button><button class="btn" data-a="toggle" type="button">' + (d.active ? 'ปิดใช้งาน' : 'เปิดใช้งาน') + '</button></div></article>';
    }).join('') : '<div class="card"><div class="empty">ยังไม่มีแผนก กด "เพิ่มแผนก" เพื่อเริ่ม</div></div>';
  }
  function openDep(d) {
    DP.code = d ? d.code : null; $('dpTitle').textContent = d ? 'แก้ไขแผนก' : 'เพิ่มแผนก';
    $('dpName').value = d ? (d.dept || d.name) : ''; $('dpCode').value = ''; $('dpCode').disabled = !!d; $('dpCode').placeholder = d ? d.code : 'สร้างอัตโนมัติ';
    $('dpPoll').value = d ? d.pollSec : 10; $('dpActive').checked = d ? d.active : true;
    const sel = d ? d.templates : [];
    $('dpTpls').innerHTML = D.templates.map(t => '<label><input type="checkbox" value="' + esc(t.id) + '"' + (sel.indexOf(t.id) >= 0 ? ' checked' : '') + '> ' + esc(t.name) + (t.active ? '' : ' <small>(ปิดใช้งาน)</small>') + '</label>').join('') ||
      '<span class="hint">ยังไม่มีผลวิเคราะห์ สร้างที่แท็บ "หมวดและผลวิเคราะห์" ก่อน</span>';
    msg($('dpMsg'), ''); $('dlgDep').showModal();
  }
  $('depList').addEventListener('click', async e => {
    const b = e.target.closest('button[data-a]'); if (!b) return;
    const d = D.displays.find(x => x.code === b.parentNode.dataset.code); if (!d) return;
    if (b.dataset.a === 'edit') return openDep(d);
    try { await act('กำลังบันทึก…', () => API.call('saveDisplay', { code: d.code, dept: d.dept || d.name, pollSec: d.pollSec, active: !d.active }), d.active ? 'ปิดใช้งานแล้ว' : 'เปิดใช้งานแล้ว'); await load(); } catch (er) { /* popup แจ้งแล้ว */ }
  });
  $('btnNewDep').onclick = () => openDep(null);
  $('btnSaveDep').onclick = async () => {
    try {
      await act('กำลังบันทึกแผนก…', () => API.call('saveDisplay', {
        code: DP.code || undefined, newCode: DP.code ? undefined : ($('dpCode').value.trim() || undefined), dept: $('dpName').value.trim(),
        pollSec: +$('dpPoll').value || 10, active: $('dpActive').checked, templates: [].map.call($('dpTpls').querySelectorAll('input:checked'), x => x.value)
      }), 'บันทึกแผนกแล้ว');
      await load(); $('dlgDep').close();
    } catch (e) { /* popup แจ้งแล้ว */ }
  };

  // ---------- ปุ่มปิด dialog ----------
  document.querySelectorAll('dialog').forEach(d => d.querySelectorAll('[data-close]').forEach(b => b.onclick = () => d.close()));
  ['dlgCat', 'dlgCol', 'dlgDep', 'dlgMove', 'dlgPull'].forEach(id => $(id).addEventListener('click', e => { if (e.target === $(id)) $(id).close(); }));

  hydrateIcons();
  enter();
})();
