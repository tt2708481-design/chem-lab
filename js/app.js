(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const params = new URLSearchParams(location.search);
  const code = params.get('d');
  const ls = {
    get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
    del(k) { try { localStorage.removeItem(k); } catch (e) {} }
  };

  // ---------- State ----------
  const S = { poll: 10, order: [], vers: {}, data: {}, prev: {}, recv: {}, newUntil: {}, kv: {}, notes: [], unread: 0,
    date: '', days: [], daysKey: '', fails: 0, lastOk: 0, err: '', available: [], defaults: [], timer: null, busy: false, again: false, auto: true,
    loaded: false, view: 'dashboard', hash: 'dashboard', liveMode: 'tables', tv: false, tvUrl: params.get('tv') === '1', dept: '' };
  const CFG0 = { cards: true, latest: true, chart: true, tables: true, onlyLatest: false, onlyAbn: false, maxRows: 0 };
  let CFG = Object.assign({}, CFG0, ls.get('chem_cfg_' + code, {}));
  const loadPick = () => { const a = ls.get('chem_pick_' + code, []); return Array.isArray(a) ? a : []; };
  const savePick = a => (a && a.length ? ls.set('chem_pick_' + code, a) : ls.del('chem_pick_' + code));
  const TB = { id: null, q: '', col: -1, dir: 1, page: 1, size: 15, from: 0, to: null, status: '' };
  const CV = { id: null, cols: [], from: 0, to: null, type: 'line' };
  const DB = { id: null, col: null };
  const CH = {};

  // ---------- Data helpers ----------
  const isNum = v => /^-?\d+(\.\d+)?$/.test(String(v).replace(/,/g, ''));
  const num = v => (isNum(v) ? parseFloat(String(v).replace(/,/g, '')) : null);
  const decs = v => { const m = /\.(\d+)$/.exec(String(v)); return m ? m[1].length : 0; };
  const hhmmss = d => d.toLocaleTimeString('th-TH', { hour12: false });
  const stamp = d => d.toLocaleDateString('th-TH') + ' ' + hhmmss(d);
  const tplOf = id => S.data[id] && S.data[id].template;
  const liveOf = id => S.data[id] && S.data[id].live;
  const marker = t => (t.config && t.config.emptyMarker) || 'E';
  const isFilled = (r, t) => r.t === 'data' && r.c.some((v, ci) => ci > 0 && !isTimeCol(t.config.columns[ci]) && v !== '' && v !== marker(t));   // ช่องเวลาอย่างเดียวยังไม่นับว่ามีผล
  const pad2 = n => String(n).padStart(2, '0');
  const todayStr = () => { const d = new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); };
  const dayText = s => new Date(s + 'T00:00').toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' });
  const noData = () => (S.date ? 'ไม่มีข้อมูลที่เผยแพร่ในวันที่ ' + dayText(S.date) : 'ยังไม่มีข้อมูลที่เผยแพร่');
  const pubText = l => (l.history ? 'ย้อนหลังวันที่ ' + dayText(l.day) : l.rolled ? 'วันใหม่ ' + new Date(l.publishedAt).toLocaleDateString('th-TH') + ' · รอผลวิเคราะห์' : 'เผยแพร่ ' + stamp(new Date(l.publishedAt)));
  function latest(id) {
    const l = liveOf(id), t = tplOf(id); if (!l) return null;
    const rows = l.table.rows; let i = rows.length - 1;
    while (i >= 0 && !isFilled(rows[i], t)) i--;
    if (i < 0) return null;
    let j = i - 1; while (j >= 0 && !isFilled(rows[j], t)) j--;
    return { i, j };
  }
  // สถานะปกติ/เฝ้าระวัง/ผิดปกติ ใช้ได้เมื่อแม่แบบกำหนด config.limits เท่านั้น (ไม่มีเกณฑ์ ไม่แสดงสถานะ ไม่เดาเอง)
  function stOf(t, ci, v) {
    const lim = t.config && t.config.limits && t.config.columns[ci] && t.config.limits[t.config.columns[ci].key];
    const n = num(v); if (!lim || n === null) return '';
    const inR = r => r && n >= r[0] && n <= r[1];
    if (inR(lim.ok)) return 'ok';
    if (inR(lim.warn)) return 'warn';
    return lim.ok || lim.warn ? 'crit' : '';
  }
  const hasLimits = () => S.order.some(id => { const t = tplOf(id); return t && t.config && t.config.limits && Object.keys(t.config.limits).length; });
  function numCols(id) {
    const l = liveOf(id); if (!l) return [];
    return tplOf(id).config.columns.map((_, ci) => ci).filter(ci => ci > 0 && l.table.rows.some(r => r.t === 'data' && num(r.c[ci]) !== null));
  }
  const dataRows = id => liveOf(id).table.rows.filter(r => r.t === 'data');
  // เลขลำดับแถว: แสดงเพื่อให้อ่านง่ายเท่านั้น ไม่อยู่ในข้อมูล (ตารางที่คอลัมน์แรกเป็น NO./ลำดับ อยู่แล้วไม่เพิ่มซ้ำ)
  const hasRn = t => t.config.rowStyle !== 'number' && !/^\s*(no\.?|ลำดับ)/i.test((t.config.columns[0] || {}).label || '');
  const rnTh = t => (hasRn(t) ? '<th class="rn" title="ลำดับ">#</th>' : '');
  const rnTd = (t, x) => (hasRn(t) ? '<td class="rn" data-n="' + (x.r.t === 'data' ? x.ri + 1 : '') + '"></td>' : '');
  const rowName = (r, i) => r.c[0] || 'ลำดับ ' + (i + 1);
  const state = (ic, title, msg, extra, cls) => '<div class="card"><div class="state ' + (cls || '') + '">' + icon(ic) + '<h3>' + title + '</h3><p>' + msg + '</p>' + (extra || '') + '</div></div>';

  // ---------- Notifications ----------
  function notify(type, msg) {
    S.notes.unshift({ t: Date.now(), type, msg }); S.notes.length = Math.min(S.notes.length, 50); S.unread++;
    const b = $('bellBadge'); b.hidden = false; b.textContent = S.unread > 9 ? '9+' : S.unread;
    const bell = $('bellBtn'); bell.classList.remove('ring'); void bell.offsetWidth; bell.classList.add('ring');
  }

  // ---------- Polling (ใช้ API เดิม: getVersions / getLive) ----------
  function onData(id, res) {
    const old = S.data[id] && S.data[id].live;
    S.prev[id] = old ? old.table : null;
    S.data[id] = res; S.recv[id] = Date.now();
    S.vers[id] = res.live ? res.live.version : 0;
    if (S.date || (res.live && res.live.rolled) || (old && old.history)) { S.prev[id] = null; S.newUntil[id] = 0; }
    else if (old && res.live) {
      S.newUntil[id] = Date.now() + 60000;
      notify('new-d', 'มีผลวิเคราะห์ใหม่: ' + res.template.name);
      const t = res.template; let bad = 0;
      res.live.table.rows.forEach((r, ri) => r.c.forEach((v, ci) => { if (ci && stOf(t, ci, v) === 'crit' && (!old.table.rows[ri] || old.table.rows[ri].c[ci] !== v)) bad++; }));
      if (bad) notify('crit', res.template.name + ': พบค่าผิดปกติ ' + bad + ' ช่อง');
    }
  }
  async function tick() {
    S.busy = true; $('refBtn').classList.add('spin');
    let changed = false;
    const date = S.date;                          // '' = วันนี้ (Real-time)
    try {
      const r = await API.call('getVersions', { display: code, ids: loadPick() });
      S.poll = r.pollSec || 10; S.available = r.available || []; S.defaults = r.defaults || [];
      S.dept = r.display.dept || r.display.name; $('deptName').textContent = S.dept;
      if (JSON.stringify(r.order) !== JSON.stringify(S.order)) { S.order = r.order; S.vers = {}; S.data = {}; S.prev = {}; changed = true; }
      for (const id of r.order) {
        const want = date ? 'H' + date : r.versions[id];
        if (S.vers[id] === want) continue;
        const res = await API.call('getLive', date ? { display: code, templateId: id, date } : { display: code, templateId: id });
        if (date !== S.date) break;               // ผู้ใช้เปลี่ยนวันระหว่างรอ
        if (date && res.historyDate !== date) { setDay('', 'ดูย้อนหลังไม่ได้: กรุณา Deploy Code.gs v7 (New version)'); break; }
        onData(id, res); if (date) S.vers[id] = want; changed = true;
      }
      if (S.fails >= 2) notify('on', 'เชื่อมต่อฐานข้อมูลได้อีกครั้ง');
      S.fails = 0; S.lastOk = Date.now(); S.err = '';
      if (date === S.date && (changed || !S.loaded)) { S.loaded = true; render(); }
      loadDays();
    } catch (e) {
      S.fails++; S.err = e instanceof TypeError ? 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้' : e.message;
      if (S.fails === 2) notify('off', 'ขาดการเชื่อมต่อ แสดงข้อมูลล่าสุดที่ได้รับ');
      if (!S.loaded) render();
    }
    S.busy = false; $('refBtn').classList.remove('spin'); tickClock();
    if (S.again) { S.again = false; tick(); } else if (S.auto) S.timer = setTimeout(tick, S.poll * 1000);
  }
  function refreshNow() { clearTimeout(S.timer); if (S.busy) S.again = true; else tick(); }

  // ---------- เลือกวันดูย้อนหลัง ----------
  function paintDay() {
    const t = todayStr();
    $('hDate').max = t; $('hDate').value = S.date || t;
    const list = S.days.slice(); if (S.date && !list.includes(S.date)) list.push(S.date);
    $('hDays').innerHTML = '<option value="">วันนี้ (Real-time)</option>' + list.sort().reverse().map(x => '<option value="' + x + '">' + dayText(x) + '</option>').join('');
    $('hDays').value = S.date;
    $('hToday').hidden = !S.date; $('dayBar').classList.toggle('past', !!S.date);
    $('hNote').textContent = S.date ? 'กำลังดูข้อมูลย้อนหลัง ไม่ใช่ค่าปัจจุบัน' : '';
  }
  async function loadDays() {
    const key = S.order.join(',') + '|' + todayStr();
    if (!S.order.length || key === S.daysKey) return;
    S.daysKey = key;
    try { const r = await API.call('getHistoryDays', { display: code, ids: S.order }); S.days = r.days; paintDay(); }
    catch (e) { if (e.code !== 'OLD_BACKEND') S.daysKey = ''; }
  }
  function setDay(day, note) {
    const next = day && day < todayStr() ? day : '';
    if (next !== S.date) {
      S.date = next; S.order = []; S.vers = {}; S.data = {}; S.prev = {}; S.newUntil = {}; S.loaded = false;
      Object.assign(TB, { from: 0, to: null, page: 1 }); Object.assign(CV, { from: 0, to: null });
      render(); refreshNow();
    }
    paintDay(); if (note) $('hNote').textContent = note; tickClock();
  }
  $('hDate').addEventListener('change', e => setDay(e.target.value));
  $('hDays').addEventListener('change', e => setDay(e.target.value));
  $('hToday').onclick = () => setDay('');

  // ---------- Clock / status ----------
  function tickClock() {
    const now = new Date();
    $('time').textContent = hhmmss(now);
    $('date').textContent = now.toLocaleDateString('th-TH', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    const ok = S.lastOk && S.fails === 0 && Date.now() - S.lastOk < S.poll * 3000;
    $('pDb').className = 'pill ' + (ok ? 'on' : 'off');
    $('pDb').querySelector('b').textContent = ok ? 'ฐานข้อมูล: เชื่อมต่อ' : (S.lastOk ? 'ขาดการเชื่อมต่อ' : 'กำลังเชื่อมต่อ');
    $('pLive').className = 'pill ' + (!ok ? 'off' : S.date || !S.auto ? 'idle' : 'on');
    $('pLive').querySelector('b').textContent = !ok ? 'OFFLINE' : S.date ? 'ย้อนหลัง' : S.auto ? 'LIVE' : 'หยุดอัตโนมัติ';
    document.querySelectorAll('.new').forEach(el => { el.hidden = !(S.newUntil[el.dataset.id] > Date.now()); });
  }

  // ---------- Render ----------
  // ---------- ค่าเกินเกณฑ์: แถบแดง + เสียง + แจ้งเตือน ----------
  const AL = { ack: ls.get('chem_ack', {}), seen: ls.get('chem_seen', {}), sound: ls.get('chem_sound', true), ctx: null };
  const alShort = g => String(g || '').replace(/^น้ำหนัก\s*/, '').replace(/\s*\([^)]*\)\s*$/, '').trim();
  const alertText = a => 'ทะเบียน ' + (a.plate || '(ไม่ได้ระบุ)') + (a.type ? ' · ' + a.type : '') + ' · ' + a.col + ' ' + a.value + (a.side === 'over' ? ' เกินเกณฑ์ ' : ' ต่ำกว่าเกณฑ์ ') + a.limit + (a.at ? ' (รอบ ' + a.at + ')' : '');
  function alertItems() {
    const out = [];
    S.order.forEach(id => {
      const l = liveOf(id), t = tplOf(id); if (!l || !l.alerts || !t) return;
      const note = (t.config.alert && t.config.alert.note) || 'โปรดแจ้งชาวไร่ทันที';
      l.alerts.forEach(a => out.push(Object.assign({ id, tpl: t.name, note, uid: id + '|' + (l.day || '') + '|' + a.key }, a)));
    });
    return out;
  }
  function beep() {
    if (!AL.sound) return;
    try {
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
      const c = AL.ctx = AL.ctx || new C(); if (c.state === 'suspended') c.resume();
      [0, .35, .7].forEach(d => {
        const o = c.createOscillator(), g = c.createGain(), t0 = c.currentTime + d;
        o.type = 'square'; o.frequency.value = 880; g.gain.setValueAtTime(.0001, t0);
        g.gain.exponentialRampToValueAtTime(.22, t0 + .02); g.gain.exponentialRampToValueAtTime(.0001, t0 + .28);
        o.connect(g); g.connect(c.destination); o.start(t0); o.stop(t0 + .3);
      });
      $('soundHint').hidden = !(S.tv && c.state !== 'running');
    } catch (e) {}
  }
  function soundIcon() { $('soundBtn').innerHTML = icon(AL.sound ? 'volume-2' : 'volume-x'); $('soundBtn').title = AL.sound ? 'เสียงเตือน: เปิด' : 'เสียงเตือน: ปิด'; }
  $('soundBtn').onclick = () => { AL.sound = !AL.sound; ls.set('chem_sound', AL.sound); soundIcon(); if (AL.sound) beep(); };
  document.addEventListener('pointerdown', () => { if (AL.ctx && AL.ctx.state === 'suspended') AL.ctx.resume(); $('soundHint').hidden = true; });
  function paintAlerts() {
    const bar = $('alertBar'), now = Date.now();
    const items = S.loaded && !S.date ? alertItems() : [];
    let fresh = 0;
    items.forEach(a => { if (!AL.seen[a.uid]) { AL.seen[a.uid] = now; fresh++; notify('crit', a.tpl + ': ' + alertText(a)); } });
    if (fresh) {
      Object.keys(AL.seen).forEach(k => { if (now - AL.seen[k] > 3 * 864e5) { delete AL.seen[k]; delete AL.ack[k]; } });
      ls.set('chem_seen', AL.seen); beep();
    }
    const act = items.filter(a => (S.tv ? now - AL.seen[a.uid] < 30 * 60000 : !AL.ack[a.uid]));   // จอทีวีไม่มีคนกด: แสดงรายการที่เพิ่งพบใน 30 นาที
    bar.hidden = !act.length;
    if (!act.length) { bar.innerHTML = ''; return; }
    bar.innerHTML = '<div class="al-h">' + icon('triangle-alert') + '<b>ค่าเกินเกณฑ์ ' + act.length + ' รายการ</b><span>' + esc(act[0].note) + '</span>' +
      (S.tv ? '' : '<button class="btn" id="alAll" type="button">รับทราบทั้งหมด</button>') + '</div><ul>' +
      act.map(a => '<li><span class="al-t">' + esc(alertText(a)) + '</span><em>' + esc(a.tpl) + '</em>' + (S.tv ? '' : '<button class="btn" type="button" data-ack="' + esc(a.uid) + '">รับทราบ</button>') + '</li>').join('') + '</ul>';
    const done = uids => { uids.forEach(u => { AL.ack[u] = Date.now(); }); ls.set('chem_ack', AL.ack); paintAlerts(); if (S.view === 'trucks') render(); };
    bar.querySelectorAll('[data-ack]').forEach(b => b.onclick = () => done([b.dataset.ack]));
    const all = $('alAll'); if (all) all.onclick = () => done(act.map(a => a.uid));
  }

  // ---------- หน้า "รายคัน": การ์ดต่อรอบเก็บตัวอย่าง (ผลวิเคราะห์ที่มีคอลัมน์ทะเบียน + หัวกลุ่ม) ----------
  function truckModel(t) {
    const cols = t && t.config && t.config.columns; if (!cols) return null;
    if (!cols.some((c, i) => i && /ทะเบียน/.test(c.label)) || !cols.some(c => colGrp(c).length)) return null;
    const groups = []; let pre = [];
    cols.forEach((c, ci) => {
      if (!ci) return;
      const g = colGrp(c)[0];
      if (!g) { pre.push(ci); return; }
      let G = groups[groups.length - 1];
      if (!G || G.name !== g) { G = { name: g, cols: [], pre }; pre = []; groups.push(G); }
      G.cols.push(ci);
    });
    return groups.length ? groups : null;
  }
  const hasTrucks = () => S.order.some(id => truckModel(tplOf(id)));
  function truckSection(id) {
    const t = tplOf(id), G = truckModel(t), l = liveOf(id), mk = marker(t), has = v => v !== '' && v != null && v !== mk;
    const als = {}; (l.alerts || []).forEach(a => { (als[a.ri + '|' + a.ci] = als[a.ri + '|' + a.ci] || a); });
    const cards = [];
    l.table.rows.forEach((r, ri) => {
      if (r.t !== 'data') return;
      const blocks = G.filter(g => g.cols.some(ci => has(r.c[ci])) || g.pre.some(ci => has(r.c[ci])));
      if (!blocks.length) return;
      let bad = 0;
      const html = blocks.map(g => {
        const plateCi = g.pre.filter(ci => /ทะเบียน/.test(t.config.columns[ci].label))[0];
        const others = g.pre.filter(ci => ci !== plateCi && has(r.c[ci]));
        const chips = g.cols.map(ci => {
          const v = r.c[ci], st = stOf(t, ci, v), a = als[ri + '|' + ci]; if (a) bad++;
          return '<div class="chip2 ' + (a ? 'crit' : st) + '"><span>' + esc(t.config.columns[ci].label) + '</span><b>' + (has(v) ? esc(v) : '–') + '</b>' +
            (a ? '<em>' + (a.side === 'over' ? 'เกิน ' : 'ต่ำกว่า ') + esc(a.limit) + '</em>' : '') + '</div>';
        }).join('');
        return '<div class="tkb"><div class="tkt">' + esc(alShort(g.name)) + '</div><div class="plate">' + icon('truck') + '<b>' + (plateCi && has(r.c[plateCi]) ? esc(r.c[plateCi]) : 'ไม่ระบุทะเบียน') + '</b>' +
          others.map(ci => '<span class="q">' + esc(t.config.columns[ci].label.replace(/\s*\(\d+\)$/, '')) + ' ' + esc(r.c[ci]) + '</span>').join('') + '</div><div class="chips2">' + chips + '</div></div>';
      }).join('');
      cards.push('<article class="tk' + (bad ? ' bad' : '') + '"><header><b class="tm">' + esc(rowName(r, ri)) + '</b>' + (bad ? '<span class="tb-bad">' + icon('triangle-alert') + 'เกินเกณฑ์ ' + bad + ' ค่า · ' + esc((t.config.alert && t.config.alert.note) || 'โปรดแจ้งชาวไร่ทันที') + '</span>' : '<span class="tb-ok">อยู่ในเกณฑ์</span>') + '</header><div class="tkbs">' + html + '</div></article>');
    });
    return '<section class="card"><div class="card-h"><h2>' + icon('truck') + esc(t.name) + ' · รายคัน</h2><span class="meta sp">' + pubText(l) + '</span></div>' +
      (cards.length ? '<div class="tks">' + cards.reverse().join('') + '</div>' : '<div class="empty">ยังไม่มีรอบที่กรอกผล</div>') + '</section>';
  }
  function vTrucks(v) {
    const have = S.order.filter(id => tplOf(id) && liveOf(id)), tr = have.filter(id => truckModel(tplOf(id))), oth = have.filter(id => !truckModel(tplOf(id)));
    v.innerHTML = (oth.length ? '<section class="panels">' + oth.map(panelHtml).join('') + '</section>' : '') + tr.map(truckSection).join('') +
      (have.length ? '' : '<div class="card"><div class="empty">' + noData() + '</div></div>');
    fitAll();
  }

  function render() {
    const v = $('view');
    syncNav(); paintAlerts();
    if (!code) { v.innerHTML = state('building-2', 'ยังไม่ได้เลือกแผนก', 'กลับไปหน้าแรกแล้วเลือกแผนกของคุณ', '<a class="btn go" href="index.html">เลือกแผนก</a>'); return; }
    if (!S.loaded) {
      v.innerHTML = S.fails && !S.lastOk
        ? state('wifi-off', 'เชื่อมต่อไม่ได้', esc(S.err), '<button class="btn go" id="retry" type="button">ลองอีกครั้ง</button>', 'err')
        : '<div class="kpis">' + '<div class="sk"></div>'.repeat(6) + '</div><div class="sk tall"></div>';
      const rt = $('retry'); if (rt) rt.onclick = refreshNow;
      return;
    }
    if (!S.order.length) { v.innerHTML = state('flask-conical', 'ยังไม่มีผลวิเคราะห์ในแผนกนี้', 'กด Settings เพื่อเลือกผลวิเคราะห์ที่ต้องการดู', '<button class="btn go" id="emptySet" type="button">เปิดตั้งค่า</button>'); const b = $('emptySet'); if (b) b.onclick = openSettings; return; }
    const view = S.tv ? (hasTrucks() ? 'trucks' : 'live') : S.view === 'trucks' && !hasTrucks() ? 'dashboard' : S.view;
    ({ dashboard: vDashboard, live: vLive, table: vTable, chart: vChart, trucks: vTrucks }[view] || vDashboard)(v);
    fitAll(); tickClock();
  }
  function syncNav() {
    const ht = S.loaded && hasTrucks();
    document.querySelectorAll('[data-view=trucks],[data-seg=trucks]').forEach(el => { el.hidden = !ht; });
    document.querySelectorAll('#nav a[data-view]').forEach(a => a.classList.toggle('active', a.dataset.view === S.view));
    document.querySelectorAll('#seg button').forEach(b => b.classList.toggle('on', b.dataset.seg === S.hash));
  }

  // --- KPI cards
  function kpis() {
    let done = 0, wait = 0, abn = 0, last = 0;
    S.order.forEach(id => {
      const t = tplOf(id), l = liveOf(id); if (!l) return;
      if (!l.rolled) last = Math.max(last, +new Date(l.publishedAt));
      l.table.rows.forEach(r => { if (r.t !== 'data') return; isFilled(r, t) ? done++ : wait++; r.c.forEach((v, ci) => { if (ci && stOf(t, ci, v) === 'crit') abn++; }); });
    });
    const ok = S.lastOk && S.fails === 0;
    const lim = hasLimits();
    return [
      { k: 'n', ic: 'flask-conical', l: 'รายการวิเคราะห์ที่แสดง', v: S.order.length, s: 'ประเภทผลวิเคราะห์' },
      { k: 'done', ic: 'circle-check', c: 'ok', l: 'ตัวอย่างที่ตรวจแล้ว', v: done, s: 'แถวที่มีผลวิเคราะห์' },
      { k: 'wait', ic: 'clock', c: 'warn', l: 'รอผลวิเคราะห์', v: wait, s: 'แถวที่ยังไม่มีผล' },
      { k: 'abn', ic: 'triangle-alert', c: lim && abn ? 'crit' : '', l: 'รายการผิดปกติ', v: lim ? abn : '—', s: lim ? 'ช่องที่เกินช่วงควบคุม' : 'ยังไม่ได้ตั้งช่วงควบคุม' },
      { k: 'last', ic: 'activity', l: 'อัปเดตล่าสุด', v: last ? hhmmss(new Date(last)) : '—', s: last ? new Date(last).toLocaleDateString('th-TH') : 'ยังไม่มีการเผยแพร่', sm: true },
      { k: 'sys', ic: ok ? 'wifi' : 'wifi-off', c: ok ? 'ok' : 'crit', l: 'สถานะระบบ', v: ok ? 'ONLINE' : 'OFFLINE', s: 'ตรวจทุก ' + S.poll + ' วินาที', sm: true }
    ];
  }
  const kpiHtml = () => kpis().map(k => '<article class="card kpi"><div class="kpi-ic ' + (k.c || '') + '">' + icon(k.ic) + '</div><div><div class="kpi-l">' + k.l +
    '</div><div class="kpi-v ' + (k.sm ? 'sm' : '') + '" data-k="' + k.k + '"' + (typeof k.v === 'number' ? ' data-to="' + k.v + '"' : '') + '>' + (typeof k.v === 'number' ? 0 : k.v) + '</div><div class="kpi-s">' + k.s + '</div></div></article>').join('');
  function countUp() {
    document.querySelectorAll('.kpi-v[data-to]').forEach(el => {
      const to = +el.dataset.to, key = el.dataset.k, from = S.kv[key] == null ? 0 : S.kv[key]; S.kv[key] = to;
      if (from === to || matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = to.toLocaleString('th-TH'); return; }
      const t0 = performance.now();
      requestAnimationFrame(function step(t) {
        const p = Math.min(1, (t - t0) / 600), e = 1 - Math.pow(1 - p, 3);
        el.textContent = Math.round(from + (to - from) * e).toLocaleString('th-TH');
        if (p < 1) requestAnimationFrame(step);
      });
    });
  }

  // --- Latest tiles (card view)
  function tilesHtml(id) {
    const t = tplOf(id), l = liveOf(id), lt = l && latest(id);
    const wrap = (extra, body) => '<div class="lt-set"><div class="lt-h"><b>' + esc(t.name) + '</b>' + extra + '</div>' + body + '</div>';
    if (!l) return wrap('', '<div class="empty">' + noData() + '</div>');
    if (!lt) return wrap('', '<div class="empty">ยังไม่มีรอบที่มีผลวิเคราะห์</div>');
    const row = l.table.rows[lt.i], prow = lt.j >= 0 ? l.table.rows[lt.j] : null, prev = S.prev[id];
    let tiles = '';
    t.config.columns.forEach((c, ci) => {
      if (!ci) return;
      const v = row.c[ci], st = stOf(t, ci, v);
      const chg = prev && prev.rows[lt.i] && prev.rows[lt.i].c[ci] !== v;
      let dl = '&nbsp;';
      if (prow && num(v) !== null && num(prow.c[ci]) !== null) {
        const d = num(v) - num(prow.c[ci]), dp = Math.max(decs(v), decs(prow.c[ci]));
        dl = d === 0 ? 'เท่ารอบ ' + esc(rowName(prow, l.table.rows.indexOf(prow))) : icon(d > 0 ? 'arrow-up' : 'arrow-down') + (d > 0 ? '+' : '') + d.toFixed(dp) + ' จากรอบ ' + esc(rowName(prow, l.table.rows.indexOf(prow)));
      }
      tiles += '<div class="tile ' + (st ? 'st-' + st : '') + (chg ? ' chg' : '') + '"><div class="l">' + esc(colTitle(c)) + '</div><div class="v">' + (v === '' || v === marker(t) ? '—' : esc(v)) + '</div><div class="dl">' + dl + '</div></div>';
    });
    return wrap('<span class="meta">รอบ ' + esc(rowName(row, l.table.rows.indexOf(row))) + '</span><span class="new" data-id="' + esc(id) + '" hidden>ใหม่</span>', '<div class="tiles">' + tiles + '</div>');
  }
  const latestCard = () => '<section class="card"><div class="card-h"><h2>' + icon('activity') + 'ค่าล่าสุดแบบเรียลไทม์</h2><span class="meta sp">รอบล่าสุดที่มีผลของแต่ละรายการ</span></div><div class="card-b">' + S.order.map(tilesHtml).join('') + '</div></section>';

  // --- Table panels
  function visibleRows(id) {
    const t = tplOf(id), rows = liveOf(id).table.rows; let list = [], sums = [];
    rows.forEach((r, ri) => (r.t === 'summary' ? sums : list).push({ r, ri }));
    if (CFG.onlyAbn) return { list: list.filter(x => x.r.c.some((v, ci) => ci && ['warn', 'crit'].indexOf(stOf(t, ci, v)) >= 0)), sums: [] };
    if (CFG.onlyLatest) return { list: list.filter(x => isFilled(x.r, t)).slice(-1), sums: [] };
    if (CFG.maxRows > 0) list = list.filter(x => isFilled(x.r, t)).slice(-CFG.maxRows);
    return { list, sums };
  }
  function cellCls(t, id, x, v, ci) {
    const c = [], prev = S.prev[id];
    if (v === marker(t)) c.push('e');
    const st = ci ? stOf(t, ci, v) : ''; if (st) c.push('st-' + st);
    if (prev && prev.rows[x.ri] && prev.rows[x.ri].c[ci] !== v) c.push('chg');
    return c.join(' ');
  }
  function tableHtml(id) {
    const t = tplOf(id), cols = t.config.columns, vr = visibleRows(id);
    const tr = (x, cls) => '<tr class="' + cls + '" data-ri="' + x.ri + '" data-id="' + esc(id) + '">' + rnTd(t, x) + x.r.c.map((v, ci) => '<td class="' + cellCls(t, id, x, v, ci) + '">' + esc(v) + '</td>').join('') + '</tr>';
    return '<table class="dt">' + theadHtml(cols, { lead: rnTh(t) }) + '<tbody>' +
      vr.list.map(x => tr(x, 'click')).join('') +
      (vr.list.length ? '' : '<tr><td colspan="' + (cols.length + (hasRn(t) ? 1 : 0)) + '" class="e" style="text-align:center">ไม่มีแถวที่ตรงกับเงื่อนไข</td></tr>') +
      vr.sums.map(x => tr(x, 'sum')).join('') + '</tbody></table>';
  }
  function panelHtml(id) {
    const t = tplOf(id), l = liveOf(id);
    const head = '<div class="card-h"><h2>' + icon('flask-conical') + esc(t.name) + '</h2>' + (l ? '<span class="new" data-id="' + esc(id) + '" hidden>ใหม่</span><span class="meta sp">' + pubText(l) + '</span><span class="meta">รับข้อมูล ' + hhmmss(new Date(S.recv[id] || Date.now())) + '</span>' : '') + '</div>';
    return '<article class="card pn">' + head + (l ? '<div class="tw">' + tableHtml(id) + '</div>' : '<div class="empty">' + noData() + '</div>') + '</article>';
  }

  // --- Dashboard chart card
  function chartCard() {
    const ids = S.order.filter(i => liveOf(i) && numCols(i).length); if (!ids.length) return '';
    if (!ids.includes(DB.id)) DB.id = ids[0];
    const cols = numCols(DB.id); if (!cols.includes(DB.col)) DB.col = cols[0];
    const t = tplOf(DB.id);
    return '<section class="card"><div class="card-h"><h2>' + icon('trending-up') + 'แนวโน้มผลวิเคราะห์</h2><span class="sp"></span>' +
      (ids.length > 1 ? '<select id="dbTpl">' + ids.map(i => '<option value="' + esc(i) + '"' + (i === DB.id ? ' selected' : '') + '>' + esc(tplOf(i).name) + '</option>').join('') + '</select>' : '') +
      '<select id="dbCol">' + cols.map(ci => '<option value="' + ci + '"' + (ci === DB.col ? ' selected' : '') + '>' + esc(colTitle(t.config.columns[ci])) + '</option>').join('') + '</select></div>' +
      '<div class="card-b"><div class="chart-box"><canvas id="dbCanvas"></canvas></div></div></section>';
  }

  function vDashboard(v) {
    const parts = []; if (CFG.latest) parts.push(latestCard()); if (CFG.chart) { const c = chartCard(); if (c) parts.push(c); }
    let h = '';
    if (CFG.cards) h += '<section class="kpis">' + kpiHtml() + '</section>';
    if (parts.length) h += '<section class="' + (parts.length > 1 ? 'two-col' : '') + '">' + parts.join('') + '</section>';
    if (CFG.tables) h += '<section class="panels">' + S.order.map(panelHtml).join('') + '</section>';
    v.innerHTML = h || state('sliders-horizontal', 'ซ่อนทุกส่วนอยู่', 'เปิดการแสดงผลที่ต้องการในตั้งค่า', '<button class="btn go" id="emptySet" type="button">เปิดตั้งค่า</button>');
    const es = $('emptySet'); if (es) es.onclick = openSettings;
    countUp();
    if ($('dbCanvas')) {
      drawChart('dbCanvas', DB.id, [DB.col], {});
      if ($('dbTpl')) $('dbTpl').onchange = e => { DB.id = e.target.value; DB.col = null; render(); };
      $('dbCol').onchange = e => { DB.col = +e.target.value; render(); };
    }
  }

  // --- Live view
  function vLive(v) {
    const mode = S.tv ? 'tables' : S.liveMode;
    v.innerHTML = mode === 'cards' ? latestCard() : '<section class="panels">' + S.order.map(panelHtml).join('') + '</section>';
  }
  function fitAll() {
    document.querySelectorAll('.pn .tw').forEach(w => {
      const tb = w.querySelector('table'); if (!tb) return;
      if (!S.tv) { tb.style.fontSize = ''; return; }
      tb.style.fontSize = Math.max(11, Math.min(w.clientHeight / tb.rows.length / 1.95, w.clientWidth / tb.rows[0].cells.length / 4.5, 72)) + 'px';
    });
  }

  // --- Table view
  function tbRows() {
    const t = tplOf(TB.id), all = liveOf(TB.id).table.rows.map((r, ri) => ({ r, ri }));
    const data = all.filter(x => x.r.t === 'data'), sums = all.filter(x => x.r.t === 'summary');
    let list = data.slice(TB.from, TB.to == null ? data.length : TB.to + 1);
    const q = TB.q.trim().toLowerCase();
    if (q) list = list.filter(x => x.r.c.join(' ').toLowerCase().indexOf(q) >= 0);
    if (TB.status) list = list.filter(x => x.r.c.some((v, ci) => ci && stOf(t, ci, v) === TB.status));
    if (TB.col >= 0) {
      const cmp = (a, b) => { const x = num(a), y = num(b); return x !== null && y !== null ? x - y : String(a).localeCompare(String(b), 'th'); };
      list = list.slice().sort((a, b) => cmp(a.r.c[TB.col], b.r.c[TB.col]) * TB.dir);
    }
    return { list, sums };
  }
  function tbBody() {
    const t = tplOf(TB.id), cols = t.config.columns, { list, sums } = tbRows();
    const pages = Math.max(1, Math.ceil(list.length / TB.size)); TB.page = Math.min(TB.page, pages);
    const s = (TB.page - 1) * TB.size, part = list.slice(s, s + TB.size);
    const tr = (x, cls) => '<tr class="' + cls + '" data-ri="' + x.ri + '" data-id="' + esc(TB.id) + '">' + rnTd(t, x) + x.r.c.map((v, ci) => '<td class="' + cellCls(t, TB.id, x, v, ci) + '">' + esc(v) + '</td>').join('') + '</tr>';
    $('tbBody').innerHTML = '<div class="tw"><table class="dt">' + theadHtml(cols, { lead: rnTh(t), cell: (c, ci) => ({ cls: 'sortable', attrs: ' data-ci="' + ci + '"', html: esc(c.label) + (TB.col === ci ? (TB.dir > 0 ? ' ▲' : ' ▼') : '') }) }) + '<tbody>' +
      part.map(x => tr(x, 'click')).join('') + (part.length ? '' : '<tr><td colspan="' + (cols.length + (hasRn(t) ? 1 : 0)) + '" class="e" style="text-align:center">ไม่พบข้อมูลที่ตรงกับเงื่อนไข</td></tr>') + sums.map(x => tr(x, 'sum')).join('') + '</tbody></table></div>' +
      '<div class="pager"><span class="meta">แสดง ' + (list.length ? s + 1 : 0) + '–' + (s + part.length) + ' จาก ' + list.length + ' แถว</span><span class="sp"></span>' +
      '<select id="pgSize">' + [10, 15, 25, 50].map(n => '<option' + (n === TB.size ? ' selected' : '') + '>' + n + '</option>').join('') + '</select>' +
      '<button class="btn" id="pgPrev" type="button"' + (TB.page <= 1 ? ' disabled' : '') + '>ก่อนหน้า</button><span class="meta">หน้า ' + TB.page + '/' + pages + '</span>' +
      '<button class="btn" id="pgNext" type="button"' + (TB.page >= pages ? ' disabled' : '') + '>ถัดไป</button></div>';
    $('tbBody').querySelectorAll('th.sortable').forEach(th => th.onclick = () => { const ci = +th.dataset.ci; TB.dir = TB.col === ci ? -TB.dir : 1; TB.col = ci; tbBody(); });
    $('pgSize').onchange = e => { TB.size = +e.target.value; TB.page = 1; tbBody(); };
    $('pgPrev').onclick = () => { TB.page--; tbBody(); }; $('pgNext').onclick = () => { TB.page++; tbBody(); };
  }
  function vTable(v) {
    if (!TB.id || !tplOf(TB.id)) { TB.id = S.order[0]; TB.from = 0; TB.to = null; }
    const t = tplOf(TB.id), l = liveOf(TB.id);
    const chips = [];
    if (TB.from > 0 || TB.to != null) chips.push('ช่วงเวลา ' + esc(dataRows(TB.id)[TB.from].c[0]) + ' – ' + esc(dataRows(TB.id)[TB.to == null ? dataRows(TB.id).length - 1 : TB.to].c[0]));
    if (TB.status) chips.push('สถานะ: ' + { ok: 'ปกติ', warn: 'เฝ้าระวัง', crit: 'ผิดปกติ' }[TB.status]);
    v.innerHTML = '<section class="card"><div class="card-h"><h2>' + icon('table-2') + 'ตารางผลวิเคราะห์</h2>' +
      (S.order.length > 1 ? '<div class="tabs">' + S.order.map(i => '<button type="button" data-t="' + esc(i) + '" class="' + (i === TB.id ? 'on' : '') + '">' + esc(tplOf(i).name) + '</button>').join('') + '</div>' : '') +
      '<span class="new" data-id="' + esc(TB.id) + '" hidden>ใหม่</span>' + (l ? '<span class="meta sp">' + pubText(l) + '</span>' : '') + '</div>' +
      (l ? '<div class="tools"><label class="search">' + icon('search') + '<input id="tbQ" type="search" placeholder="ค้นหาในตาราง" value="' + esc(TB.q) + '"></label><div class="chips">' + chips.map(c => '<span class="chip">' + c + '</span>').join('') + '</div><span class="sp"></span>' +
        '<button class="btn" id="exCsv" type="button">' + icon('download') + '<span>Export Excel</span></button><button class="btn" id="exPdf" type="button">' + icon('printer') + '<span>Export PDF</span></button></div><div id="tbBody"></div>'
        : '<div class="empty">' + noData() + '</div>') + '</section>';
    v.querySelectorAll('.tabs button').forEach(b => b.onclick = () => { TB.id = b.dataset.t; TB.from = 0; TB.to = null; TB.page = 1; TB.col = -1; render(); });
    if (!l) return;
    $('tbQ').oninput = e => { TB.q = e.target.value; TB.page = 1; tbBody(); };
    $('exCsv').onclick = exportCsv; $('exPdf').onclick = () => window.print();
    tbBody();
  }
  function exportCsv() {
    const t = tplOf(TB.id), { list, sums } = tbRows(), q = s => '"' + String(s).replace(/"/g, '""') + '"';
    const lines = [t.config.columns.map(c => q(colTitle(c))).join(',')].concat(list.concat(sums).map(x => x.r.c.map(q).join(',')));
    const d = S.date ? new Date(S.date + 'T00:00') : new Date(), p = n => String(n).padStart(2, '0');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    a.download = t.name + '_' + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + (S.date ? '' : '_' + p(d.getHours()) + p(d.getMinutes())) + '.csv';
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  // --- Chart view
  function vChart(v) {
    const ids = S.order.filter(i => liveOf(i) && numCols(i).length);
    if (!ids.length) { v.innerHTML = state('chart-line', 'ยังไม่มีข้อมูลตัวเลขสำหรับกราฟ', 'เมื่อมีผลวิเคราะห์ที่เผยแพร่แล้ว กราฟจะแสดงที่นี่'); return; }
    if (!ids.includes(CV.id)) { CV.id = ids[0]; CV.cols = []; CV.from = 0; CV.to = null; }
    const cols = numCols(CV.id), t = tplOf(CV.id), rows = dataRows(CV.id);
    const key = c => t.config.columns[c].key, saveCv = () => ls.set('chem_chart_' + code + '_' + CV.id, { cols: CV.cols.map(key), mode: CV.mode });
    CV.cols = CV.cols.filter(c => cols.includes(c));
    if (!CV.cols.length) {                        // จำค่าที่ติ๊กไว้ของผลวิเคราะห์นี้ (เก็บในเบราว์เซอร์)
      const m = ls.get('chem_chart_' + code + '_' + CV.id, null);
      CV.mode = (m && m.mode) || ''; CV.cols = cols.filter(c => m && m.cols.includes(key(c)));
      if (!CV.cols.length) CV.cols = [cols[0]];
    }
    const split = CV.cols.length > 1 && (CV.mode ? CV.mode === 'split' : CV.cols.length > 3);   // เกิน 3 ค่า แยกกราฟให้อ่านง่าย
    if (CV.to != null && CV.to >= rows.length) CV.to = null;
    const opt = (r, sel) => r.map((x, i) => '<option value="' + i + '"' + (i === sel ? ' selected' : '') + '>' + esc(rowName(x, i)) + '</option>').join('');
    v.innerHTML = '<section class="card"><div class="card-h"><h2>' + icon('chart-line') + 'กราฟและสถิติ</h2><span class="sp"></span><div class="tabs" id="cvType"><button type="button" data-ty="line" class="' + (CV.type === 'line' ? 'on' : '') + '">เส้น</button><button type="button" data-ty="bar" class="' + (CV.type === 'bar' ? 'on' : '') + '">แท่ง</button></div></div>' +
      '<div class="opts">' + (ids.length > 1 ? '<select id="cvTpl">' + ids.map(i => '<option value="' + esc(i) + '"' + (i === CV.id ? ' selected' : '') + '>' + esc(tplOf(i).name) + '</option>').join('') + '</select>' : '') +
      cols.map(ci => '<label><input type="checkbox" class="cvc" value="' + ci + '"' + (CV.cols.includes(ci) ? ' checked' : '') + '> ' + esc(colTitle(t.config.columns[ci])) + '</label>').join('') +
      '<span class="sp"></span><label>ตั้งแต่ <select id="cvFrom">' + opt(rows, CV.from) + '</select></label><label>ถึง <select id="cvTo">' + opt(rows, CV.to == null ? rows.length - 1 : CV.to) + '</select></label></div>' +
      '<div class="opts"><button class="btn" id="cvAll" type="button">เลือกทั้งหมด</button><button class="btn" id="cvNone" type="button">เหลือค่าเดียว</button><span class="meta">เลือกอยู่ ' + CV.cols.length + ' จาก ' + cols.length + ' ค่า</span><span class="sp"></span>' +
      (CV.cols.length > 1 ? '<div class="tabs" id="cvMode"><button type="button" data-m="one" class="' + (split ? '' : 'on') + '">รวมกราฟเดียว</button><button type="button" data-m="split" class="' + (split ? 'on' : '') + '">แยกกราฟ</button></div>' : '') + '</div>' +
      '<div class="card-b">' + (split ? '<div class="chart-grid">' + CV.cols.map((ci, k) => '<div class="chart-cell"><b>' + esc(colTitle(t.config.columns[ci])) + '</b><div class="chart-box sm"><canvas id="cvm' + k + '"></canvas></div></div>').join('') + '</div>'
        : '<div class="chart-box"><canvas id="cvCanvas"></canvas></div>' + (CV.cols.length > 3 ? '<p class="hint">แต่ละเส้นใช้สเกลของตัวเอง ชี้ที่กราฟเพื่อดูค่าจริง</p>' : '')) + '<div class="stats" id="cvStats"></div><p class="hint" style="margin-top:10px">สถิติคำนวณจากแถวที่มีค่าตัวเลขในช่วงที่เลือก (ไม่รวมค่า E และช่องว่าง) ไม่ใช่ค่าเฉลี่ยของแผนกเคมี</p></div></section>';
    $('cvType').querySelectorAll('button').forEach(b => b.onclick = () => { CV.type = b.dataset.ty; render(); });
    if ($('cvTpl')) $('cvTpl').onchange = e => { CV.id = e.target.value; CV.cols = []; CV.from = 0; CV.to = null; render(); };
    v.querySelectorAll('.cvc').forEach(c => c.onchange = () => { const sel = [].map.call(v.querySelectorAll('.cvc:checked'), x => +x.value); if (!sel.length) { c.checked = true; return; } CV.cols = sel; saveCv(); render(); });
    $('cvAll').onclick = () => { CV.cols = cols.slice(); saveCv(); render(); };
    $('cvNone').onclick = () => { CV.cols = [CV.cols[0]]; saveCv(); render(); };
    if ($('cvMode')) $('cvMode').querySelectorAll('button').forEach(b => b.onclick = () => { CV.mode = b.dataset.m; saveCv(); render(); });
    $('cvFrom').onchange = e => { CV.from = +e.target.value; if (CV.to != null && CV.to < CV.from) CV.to = CV.from; render(); };
    $('cvTo').onchange = e => { CV.to = +e.target.value; if (CV.to < CV.from) CV.from = CV.to; render(); };
    Object.keys(CH).forEach(k => { if (!CH[k].canvas || !CH[k].canvas.isConnected) { CH[k].destroy(); delete CH[k]; } });
    const co = { from: CV.from, to: CV.to, type: CV.type };
    if (split) CV.cols.forEach((ci, k) => drawChart('cvm' + k, CV.id, [ci], Object.assign({ color: k }, co)));
    else drawChart('cvCanvas', CV.id, CV.cols, co);
    const sel = rows.slice(CV.from, (CV.to == null ? rows.length : CV.to + 1));
    $('cvStats').innerHTML = CV.cols.map(ci => {
      const vals = sel.map(r => num(r.c[ci])).filter(x => x !== null), dp = Math.max.apply(null, sel.map(r => decs(r.c[ci])));
      const f = n => n.toFixed(dp);
      return '<div class="stat"><b>' + esc(colTitle(t.config.columns[ci])) + '</b><dl><dt>จำนวนค่า</dt><dd>' + vals.length + '</dd><dt>ต่ำสุด</dt><dd>' + (vals.length ? f(Math.min.apply(null, vals)) : '—') + '</dd><dt>สูงสุด</dt><dd>' + (vals.length ? f(Math.max.apply(null, vals)) : '—') + '</dd><dt>เฉลี่ย</dt><dd>' + (vals.length ? f(vals.reduce((a, b) => a + b, 0) / vals.length) : '—') + '</dd></dl></div>';
    }).join('');
  }

  function drawChart(cid, id, cols, o) {
    const cv = $(cid); if (!cv || !window.Chart) return;
    if (CH[cid]) { CH[cid].destroy(); delete CH[cid]; }
    const t = tplOf(id), rows = dataRows(id), a = o.from || 0, b = o.to == null ? rows.length - 1 : o.to, sel = rows.slice(a, b + 1);
    const css = getComputedStyle(document.documentElement), c = n => css.getPropertyValue(n).trim();
    const base = [c('--cyan'), c('--blue'), c('--warn'), c('--ok'), '#a78bfa', '#f472b6', '#fb923c', '#2dd4bf', '#f87171', '#a3e635'], pal = cols.map((_, k) => base[(k + (o.color || 0)) % base.length]), muted = c('--muted'), gridc = 'rgba(138,164,196,.16)', bar = o.type === 'bar';
    const scales = { x: { ticks: { color: muted }, grid: { color: gridc } } };
    cols.forEach((ci, k) => { scales['y' + k] = { display: cols.length <= 3 || k === 0, position: k % 2 ? 'right' : 'left', ticks: { display: cols.length <= 3, color: cols.length > 1 ? pal[k] : muted }, grid: { color: gridc, drawOnChartArea: k === 0 }, title: { display: cols.length > 1 && cols.length <= 3, text: colTitle(t.config.columns[ci]), color: pal[k] } }; });
    Chart.defaults.font.family = "'Sarabun', sans-serif";
    CH[cid] = new Chart(cv, {
      type: bar ? 'bar' : 'line',
      data: { labels: sel.map((r, i) => rowName(r, i + a)), datasets: cols.map((ci, k) => ({
        label: colTitle(t.config.columns[ci]), data: sel.map(r => num(r.c[ci])), yAxisID: 'y' + k,
        borderColor: pal[k], backgroundColor: bar ? pal[k] + 'aa' : pal[k] + '22', fill: !bar && cols.length === 1, tension: .3, borderWidth: 2, spanGaps: false,
        pointBackgroundColor: pal[k], pointRadius: sel.map((_, i) => (o.hi === i + a ? 8 : 3.5)) })) },
      options: { responsive: true, maintainAspectRatio: false, animation: { duration: 450 }, interaction: { mode: 'index', intersect: false },
        plugins: { legend: { display: cols.length > 1, labels: { color: c('--text') } } }, scales }
    });
  }

  // ---------- Popups ----------
  const dlg = id => $(id);
  function openDetail(id, ri) {
    const t = tplOf(id), l = liveOf(id); if (!l) return;
    const row = l.table.rows[ri]; if (!row) return;
    $('dtTitle').textContent = t.name + ' · ' + (row.t === 'data' ? (hasRn(t) ? 'ลำดับ ' + (ri + 1) + (row.c[0] ? ' · ' + row.c[0] : '') : row.c[0]) : row.c[0]);
    $('dtGrid').innerHTML = t.config.columns.map((c, ci) => { const v = row.c[ci], st = ci ? stOf(t, ci, v) : ''; return '<div class="tile ' + (st ? 'st-' + st : '') + '"><div class="l">' + esc(colTitle(c)) + '</div><div class="v" style="font-size:1.6rem">' + (v === '' ? '—' : esc(v)) + '</div></div>'; }).join('');
    const cols = numCols(id), hi = row.t === 'data' ? l.table.rows.slice(0, ri).filter(r => r.t === 'data').length : null;
    const box = $('dtCanvas').closest('.chart-box');
    $('dtCol').parentNode.hidden = box.hidden = !cols.length;
    if (cols.length) {
      $('dtCol').innerHTML = cols.map(ci => '<option value="' + ci + '">' + esc(colTitle(t.config.columns[ci])) + '</option>').join('');
      const draw = () => drawChart('dtCanvas', id, [+$('dtCol').value], { hi });
      $('dtCol').onchange = draw; dlg('dlgDetail').showModal(); draw();
    } else dlg('dlgDetail').showModal();
  }
  $('view').addEventListener('click', e => { const tr = e.target.closest('tr.click, tr.sum'); if (tr && tr.dataset.id) openDetail(tr.dataset.id, +tr.dataset.ri); });

  function openSettings() {
    $('cfCards').checked = CFG.cards; $('cfLatest').checked = CFG.latest; $('cfChart').checked = CFG.chart; $('cfTables').checked = CFG.tables;
    $('cfOnlyLatest').checked = CFG.onlyLatest; $('cfOnlyAbn').checked = CFG.onlyAbn && hasLimits(); $('cfMax').value = String(CFG.maxRows);
    $('cfOnlyAbn').disabled = !hasLimits(); $('cfAbnNote').textContent = hasLimits() ? '' : '(ยังไม่ได้ตั้งช่วงควบคุม)';
    $('cfPick').innerHTML = S.available.map(a => '<label><input type="checkbox" value="' + esc(a.id) + '"' + (S.order.indexOf(a.id) >= 0 ? ' checked' : '') + '> ' + esc(a.name) + '</label>').join('') || '<p class="hint">ยังไม่มีผลวิเคราะห์ให้เลือก</p>';
    $('cfMsg').textContent = ''; dlg('dlgSettings').showModal();
  }
  $('cfSave').onclick = () => {
    const ids = [].map.call($('cfPick').querySelectorAll('input:checked'), x => x.value);
    if (S.available.length && !ids.length) { $('cfMsg').textContent = 'เลือกผลวิเคราะห์อย่างน้อย 1 รายการ'; return; }
    CFG = { cards: $('cfCards').checked, latest: $('cfLatest').checked, chart: $('cfChart').checked, tables: $('cfTables').checked,
      onlyLatest: $('cfOnlyLatest').checked, onlyAbn: $('cfOnlyAbn').checked, maxRows: +$('cfMax').value };
    ls.set('chem_cfg_' + code, CFG);
    const changed = JSON.stringify(ids) !== JSON.stringify(S.order); if (ids.length) savePick(ids);
    dlg('dlgSettings').close(); changed ? refreshNow() : render();
  };
  $('cfReset').onclick = () => { CFG = Object.assign({}, CFG0); ls.del('chem_cfg_' + code); savePick([]); dlg('dlgSettings').close(); refreshNow(); render(); };

  function fillFlt() {
    const ids = S.order.filter(i => liveOf(i)), id = $('flTpl').value && ids.includes($('flTpl').value) ? $('flTpl').value : (ids.includes(TB.id) ? TB.id : ids[0]);
    $('flTpl').innerHTML = ids.map(i => '<option value="' + esc(i) + '"' + (i === id ? ' selected' : '') + '>' + esc(tplOf(i).name) + '</option>').join('');
    const rows = id ? dataRows(id) : [], o = (sel) => rows.map((r, i) => '<option value="' + i + '"' + (i === sel ? ' selected' : '') + '>' + esc(r.c[0]) + '</option>').join('');
    $('flFrom').innerHTML = o(id === TB.id ? TB.from : 0); $('flTo').innerHTML = o(id === TB.id && TB.to != null ? TB.to : rows.length - 1);
  }
  function openFilter() {
    $('flTpl').value = ''; fillFlt(); $('flStatus').value = TB.status; $('flStatus').disabled = !hasLimits();
    $('flNote').textContent = (hasLimits() ? '' : 'ตัวกรองสถานะจะใช้ได้เมื่อแผนกเคมีกำหนดช่วงควบคุมของผลวิเคราะห์ ') + 'ตัวกรองตามวันที่จะมาพร้อมหน้าประวัติผลวิเคราะห์';
    dlg('dlgFilter').showModal();
  }
  $('flTpl').onchange = fillFlt;
  $('flApply').onclick = () => {
    TB.id = $('flTpl').value; TB.from = +$('flFrom').value; TB.to = +$('flTo').value; if (TB.to < TB.from) TB.to = TB.from;
    if (TB.to === dataRows(TB.id).length - 1) TB.to = null;
    TB.status = $('flStatus').value; TB.page = 1; dlg('dlgFilter').close();
    if (S.hash !== 'table') location.hash = '#table'; else render();
  };
  $('flClear').onclick = () => { TB.from = 0; TB.to = null; TB.status = ''; TB.q = ''; TB.page = 1; dlg('dlgFilter').close(); if (S.hash === 'table') render(); };

  function openNotes() {
    $('noteList').innerHTML = S.notes.length ? S.notes.map(n => '<div class="note ' + n.type + '">' + icon({ 'new-d': 'activity', off: 'wifi-off', on: 'wifi', crit: 'triangle-alert' }[n.type] || 'bell') + '<div><div>' + esc(n.msg) + '</div><div class="tm">' + hhmmss(new Date(n.t)) + '</div></div></div>').join('') : '<div class="empty">ยังไม่มีการแจ้งเตือน</div>';
    S.unread = 0; $('bellBadge').hidden = true; dlg('dlgNotes').showModal();
  }
  $('noteClear').onclick = () => { S.notes = []; openNotes(); };
  function openProfile() {
    let s = null; try { s = JSON.parse(sessionStorage.getItem('chem_sess')); } catch (e) {}
    $('pfName').textContent = s && s.user ? (s.user.name || s.user.username) : 'ผู้เข้าชม';
    $('pfRole').textContent = s && s.user ? 'เจ้าหน้าที่ (' + s.user.role + ')' : 'ดูผลวิเคราะห์ ไม่ต้องล็อกอิน';
    $('pfOut').hidden = !s; dlg('dlgProf').showModal();
  }
  $('pfOut').onclick = () => { sessionStorage.removeItem('chem_sess'); dlg('dlgProf').close(); };

  // ---------- Fullscreen / TV ----------
  function setTv(on) { if (on && S.date) setDay('');   // จอทีวีแสดงข้อมูลวันนี้เสมอ
    S.tv = on; $('app').classList.toggle('tv', on); document.body.classList.toggle('tv', on); render(); }
  $('fsBtn').onclick = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else if (S.tv) { S.tvUrl = false; setTv(false); }
    else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => { S.tvUrl = true; setTv(true); });
    else { S.tvUrl = true; setTv(true); }
  };
  $('tvExit').onclick = () => { S.tvUrl = false; if (document.fullscreenElement) document.exitFullscreen(); else setTv(false); };
  document.addEventListener('fullscreenchange', () => setTv(!!document.fullscreenElement || S.tvUrl));
  window.addEventListener('resize', fitAll);

  // ---------- Controls / routing ----------
  function route() {
    let h = (location.hash || '#dashboard').slice(1);
    if (['dashboard', 'live', 'cards', 'table', 'chart', 'trucks'].indexOf(h) < 0) h = 'dashboard';
    S.hash = h; S.view = h === 'cards' ? 'live' : h; S.liveMode = h === 'cards' ? 'cards' : 'tables';
    $('app').classList.remove('open'); render();
  }
  window.addEventListener('hashchange', route);
  $('seg').querySelectorAll('button').forEach(b => b.onclick = () => { location.hash = '#' + b.dataset.seg; });
  function autoLabel() { $('autoBtn').innerHTML = icon(S.auto ? 'pause' : 'play') + '<span>Auto Refresh: ' + (S.auto ? 'เปิด' : 'ปิด') + '</span>'; $('autoBtn').classList.toggle('on', S.auto); }
  $('autoBtn').onclick = () => { S.auto = !S.auto; autoLabel(); if (S.auto) refreshNow(); else clearTimeout(S.timer); tickClock(); };
  $('refBtn').onclick = () => { if (S.date) S.vers = {}; S.daysKey = ''; refreshNow(); }; $('fltBtn').onclick = openFilter; $('setBtn').onclick = openSettings; $('navSettings').onclick = () => { $('app').classList.remove('open'); openSettings(); };
  $('bellBtn').onclick = openNotes; $('profBtn').onclick = openProfile;
  function setTheme(t) { document.documentElement.dataset.theme = t; ls.set('chem_theme', t); $('themeBtn').innerHTML = icon(t === 'dark' ? 'sun' : 'moon'); }
  $('themeBtn').onclick = () => { setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'); if (S.loaded) render(); };
  $('sbToggle').onclick = () => { $('app').classList.toggle('collapsed'); ls.set('chem_sb', $('app').classList.contains('collapsed')); };
  $('menuBtn').onclick = () => $('app').classList.add('open'); $('scrim').onclick = () => $('app').classList.remove('open');
  document.querySelectorAll('dialog').forEach(d => { d.addEventListener('click', e => { if (e.target === d) d.close(); }); d.querySelectorAll('[data-close]').forEach(b => b.onclick = () => d.close()); });

  // ---------- Init ----------
  hydrateIcons(); soundIcon();
  setTheme(ls.get('chem_theme', 'dark')); autoLabel();
  if (ls.get('chem_sb', false)) $('app').classList.add('collapsed');
  if (code) { $('navTv').href = 'display.html?d=' + encodeURIComponent(code); $('pfTv').href = $('navTv').href; }
  if (S.tvUrl) { S.tv = true; $('app').classList.add('tv'); document.body.classList.add('tv'); }
  setInterval(tickClock, 1000);
  $('dayBar').hidden = !code; paintDay();
  route(); tickClock();
  if (code) tick();
})();
