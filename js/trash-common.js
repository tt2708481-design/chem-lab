// ส่วนกลางของหน้า TRASH (กรอก/ดู): ตัวช่วย + ภาพต้นอ้อยแอนิเมชัน
const TR = (() => {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const $ = id => document.getElementById(id);
  const num = v => { const n = parseFloat(String(v == null ? '' : v).replace(/,/g, '')); return isFinite(n) && n >= 0 ? n : 0; };
  const fmt = (n, d) => (n == null || isNaN(n)) ? '-' : (+n).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: d == null ? 2 : d });
  const TH_M = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  const thDate = d => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d || ''); return m ? (+m[3]) + ' ' + TH_M[+m[2] - 1] + ' ' + (+m[1] + 543) : (d || ''); };
  const nowHM = () => { const n = new Date(); return ('0' + n.getHours()).slice(-2) + ':' + ('0' + n.getMinutes()).slice(-2); };
  const todayStr = () => { const n = new Date(); return n.getFullYear() + '-' + ('0' + (n.getMonth() + 1)).slice(-2) + '-' + ('0' + n.getDate()).slice(-2); };
  // คำนวณเหมือนฝั่งเซิร์ฟเวอร์ (ใช้แสดงตัวอย่างขณะกรอก) ; max = ห้ามเกิน % ของชนิดอ้อยนั้น (null = ไม่กำหนด)
  function calc(r, max) {
    const sample = num(r.sample), tops = num(r.tops), leaves = num(r.leaves), soil = num(r.soil), contam = tops + leaves + soil;
    const pct = sample > 0 ? Math.round(contam / sample * 10000) / 100 : null;
    return { sample, tops, leaves, soil, contam, clean: Math.max(0, sample - contam), pct, max, over: max != null && pct != null && pct > max };
  }
  // ต่ำ = ดี: เขียวเมื่อไม่เกินเกณฑ์, แดงเมื่อเกิน ; ใกล้เกณฑ์ (>=80%) = เหลือง
  const status = r => r.max == null || r.pct == null ? 'na' : r.over ? 'bad' : r.pct >= r.max * 0.8 ? 'warn' : 'ok';
  const PARTS = [
    { k: 'tops', name: 'ยอดอ้อย', col: '#58b947' },
    { k: 'leaves', name: 'กาบและใบอ้อย', col: '#c9b43c' },
    { k: 'clean', name: 'ลำอ้อยดี', col: '#7d4b8f' },
    { k: 'soil', name: 'ราก/แขนง ดิน ทราย', col: '#8a5a2b' }
  ];
  let uid = 0;
  // ต้นอ้อยตัดตามน้ำหนัก: บนสุด=ยอด, กาบใบ, ลำดี, ล่างสุด=ราก/ดิน/ทราย ; o.mini = แบบเล็กไม่มีป้าย/แอนิเมชัน
  function cane(r, o) {
    o = o || {}; const c = r.sample !== undefined && r.contam !== undefined && r.clean !== undefined ? r : calc(r, r.max), id = 'cn' + (++uid), mini = !!o.mini;
    const H = 300, Y0 = 40, X = 110, W = 64, MIN = 16, total = c.sample || (c.tops + c.leaves + c.soil + c.clean) || 1;
    let hs = { tops: H * c.tops / total, leaves: H * c.leaves / total, soil: H * c.soil / total };
    ['tops', 'leaves', 'soil'].forEach(k => { if (c[k] > 0 && hs[k] < MIN) hs[k] = MIN; });
    hs.clean = Math.max(40, H - hs.tops - hs.leaves - hs.soil);
    const sumH = hs.tops + hs.leaves + hs.clean + hs.soil, f = H / sumH; Object.keys(hs).forEach(k => hs[k] *= f);
    const y = {}; let cy = Y0; ['tops', 'leaves', 'clean', 'soil'].forEach(k => { y[k] = cy; cy += hs[k]; });
    const slot = { tops: 88, leaves: 168, soil: 288 };
    const pieceBody = k => {
      const h = hs[k], yy = y[k];
      if (k === 'tops') return '<path d="M' + X + ' ' + (yy + h) + ' Q' + (X + W / 2) + ' ' + (yy - 26) + ' ' + (X + W) + ' ' + (yy + h) + 'Z" fill="#58b947"/><path d="M' + (X + W / 2) + ' ' + (yy + h) + ' L' + (X - 18) + ' ' + (yy - 4) + ' M' + (X + W / 2) + ' ' + (yy + h) + ' L' + (X + W + 18) + ' ' + (yy - 4) + '" stroke="#3b8f2e" stroke-width="5" stroke-linecap="round"/><rect x="' + X + '" y="' + (yy + h * .45) + '" width="' + W + '" height="' + (h * .55) + '" rx="5" fill="#46a038"/>';
      if (k === 'leaves') return '<rect x="' + X + '" y="' + yy + '" width="' + W + '" height="' + h + '" rx="6" fill="#c9b43c"/><path d="M' + X + ' ' + (yy + h * .3) + ' L' + (X - 22) + ' ' + (yy + h * .7) + ' M' + (X + W) + ' ' + (yy + h * .2) + ' L' + (X + W + 22) + ' ' + (yy + h * .62) + '" stroke="#a8952a" stroke-width="6" stroke-linecap="round"/><path d="M' + (X + 8) + ' ' + yy + ' v' + h + ' M' + (X + 24) + ' ' + yy + ' v' + h + ' M' + (X + 40) + ' ' + yy + ' v' + h + ' M' + (X + 56) + ' ' + yy + ' v' + h + '" stroke="#9c8a22" stroke-width="1.5" opacity=".6"/>';
      if (k === 'soil') return '<rect x="' + (X - 4) + '" y="' + yy + '" width="' + (W + 8) + '" height="' + h + '" rx="8" fill="#8a5a2b"/>' + [0.2, 0.5, 0.78].map((p, i) => '<circle cx="' + (X + W * p) + '" cy="' + (yy + h * (i % 2 ? .35 : .65)) + '" r="' + Math.min(5, h / 4) + '" fill="#5e3b18"/>').join('') + '<path d="M' + (X + 6) + ' ' + (yy + h) + ' l-10 12 M' + (X + 30) + ' ' + (yy + h) + ' l0 14 M' + (X + 54) + ' ' + (yy + h) + ' l10 12" stroke="#6b4420" stroke-width="3" stroke-linecap="round"/>';
      // ลำอ้อยดี: มีข้อ
      let n = ''; for (let yy2 = yy + 34; yy2 < yy + h - 6; yy2 += 38) n += '<path d="M' + X + ' ' + yy2 + ' H' + (X + W) + '" stroke="#4d2b5c" stroke-width="3"/><ellipse cx="' + (X + W / 2) + '" cy="' + (yy2 + 5) + '" rx="' + (W / 2 - 6) + '" ry="3" fill="#a77bb8" opacity=".55"/>';
      return '<rect x="' + X + '" y="' + yy + '" width="' + W + '" height="' + h + '" fill="url(#g' + id + ')"/><rect x="' + (X + 8) + '" y="' + yy + '" width="7" height="' + h + '" fill="#fff" opacity=".13"/>' + n;
    };
    const dx = 150;
    const parts = ['tops', 'leaves', 'clean', 'soil'].map(k => {
      if (k !== 'clean' && !(c[k] > 0)) return '';
      const cyk = y[k] + hs[k] / 2, mv = k === 'clean' ? '' : ' style="--dx:' + dx + 'px;--dy:' + (slot[k] - cyk) + 'px"';
      return '<g class="pc pc-' + k + '"' + mv + '><g class="in">' + pieceBody(k) + '</g></g>';
    }).join('');
    let labels = '';
    if (!mini) {
      const tx = X + dx + W + 44, pc = k => c.sample > 0 ? fmt(c[k] / c.sample * 100, 2) + '%' : '';
      PARTS.forEach(p => {
        if (p.k === 'clean') return;
        if (!(c[p.k] > 0)) return;
        labels += '<g class="lb"><circle cx="' + (tx - 14) + '" cy="' + (slot[p.k] - 5) + '" r="5" fill="' + p.col + '"/><text x="' + tx + '" y="' + (slot[p.k] - 2) + '" class="t1">' + p.name + '</text><text x="' + tx + '" y="' + (slot[p.k] + 26) + '" class="t2">' + fmt(c[p.k], 2) + ' <tspan class="u">กก. · ' + pc(p.k) + '</tspan></text></g>';
      });
      labels += '<g class="lb"><circle cx="' + (X - 18) + '" cy="196" r="5" fill="#7d4b8f"/><text x="' + (X - 30) + '" y="200" text-anchor="end" class="t1">ลำอ้อยดี</text><text x="' + (X - 30) + '" y="226" text-anchor="end" class="t2">' + fmt(c.clean, 2) + ' <tspan class="u">กก.</tspan></text></g>';
    }
    const vb = mini ? '70 20 190 340' : '0 10 560 360';
    return '<svg class="cane' + (mini ? ' mini' : '') + '" viewBox="' + vb + '" role="img" aria-label="สัดส่วนสิ่งปนเปื้อนในอ้อยตัวอย่าง"><defs><linearGradient id="g' + id + '" x1="0" x2="1"><stop offset="0" stop-color="#6a3b7b"/><stop offset=".5" stop-color="#8f5aa3"/><stop offset="1" stop-color="#5d3270"/></linearGradient></defs>' + parts + labels + '</svg>';
  }
  return { esc, $, num, fmt, thDate, nowHM, todayStr, calc, status, cane, PARTS };
})();
