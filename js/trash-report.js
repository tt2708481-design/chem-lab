// รายงาน TRASH: เลือกช่วงวัน -> สรุป/กราฟ (รายวัน-รายเดือน-สะสม) -> ส่งออก Excel / PDF
(function () {
  'use strict';
  const { esc, $, fmt, thDate } = TR;
  const R = { data: null, gran: 'day', charts: {} };
  const pad = n => ('0' + n).slice(-2), ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const TH_M = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  const monLabel = k => TH_M[+k.slice(5, 7) - 1] + ' ' + (+k.slice(0, 4) + 543);
  const shortDay = d => (+d.slice(8)) + ' ' + TH_M[+d.slice(5, 7) - 1];
  const pc = v => (v == null || isNaN(v) ? '-' : fmt(v, 2) + '%');

  // ---------- ช่วงวันที่ ----------
  function preset(p) {
    const t = new Date(); let a = new Date(t), b = new Date(t);
    if (p === '7') a.setDate(t.getDate() - 6); else if (p === '30') a.setDate(t.getDate() - 29);
    else if (p === 'month') a = new Date(t.getFullYear(), t.getMonth(), 1);
    else if (p === 'lmonth') { a = new Date(t.getFullYear(), t.getMonth() - 1, 1); b = new Date(t.getFullYear(), t.getMonth(), 0); }
    else if (p === 'year') a = new Date(t.getFullYear(), 0, 1);
    $('rFrom').value = ymd(a); $('rTo').value = ymd(b); load();
  }
  document.querySelectorAll('[data-p]').forEach(b => b.onclick = () => preset(b.dataset.p));
  $('rGo').onclick = load;

  // ---------- รวมข้อมูล ----------
  function bucketOf(list) {   // list = รายวัน -> ตัวสรุป 1 ช่อง
    const o = { n: 0, over: 0, contam: 0, sample: 0, pw: 0, cane: 0, ton: 0, days: 0 };
    list.forEach(d => { o.n += d.n; o.over += d.over; o.contam += d.contam; o.sample += d.sample; o.pw += d.pw || 0; o.days += d.n ? 1 : 0; if (d.trashTon != null) { o.cane += d.cane; o.ton += d.trashTon; } });
    o.pct = o.sample > 0 ? o.pw / o.sample : null; return o;
  }
  function cumulate(items) {
    let c = { contam: 0, sample: 0, pw: 0, cane: 0, ton: 0, n: 0 };
    return items.map(it => {
      c.contam += it.contam; c.sample += it.sample; c.pw += it.pw; c.cane += it.cane; c.ton += it.ton; c.n += it.n;
      it.cumN = c.n; it.cumCane = c.cane; it.cumTon = c.ton;
      it.cumPct = c.cane > 0 ? c.ton / c.cane * 100 : (c.sample > 0 ? c.pw / c.sample : null); it.cumBy = c.cane > 0 ? 'cane' : 'sample'; return it;
    });
  }
  function series(gran) {
    const days = R.data.days;
    if (gran === 'day') return cumulate(days.map(d => Object.assign(bucketOf([d]), { key: d.day, label: shortDay(d.day), cane: d.trashTon != null ? d.cane : 0, rawCane: d.cane })));
    const by = {}; days.forEach(d => { (by[d.day.slice(0, 7)] = by[d.day.slice(0, 7)] || []).push(d); });
    return cumulate(Object.keys(by).sort().map(k => Object.assign(bucketOf(by[k]), { key: k, label: monLabel(k) })));
  }
  function types() {
    const by = {}; R.data.records.forEach(r => { (by[r.cane] = by[r.cane] || []).push(r); });
    return Object.keys(by).map(k => { const L = by[k], n = L.length, sp = L.reduce((a, r) => a + (r.pct || 0), 0), sc = L.reduce((a, r) => a + r.contam, 0), ss = L.reduce((a, r) => a + r.sample, 0), pw = L.reduce((a, r) => a + (r.pct || 0) * r.sample, 0);
      return { name: k, n, avg: sp / n, w: ss ? pw / ss : null, max: Math.max.apply(null, L.map(r => r.pct || 0)), over: L.filter(r => r.over).length, lim: L[0].max, tops: L.reduce((a, r) => a + r.tops, 0), leaves: L.reduce((a, r) => a + r.leaves, 0), soil: L.reduce((a, r) => a + r.soil, 0), contam: sc, sample: ss }; });
  }

  // ---------- วาดหน้า ----------
  const tbl = (id, head, rows, foot) => { $(id).innerHTML = '<thead><tr>' + head.map(h => '<th>' + h + '</th>').join('') + '</tr></thead><tbody>' + rows.join('') + '</tbody>' + (foot ? '<tfoot>' + foot + '</tfoot>' : ''); };
  function paint() {
    const D = R.data, days = series('day'), mons = series('mon'), all = bucketOf(D.days), last = days[days.length - 1];
    $('pSub').textContent = 'ช่วงวันที่ ' + thDate(D.from) + ' – ' + thDate(D.to) + ' · พิมพ์เมื่อ ' + new Date().toLocaleString('th-TH');
    const rangePct = all.cane > 0 ? all.ton / all.cane * 100 : all.pct;
    $('kpis').innerHTML = [['วันที่มีข้อมูล', all.days, ''], ['จำนวนรถ', all.n, ''], ['เกินเกณฑ์', all.over + (all.n ? ' (' + fmt(all.over / all.n * 100, 1) + '%)' : ''), all.over ? 'bad' : 'ok'],
      ['% TRASH ทั้งช่วง', pc(rangePct), ''], ['อ้อยเข้าหีบ (ตัน)', all.cane ? fmt(all.cane) : '-', ''], ['TRASH รวม (ตัน)', all.cane ? fmt(all.ton, 2) : '-', ''],
      ['% สูงสุดต่อคัน', D.records.length ? fmt(Math.max.apply(null, D.records.map(r => r.pct || 0)), 2) + '%' : '-', '']].map(k => '<div class="kpi ' + k[2] + '"><small>' + k[0] + '</small><div class="num">' + k[1] + '</div></div>').join('');
    $('msg').innerHTML = D.days.length ? '' : '<div class="msg bad">ไม่มีข้อมูลในช่วงวันที่นี้</div>';
    // ตาราง
    tbl('tType', ['ชนิดอ้อย', 'คัน', '% เฉลี่ย/คัน', '% ถ่วงน้ำหนัก', '% สูงสุด', 'ห้ามเกิน %', 'เกิน (คัน)', 'ยอด (กก.)', 'กาบใบ (กก.)', 'ราก/ดิน (กก.)'],
      types().map(t => '<tr class="' + (t.over ? 'bad' : '') + '"><td>' + esc(t.name) + '</td><td>' + t.n + '</td><td>' + pc(t.avg) + '</td><td>' + pc(t.w) + '</td><td>' + pc(t.max) + '</td><td>' + (t.lim == null ? '-' : fmt(t.lim)) + '</td><td>' + t.over + '</td><td>' + fmt(t.tops) + '</td><td>' + fmt(t.leaves) + '</td><td>' + fmt(t.soil) + '</td></tr>'));
    const head = ['', 'วัน', 'คัน', '% TRASH', 'เกิน', 'อ้อยเข้าหีบ (ตัน)', 'TRASH (ตัน)', 'อ้อยสะสม (ตัน)', 'TRASH สะสม (ตัน)', '% สะสม'];
    const row = it => '<tr class="' + (it.over ? 'bad' : '') + '"><td>' + esc(it.lbl) + '</td><td>' + it.n + '</td><td>' + pc(it.pct) + '</td><td>' + it.over + '</td><td>' + (it.cane ? fmt(it.cane) : '-') + '</td><td>' + (it.cane ? fmt(it.ton, 2) : '-') + '</td><td>' + (it.cumCane ? fmt(it.cumCane) : '-') + '</td><td>' + (it.cumCane ? fmt(it.cumTon, 2) : '-') + '</td><td><b>' + pc(it.cumPct) + '</b></td></tr>';
    tbl('tMon', ['เดือน', 'วันที่มีข้อมูล', 'คัน', '% TRASH', 'เกิน', 'อ้อยเข้าหีบ (ตัน)', 'TRASH (ตัน)', 'อ้อยสะสม (ตัน)', 'TRASH สะสม (ตัน)', '% สะสม'],
      mons.map(m => row(Object.assign({}, m, { lbl: m.label })).replace('<td>' + m.n + '</td>', '<td>' + m.days + '</td><td>' + m.n + '</td>')));
    tbl('tDay', ['วันที่', 'คัน', '% TRASH', 'เกิน', 'อ้อยเข้าหีบ (ตัน)', 'TRASH (ตัน)', 'อ้อยสะสม (ตัน)', 'TRASH สะสม (ตัน)', '% สะสม'], days.map(d => row(Object.assign({}, d, { lbl: thDate(d.key) }))),
      '<tr><td>รวมทั้งช่วง</td><td>' + all.n + '</td><td>' + pc(all.pct) + '</td><td>' + all.over + '</td><td>' + (all.cane ? fmt(all.cane) : '-') + '</td><td>' + (all.cane ? fmt(all.ton, 2) : '-') + '</td><td>' + (last && last.cumCane ? fmt(last.cumCane) : '-') + '</td><td>' + (last && last.cumCane ? fmt(last.cumTon, 2) : '-') + '</td><td>' + pc(last && last.cumPct) + '</td></tr>');
    renderCharts(false);
  }
  function renderCharts(light) {
    if (!R.data) return;
    const tc = light ? '#222' : (getComputedStyle(document.documentElement).getPropertyValue('--text').trim() || '#eee'), gc = light ? '#ddd' : 'rgba(150,180,160,.22)';
    Object.keys(R.charts).forEach(k => { try { R.charts[k].destroy(); } catch (e) {} }); R.charts = {};
    const S = series(R.gran), lab = S.map(x => x.label), cumBy = S.length && S[S.length - 1].cumBy === 'cane' ? 'ถ่วงด้วยอ้อยเข้าหีบ' : 'ถ่วงด้วยน้ำหนักตัวอย่าง';
    $('t1').textContent = '% TRASH (' + (R.gran === 'day' ? 'รายวัน' : 'รายเดือน') + ') และ % สะสม — ' + cumBy;
    const base = { responsive: true, maintainAspectRatio: false, animation: false, plugins: { legend: { labels: { color: tc } } }, scales: { x: { ticks: { color: tc, maxRotation: 60 }, grid: { color: gc } }, y: { ticks: { color: tc }, grid: { color: gc }, beginAtZero: true } } };
    const mk = (id, cfg) => { R.charts[id] = new Chart($(id), cfg); };
    mk('c1', { data: { labels: lab, datasets: [{ type: 'bar', label: '% TRASH', data: S.map(x => x.pct == null ? null : +x.pct.toFixed(2)), backgroundColor: '#38bdf8' }, { type: 'line', label: '% สะสม', data: S.map(x => x.cumPct == null ? null : +x.cumPct.toFixed(2)), borderColor: '#f59e0b', backgroundColor: '#f59e0b', tension: .25, pointRadius: 3 }] }, options: base });
    mk('c2', { type: 'bar', data: { labels: lab, datasets: [{ label: 'ผ่านเกณฑ์', data: S.map(x => x.n - x.over), backgroundColor: '#22c55e' }, { label: 'เกินเกณฑ์', data: S.map(x => x.over), backgroundColor: '#ef4444' }] }, options: Object.assign({}, base, { scales: { x: Object.assign({}, base.scales.x, { stacked: true }), y: Object.assign({}, base.scales.y, { stacked: true, ticks: { color: tc, precision: 0 } }) } }) });
    mk('c3', { data: { labels: lab, datasets: [{ type: 'bar', label: 'อ้อยเข้าหีบ (ตัน)', data: S.map(x => x.rawCane != null ? x.rawCane : x.cane), backgroundColor: '#a78bfa', yAxisID: 'y' }, { type: 'line', label: 'สะสม (ตัน)', data: S.map(x => x.cumCane), borderColor: '#f472b6', backgroundColor: '#f472b6', tension: .2, pointRadius: 2, yAxisID: 'y1' }] }, options: Object.assign({}, base, { scales: { x: base.scales.x, y: base.scales.y, y1: { position: 'right', ticks: { color: tc }, grid: { drawOnChartArea: false }, beginAtZero: true } } }) });
    const t = R.data.records.reduce((a, r) => { a[0] += r.tops; a[1] += r.leaves; a[2] += r.soil; return a; }, [0, 0, 0]);
    mk('c4', { type: 'doughnut', data: { labels: ['ยอดอ้อย', 'กาบและใบอ้อย', 'ราก/แขนง ดิน ทราย'], datasets: [{ data: t.map(v => +v.toFixed(2)), backgroundColor: ['#58b947', '#c9b43c', '#8a5a2b'], borderColor: light ? '#fff' : '#0e2217' }] }, options: { responsive: true, maintainAspectRatio: false, animation: false, plugins: { legend: { position: 'bottom', labels: { color: tc } }, tooltip: { callbacks: { label: c => c.label + ': ' + fmt(c.parsed, 2) + ' กก.' } } } } });
  }
  [['gDay', 'day'], ['gMon', 'mon']].forEach(([id, g]) => $(id).onclick = () => { R.gran = g; $('gDay').classList.toggle('pri', g === 'day'); $('gMon').classList.toggle('pri', g === 'mon'); renderCharts(false); });
  $('gDay').classList.add('pri');

  // ---------- โหลด ----------
  async function load() {
    const f = $('rFrom').value, t = $('rTo').value; if (!f || !t) { $('msg').innerHTML = '<div class="msg bad">เลือกวันที่เริ่มและวันที่สิ้นสุด</div>'; return; }
    if (f > t) { $('msg').innerHTML = '<div class="msg bad">วันที่เริ่มต้องไม่เกินวันที่สิ้นสุด</div>'; return; }
    $('msg').innerHTML = '<div class="hint">กำลังโหลด…</div>';
    try { R.data = await API.call('getTrashRange', { from: f, to: t }); paint(); }
    catch (e) { $('msg').innerHTML = '<div class="msg bad">' + esc(e.code === 'OLD_BACKEND' ? 'Apps Script ยังเป็นเวอร์ชันเก่า — Deploy เวอร์ชันใหม่ก่อน (' + e.message + ')' : e.message) + '</div>'; }
  }

  // ---------- Excel ----------
  $('rXls').onclick = () => {
    if (!R.data) return; const D = R.data, days = series('day'), mons = series('mon'), all = bucketOf(D.days), n2 = v => v == null ? '' : +(+v).toFixed(2);
    const wb = XLSX.utils.book_new(), add = (name, aoa, w) => { const ws = XLSX.utils.aoa_to_sheet(aoa); ws['!cols'] = (w || []).map(x => ({ wch: x })); XLSX.utils.book_append_sheet(wb, ws, name); };
    const rangePct = all.cane > 0 ? all.ton / all.cane * 100 : all.pct, last = days[days.length - 1];
    add('สรุปช่วง', [['รายงานค่า TRASH โรงงานน้ำตาล KTIS-3'], ['ช่วงวันที่', D.from + ' ถึง ' + D.to], [], ['วันที่มีข้อมูล', all.days], ['จำนวนรถ', all.n], ['เกินเกณฑ์ (คัน)', all.over], ['% TRASH ทั้งช่วง', n2(rangePct)], ['อ้อยเข้าหีบ (ตัน)', n2(all.cane)], ['TRASH รวม (ตัน)', n2(all.ton)], [],
      ['สูตร', '% TRASH = (ยอด+กาบใบ+ราก/ดิน/ทราย) / น้ำหนักตัวอย่าง x 100'], ['', '% สะสม = TRASH สะสม (ตัน) / อ้อยเข้าหีบสะสม (ตัน)']], [22, 60]);
    const dh = ['วันที่', 'คัน', '% TRASH', 'เกิน (คัน)', 'อ้อยเข้าหีบ (ตัน)', 'TRASH (ตัน)', 'อ้อยสะสม (ตัน)', 'TRASH สะสม (ตัน)', '% สะสม'];
    const dr = it => [it.key, it.n, n2(it.pct), it.over, n2(it.cane), n2(it.ton), n2(it.cumCane), n2(it.cumTon), n2(it.cumPct)];
    add('รายวัน', [dh].concat(days.map(dr)).concat([['รวม', all.n, n2(all.pct), all.over, n2(all.cane), n2(all.ton), n2(last && last.cumCane), n2(last && last.cumTon), n2(last && last.cumPct)]]), [12, 8, 10, 10, 16, 14, 16, 16, 10]);
    add('รายเดือน', [['เดือน', 'วันที่มีข้อมูล'].concat(dh.slice(1))].concat(mons.map(m => [m.key, m.days, m.n, n2(m.pct), m.over, n2(m.cane), n2(m.ton), n2(m.cumCane), n2(m.cumTon), n2(m.cumPct)])), [10, 14, 8, 10, 10, 16, 14, 16, 16, 10]);
    add('ตามชนิดอ้อย', [['ชนิดอ้อย', 'คัน', '% เฉลี่ย/คัน', '% ถ่วงน้ำหนัก', '% สูงสุด', 'ห้ามเกิน %', 'เกิน (คัน)', 'ยอด (กก.)', 'กาบใบ (กก.)', 'ราก/ดิน (กก.)']].concat(types().map(t => [t.name, t.n, n2(t.avg), n2(t.w), n2(t.max), t.lim == null ? '' : t.lim, t.over, n2(t.tops), n2(t.leaves), n2(t.soil)])), [16, 8, 12, 14, 10, 12, 10, 12, 12, 14]);
    add('รายคัน', [['วันที่', 'เวลา', 'ทะเบียนรถ', 'กลุ่มตัด/ชาวไร่', 'ชนิดอ้อย', 'ตัวอย่าง (กก.)', 'ยอด (กก.)', 'กาบใบ (กก.)', 'ราก/ดิน/ทราย (กก.)', 'สิ่งปนเปื้อนรวม (กก.)', '% TRASH', 'ห้ามเกิน %', 'ผล']].concat(D.records.map(r => [r.day, r.time, r.plate, r.farmer, r.cane, r.sample, r.tops, r.leaves, r.soil, r.contam, n2(r.pct), r.max == null ? '' : r.max, r.max == null ? '-' : (r.over ? 'เกินเกณฑ์' : 'ผ่าน')])), [12, 8, 14, 18, 14, 12, 10, 12, 16, 16, 10, 12, 10]);
    XLSX.writeFile(wb, 'TRASH_' + D.from + '_' + D.to + '.xlsx');
  };

  // ---------- PDF (พิมพ์เป็น PDF) ----------
  const swap = on => document.querySelectorAll('.cv').forEach(cv => {
    const c = cv.querySelector('canvas'); let im = cv.querySelector('img.pimg');
    if (on) { if (!c) return; im = document.createElement('img'); im.className = 'pimg'; im.src = c.toDataURL('image/png'); im.style.cssText = 'width:100%;height:100%;object-fit:contain'; c.style.display = 'none'; cv.appendChild(im); }
    else { if (im) im.remove(); if (c) c.style.display = ''; }
  });
  let printing = false;
  const before = () => { if (printing) return; printing = true; renderCharts(true); swap(true); };
  const after = () => { if (!printing) return; swap(false); renderCharts(false); printing = false; };
  window.addEventListener('beforeprint', before); window.addEventListener('afterprint', after);
  $('rPdf').onclick = () => { if (!R.data) return; before(); setTimeout(() => window.print(), 250); };

  TR.themeUi($('themeBtn'), $('themePop'));
  preset('month');
})();
