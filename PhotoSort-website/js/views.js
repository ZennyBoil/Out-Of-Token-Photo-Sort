import { CONFIG } from './config.js';
import { S, applyTheme } from './state.js';
import { t, setLang, getLang } from './i18n.js';
import { loadScript, esc, $, $$, icon, toast, modal, confirmDialog, makeThumb, fmtDate, fmtAgo, fmtNum, catChip, CAT_ICON, deviceName } from './ui.js';
import { classifyFile, recompute, CATEGORIES } from './classifier.js';
import { getRules, saveRules, resetRules, DEFAULT_RULES } from './rules.js';

import { buildingsPage, profilePage, mountMini3D, adminUsers, adminLogins, adminActivity, changePasswordDialog } from './views-3d.js';
export { buildingsPage, profilePage };

const go = p => (location.hash = '#' + p);
const CAT_COLOR = { IVIVA: 'var(--c-iviva)', Graphic: 'var(--c-graphic)', Onsite: 'var(--c-onsite)' };
const LOW = 0.7;

function skeleton(n = 4) { return `<div class="kpis">${Array.from({ length: n }, () => '<div class="card kpi"><div class="skel" style="height:14px;width:60%"></div><div class="skel" style="height:30px;width:40%;margin-top:12px"></div></div>').join('')}</div><div class="card"><div class="skel" style="height:180px"></div></div>`; }
function empty({ ic = 'image', title, text, action = '' }) { return `<div class="empty"><div class="ei">${icon(ic)}</div><h3>${title}</h3><p>${text}</p>${action}</div>`; }
async function thumbImg(p, cls = 'im') {
  const u = await S.backend.db.url(p.id, true, p).catch(() => '');
  return `<img class="${cls}" src="${esc(u)}" alt="${esc(p.category + ' ' + (p.indexCode || p.fileName))}" loading="lazy" decoding="async" width="240" height="180">`;
}

// ======================= ภาพรวม =======================
export async function dashboard(main) {
  main.innerHTML = `<div class="page-h"><div><h1>สวัสดี ${esc(S.user.firstName || S.user.displayName)}</h1><p>ภาพรวมรูปงานทดสอบทั้งหมดในระบบ</p></div><a class="btn primary" href="#/app/upload">${icon('upload')}อัปโหลดรูป</a></div>${skeleton()}`;
  let photos;
  try { photos = await S.loadPhotos(); }
  catch (e) { main.innerHTML = empty({ ic: 'info', title: 'โหลดข้อมูลไม่สำเร็จ', text: esc(e.message) + ' · ตรวจอินเทอร์เน็ตแล้วลองใหม่', action: '<button class="btn primary" onclick="location.reload()">ลองใหม่</button>' }); return; }
  const head = main.querySelector('.page-h').outerHTML;
  if (!photos.length) {
    main.innerHTML = head + `<div class="card">${empty({ ic: 'upload', title: 'ยังไม่มีรูปในระบบ', text: 'เริ่มจากอัปโหลดรูปชุดแรก ระบบจะแยกตึก ชั้น และประเภทให้อัตโนมัติ', action: '<a class="btn primary lg" href="#/app/upload">อัปโหลดรูปแรก</a>' })}</div>`;
    return;
  }
  const by = (k) => photos.reduce((m, p) => (m[p[k]] = (m[p[k]] || 0) + 1, m), {});
  const cat = by('category'), bld = by('buildingFolder');
  const codes = new Set(photos.map(p => p.indexCode + '|' + (p.point || '')).filter(x => x !== '|')).size;
  const low = photos.filter(p => (p.confidence ?? 1) < LOW);
  const today = photos.filter(p => Date.now() - p.uploadedAt < 86400000).length;
  const total = photos.length;
  const bmax = Math.max(...Object.values(bld));
  const recent = [...photos].sort((a, b) => b.uploadedAt - a.uploadedAt).slice(0, 12);
  const thumbs = await Promise.all(recent.map(async p => `<button class="tile" data-open="${p.id}" title="${esc(p.folderPath)}">${await thumbImg(p)}${catChip(p.category)}</button>`));
  main.innerHTML = head + `
  <div class="kpis">
    <div class="card kpi"><div class="k-l">${icon('image')}รูปทั้งหมด</div><div class="k-v">${fmtNum(total)}</div><div class="k-s">+${fmtNum(today)} ใน 24 ชม.</div></div>
    <div class="card kpi"><div class="k-l">${icon('building')}ตึก</div><div class="k-v">${fmtNum(Object.keys(bld).length)}</div><div class="k-s">${Object.keys(bld).slice(0, 3).map(esc).join(', ')}</div></div>
    <div class="card kpi"><div class="k-l">${icon('list')}อินเด็กโค้ด / พอยต์</div><div class="k-v">${fmtNum(codes)}</div><div class="k-s">ที่มีรูปแล้ว</div></div>
    <a class="card kpi" href="#/app/browse?review=1" style="text-decoration:none;color:inherit;${low.length ? 'border-color:var(--warn)' : ''}"><div class="k-l">${icon('info')}รอตรวจ</div><div class="k-v" style="color:${low.length ? 'var(--warn)' : 'inherit'}">${fmtNum(low.length)}</div><div class="k-s">${low.length ? 'ระบบไม่มั่นใจ กดเพื่อตรวจ' : 'ทุกรูปผ่านแล้ว'}</div></a>
  </div>
  <section class="dash-3d" data-theme="dark"><div class="d3-canvas" data-d3></div><div class="d3-over"><span class="pill">${icon('building')} อาคารของคุณ</span><h3>ชั้นที่สว่างคือชั้นที่มีรูป</h3><p>คลิกชั้นเพื่อเปิดรูปของชั้นนั้น</p><a class="btn glass sm" href="#/app/buildings">เปิดมุมมอง 3 มิติเต็มจอ ${icon('chevron')}</a></div></section>
  <div class="dash-grid">
    <div class="stack">
      <div class="card"><div class="card-h"><h3>สัดส่วนประเภทภาพ</h3><a href="#/app/browse" class="muted" style="font-size:.88rem">ดูทั้งหมด</a></div>
        <div class="bar" role="img" aria-label="${CATEGORIES.map(c => `${c} ${cat[c] || 0} รูป`).join(', ')}">${CATEGORIES.map(c => `<i style="width:${(cat[c] || 0) / total * 100}%;background:${CAT_COLOR[c]}"></i>`).join('')}</div>
        <div class="legend">${CATEGORIES.map(c => `<span><i style="background:${CAT_COLOR[c]}"></i>${c} <b>${fmtNum(cat[c] || 0)}</b> <span class="muted">(${Math.round((cat[c] || 0) / total * 100)}%)</span></span>`).join('')}</div>
      </div>
      <div class="card"><div class="card-h"><h3>อัปโหลดล่าสุด</h3></div><div class="recent">${thumbs.join('')}</div></div>
    </div>
    <div class="stack">
      <div class="card cta-card"><h3 style="color:#fff">ไปทดสอบหน้างานต่อ?</h3><p style="opacity:.85">พิมพ์อินเด็กโค้ดแล้วส่งรูปทั้งชุด ระบบแยกให้ทันที</p><a class="btn" href="#/app/upload">${icon('upload')}อัปโหลดรูปชุดใหม่</a></div>
      <div class="card"><div class="card-h"><h3>รูปแยกตามตึก</h3></div><div class="blist">
        ${Object.entries(bld).sort((a, b) => b[1] - a[1]).map(([b, n]) => `<div class="brow" data-b="${esc(b)}" role="link" tabindex="0"><b>${esc(b)}</b><div class="bar"><i style="width:${n / bmax * 100}%;background:var(--brand)"></i></div><span class="n">${fmtNum(n)}</span></div>`).join('')}
      </div></div>
    </div>
  </div>`;
  $$('[data-b]', main).forEach(el => { const f = () => go('/app/browse?path=' + encodeURIComponent(el.dataset.b)); el.onclick = f; el.onkeydown = e => e.key === 'Enter' && f(); });
  $$('[data-open]', main).forEach(el => el.onclick = () => openPhoto(photos.find(p => p.id === el.dataset.open)));
  return mountMini3D($('[data-d3]', main), photos);
}

// ======================= ครั้งแรก =======================
export function welcome(main) {
  const u = S.user;
  main.innerHTML = `<div class="welcome2">
    <span class="pill">${icon('sparkle')} ยินดีต้อนรับ</span>
    <h1>สวัสดี ${esc(u.firstName || u.displayName)} พร้อมเริ่มแล้ว</h1>
    <p class="muted">บัญชีของคุณพร้อมใช้งาน ลองเริ่มจากข้อใดข้อหนึ่งนี้ได้เลย</p>
    <div class="w-cards">
      <a class="card w-card" href="#/app/upload?first=1" data-done><span class="w-ic">${icon('upload')}</span><b>อัปโหลดรูปชุดแรก</b><span class="muted">ลากรูปมาวาง ระบบแยกตึก ชั้น และประเภทให้</span></a>
      <a class="card w-card" href="#/app/buildings" data-done><span class="w-ic">${icon('building')}</span><b>สำรวจอาคาร 3 มิติ</b><span class="muted">ดูทุกชั้นของทุกอาคาร คลิกชั้นเพื่อเปิดรูป</span></a>
      <a class="card w-card" href="#/app/profile" data-done><span class="w-ic">${icon('user')}</span><b>ตรวจข้อมูลโปรไฟล์</b><span class="muted">ชื่อ หน่วยงาน ตำแหน่ง และประวัติการเข้าใช้</span></a>
    </div>
    <button class="btn ghost" data-skip>ข้ามไปหน้าภาพรวม</button></div>`;
  const mark = () => S.backend.auth.updateProfile({ onboarded: true });
  main.querySelectorAll('[data-done]').forEach(a => a.addEventListener('click', () => { mark(); }));
  $('[data-skip]', main).onclick = () => mark().then(() => go('/app'));
}

// ======================= อัปโหลด =======================
export function uploadPage(main, params) {
  let items = []; // {file, url, rec, status}
  main.innerHTML = `<div class="page-h"><div><h1>อัปโหลดรูป</h1><p>ลากรูปมาวางได้ทีละหลายอินเด็กโค้ด ระบบแยกตึก ชั้น และประเภทภาพให้</p></div></div>
  ${params.first ? `<div class="alert info" style="margin-bottom:16px">${icon('sparkle')}<div><b>ขั้นตอนที่ 2:</b> ลองลากรูปจากโฟลเดอร์ LINE Album มาวางสัก 3-4 รูป ระบบจะอ่านอินเด็กโค้ดจากชื่อไฟล์ให้เอง</div></div>` : ''}
  <div class="up-grid">
    <div class="stack">
      <label class="drop" data-drop tabindex="0">
        <div class="big">${icon('upload')}</div>
        <b>ลากรูปมาวางที่นี่</b><div class="muted" style="font-size:.9rem">หรือคลิกเพื่อเลือกไฟล์ · JPG, PNG, HEIC ได้หลายไฟล์</div>
        <input type="file" accept="image/*" multiple hidden data-file>
      </label>
      <div class="card stack">
        <h3 style="margin:0">ระบุอินเด็กโค้ด <span class="muted" style="font-weight:400;font-size:.88rem">ไม่บังคับ</span></h3>
        <label class="field">อินเด็กโค้ด<input class="input code" data-hint placeholder="เช่น O02-026-CR33 หรือ CUP-002-0007-EE-CENL-CONUNT-002" autocomplete="off"><span class="hint">ใช้กับรูปที่เพิ่มต่อจากนี้ ถ้าเว้นว่างจะอ่านจากชื่อไฟล์</span></label>
        <label class="field">พอยต์ (ถ้ามี)<input class="input code" data-point placeholder="เช่น Relay 3, Relay D14" autocomplete="off"></label>
        <div class="muted" style="font-size:.84rem">${CONFIG.botApi.baseUrl ? `${icon('sparkle')} ใช้ AI จาก LINE bot ช่วยจำแนก` : `${icon('info')} ใช้ตัวจำแนกในเบราว์เซอร์ · เชื่อม AI ได้ที่ <a href="#/app/settings">ตั้งค่า</a>`}</div>
      </div>
    </div>
    <div class="card flush" data-results>${empty({ ic: 'folderOpen', title: 'ผลการจัดโฟลเดอร์จะแสดงที่นี่', text: 'รูปจะถูกจัดกลุ่มตามโฟลเดอร์ปลายทาง ตรวจแล้วกดบันทึก' })}</div>
  </div>`;
  const drop = $('[data-drop]', main), input = $('[data-file]', main), box = $('[data-results]', main);
  drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('over'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('over'));
  drop.addEventListener('drop', e => { e.preventDefault(); drop.classList.remove('over'); add([...e.dataTransfer.files]); });
  drop.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } };
  input.onchange = () => { add([...input.files]); input.value = ''; };
  // วางรูปจากคลิปบอร์ด
  const onPaste = e => { const f = [...(e.clipboardData?.files || [])].filter(x => x.type.startsWith('image/')); if (f.length) add(f); };
  document.addEventListener('paste', onPaste);

  async function nextSeq(folderPath, extra) {
    const existing = (await S.loadPhotos()).filter(p => p.folderPath === folderPath).length;
    return existing + extra + 1;
  }

  async function add(files) {
    files = files.filter(f => f.type.startsWith('image/') || /\.(heic|jpe?g|png|webp)$/i.test(f.name));
    if (!files.length) return toast('ไม่พบไฟล์รูปภาพ', 'err');
    const hint = $('[data-hint]', main).value.trim(), point = $('[data-point]', main).value.trim();
    const start = items.length;
    files.forEach(f => items.push({ file: f, url: URL.createObjectURL(f), status: 'pending' }));
    draw();
    for (let i = start; i < items.length; i++) {
      const it = items[i];
      try {
        // โค้ดของรูปก่อนหน้าในชุดนี้ ถ้าไม่มีใช้โค้ดล่าสุดที่ผู้ใช้คนนี้อัปโหลดภายใน 12 ชม. (เหมือน LINE bot)
        const prev = [...items.slice(0, i)].reverse().find(x => x.rec?.indexCode)?.rec
          || (await S.loadPhotos()).filter(p => p.uploadedBy === S.user.uid && p.indexCode && Date.now() - p.uploadedAt < 12 * 3600e3).sort((a, b) => b.uploadedAt - a.uploadedAt)[0];
        it.rec = await classifyFile(it.file, { hint, point, previous: prev });
        const same = items.filter((x, j) => j < i && x.rec?.folderPath === it.rec.folderPath).length;
        it.rec = { ...it.rec, ...renumber(it.rec, await nextSeq(it.rec.folderPath, same)) };
        it.status = 'ready';
      } catch (e) { console.error(e); it.status = 'error'; it.error = e.message; }
      draw();
    }
  }
  const renumber = (rec, seq) => ({ fileName: rec.fileName.replace(/_(\d+)(\.\w+)$/, `_${seq}$2`) });

  function draw() {
    if (!items.length) return;
    const done = items.filter(i => i.status !== 'pending').length;
    const groups = {};
    items.forEach((it, i) => { const k = it.rec?.folderPath || '⏳ กำลังวิเคราะห์'; (groups[k] ||= []).push(i); });
    const lowN = items.filter(i => i.rec && i.rec.confidence < LOW).length;
    box.innerHTML = `<div style="padding:14px 16px;border-bottom:1px solid var(--line)" class="spread">
      <div><b>${items.length} รูป</b> · ${Object.keys(groups).length} โฟลเดอร์ ${lowN ? `· <span style="color:var(--warn)">${lowN} รูปควรตรวจ</span>` : ''}</div>
      <div class="row"><button class="btn sm ghost" data-clear>ล้าง</button><button class="btn primary" data-save ${done < items.length || items.every(i => i.status !== 'ready') ? 'disabled' : ''}>${icon('check')}บันทึกเข้าโฟลเดอร์</button></div></div>
      ${done < items.length ? `<div class="progress" role="progressbar" aria-valuenow="${done}" aria-valuemax="${items.length}"><i style="width:${done / items.length * 100}%"></i></div>` : ''}
      ${Object.entries(groups).map(([k, idx]) => `<div class="group-h">${icon('folder')}<span>${esc(k)}/</span><span class="muted" style="margin-left:auto">${idx.length}</span></div>
        ${idx.map(i => row(items[i], i)).join('')}`).join('')}`;
    $('[data-clear]', box).onclick = () => { items.forEach(i => URL.revokeObjectURL(i.url)); items = []; box.innerHTML = empty({ ic: 'folderOpen', title: 'ผลการจัดโฟลเดอร์จะแสดงที่นี่', text: 'ลากรูปมาวางเพื่อเริ่ม' }); };
    $('[data-save]', box).onclick = save;
    $$('[data-cat]', box).forEach(sel => sel.onchange = () => edit(+sel.dataset.cat, { category: sel.value }));
    $$('[data-code]', box).forEach(inp => inp.onchange = () => edit(+inp.dataset.code, { indexCode: inp.value.trim() }));
    $$('[data-rm]', box).forEach(b => b.onclick = () => { items.splice(+b.dataset.rm, 1); items.length ? draw() : $('[data-clear]', box)?.click(); });
  }
  function row(it, i) {
    if (it.status === 'pending') return `<div class="result"><img src="${it.url}" alt=""><div><div class="path">${esc(it.file.name)}</div><div class="why"><span class="spinner"></span> กำลังวิเคราะห์ภาพ…</div></div><div></div></div>`;
    if (it.status === 'error') return `<div class="result low"><img src="${it.url}" alt=""><div><div class="path">${esc(it.file.name)}</div><div class="why" style="color:var(--err)">อ่านไฟล์ไม่ได้: ${esc(it.error)}</div></div><button class="btn sm" data-rm="${i}">ลบ</button></div>`;
    const r = it.rec, lowc = r.confidence < LOW;
    return `<div class="result ${lowc ? 'low' : ''}">
      <img src="${it.url}" alt="${esc(r.category)}">
      <div class="stack" style="gap:4px;min-width:0">
        <div class="row" style="gap:6px">${catChip(r.category)}<span class="conf" style="color:${lowc ? 'var(--warn)' : 'var(--ok)'}">${Math.round(r.confidence * 100)}%</span>${r.engine === 'ai' ? '<span class="chip">AI</span>' : ''}${r.engine === 'manual' ? '<span class="chip ok">แก้เอง</span>' : ''}</div>
        <div class="path">${esc(r.fileName)}</div>
        <div class="why">${esc(r.reason || '')}</div>
      </div>
      <div class="stack" style="gap:6px;min-width:200px">
        <label class="sr-only" for="c${i}">ประเภท</label><select id="c${i}" class="input" data-cat="${i}" style="min-height:34px;padding:4px 8px">${CATEGORIES.map(c => `<option ${c === r.category ? 'selected' : ''}>${c}</option>`).join('')}</select>
        <label class="sr-only" for="x${i}">อินเด็กโค้ด</label><input id="x${i}" class="input code" data-code="${i}" value="${esc(r.indexCode)}${r.point ? ' ' + esc(r.point) : ''}" placeholder="อินเด็กโค้ด" style="min-height:34px;padding:4px 8px;font-size:.8rem">
        <button class="btn sm ghost" data-rm="${i}">ไม่เอารูปนี้</button>
      </div></div>`;
  }
  async function edit(i, patch) {
    const it = items[i];
    if (patch.indexCode !== undefined) {
      const m = patch.indexCode.match(/^(\S+)\s+(.+)$/);
      patch = m ? { indexCode: m[1], point: m[2] } : { indexCode: patch.indexCode, point: '' };
    }
    let rec = recompute(it.rec, patch);
    const same = items.filter((x, j) => j < i && x.rec?.folderPath === rec.folderPath).length;
    rec = { ...rec, ...renumber(rec, await nextSeq(rec.folderPath, same)), reason: 'แก้ไขโดยผู้ใช้' };
    it.rec = rec; draw();
  }
  async function save(e) {
    const btn = e.currentTarget; btn.disabled = true; btn.innerHTML = '<span class="spinner"></span> กำลังบันทึก…';
    let ok = 0, fail = 0;
    for (const it of items.filter(i => i.status === 'ready')) {
      try {
        const thumb = await makeThumb(it.file);
        const { metrics, ...rec } = it.rec;
        await S.backend.db.addPhoto({ ...rec, originalName: it.file.name, size: it.file.size }, it.file, thumb);
        it.status = 'saved'; ok++;
      } catch (err) { console.error(err); fail++; }
    }
    S.invalidate();
    S.backend.db.log('อัปโหลดรูป', `${ok} รูป`);
    if (fail) toast(`บันทึกได้ ${ok} รูป ไม่สำเร็จ ${fail} รูป ลองกดบันทึกอีกครั้ง`, 'err');
    else {
      toast(`บันทึก ${ok} รูปเข้าโฟลเดอร์เรียบร้อย`, 'ok');
      const first = items[0]?.rec?.folderPath;
      items.forEach(i => URL.revokeObjectURL(i.url)); items = [];
      go('/app/browse?path=' + encodeURIComponent(first || ''));
    }
  }
  return () => document.removeEventListener('paste', onPaste);
}

// ======================= เรียกดูโฟลเดอร์ =======================
function buildTree(photos) {
  const rootN = { name: '', path: '', children: new Map(), count: 0 };
  for (const p of photos) {
    let n = rootN; n.count++;
    for (const part of p.folderPath.split('/')) {
      const path = n.path ? n.path + '/' + part : part;
      if (!n.children.has(part)) n.children.set(part, { name: part, path, children: new Map(), count: 0 });
      n = n.children.get(part); n.count++;
    }
  }
  return rootN;
}
const folderCat = name => /^IVIVA$/i.test(name) ? 'IVIVA' : /^Graphic$/i.test(name) ? 'Graphic' : /^Work site$/i.test(name) ? 'Onsite' : '';

export async function browsePage(main, params) {
  main.innerHTML = `<div class="page-h"><div><h1>โฟลเดอร์รูป</h1><p>โครงสร้างเดียวกับไฟล์ที่ทีมใช้ส่งงาน ดาวน์โหลดเป็น ZIP ได้ทุกระดับ</p></div></div><div class="card"><div class="skel" style="height:320px"></div></div>`;
  const photos = await S.loadPhotos();
  const tree = buildTree(photos);
  let path = params.path || '';
  let q = params.q || '', fcat = '', sort = 'new', review = params.review === '1', ffloor = params.floor || '';
  const find = p => p.split('/').filter(Boolean).reduce((n, part) => n?.children.get(part), tree) || tree;

  main.innerHTML = `<div class="page-h"><div><h1>โฟลเดอร์รูป</h1><p>โครงสร้างเดียวกับไฟล์ที่ทีมใช้ส่งงาน ดาวน์โหลดเป็น ZIP ได้ทุกระดับ</p></div>
    <div class="row"><button class="btn" data-zip>${icon('download')}ดาวน์โหลดโฟลเดอร์นี้ (ZIP)</button></div></div>
  ${!photos.length ? `<div class="card">${empty({ ic: 'folder', title: 'ยังไม่มีโฟลเดอร์', text: 'โฟลเดอร์จะถูกสร้างอัตโนมัติเมื่ออัปโหลดรูป', action: '<a class="btn primary" href="#/app/upload">อัปโหลดรูป</a>' })}</div>` : `
  <div class="browser">
    <nav class="card ftree" aria-label="ต้นไม้โฟลเดอร์" data-tree></nav>
    <section>
      <div class="toolbar">
        <div class="search" style="max-width:none;flex:1;min-width:200px">${icon('search')}<label class="sr-only" for="fq">ค้นหาในโฟลเดอร์</label><input id="fq" class="input" data-q placeholder="ค้นหาอินเด็กโค้ด ชั้น โซน หรือชื่อไฟล์" value="${esc(q)}"></div>
        <label class="sr-only" for="fc">ประเภท</label><select id="fc" class="input" data-cat><option value="">ทุกประเภท</option>${CATEGORIES.map(c => `<option>${c}</option>`).join('')}</select>
        <label class="sr-only" for="fs">เรียง</label><select id="fs" class="input" data-sort><option value="new">ใหม่สุดก่อน</option><option value="old">เก่าสุดก่อน</option><option value="name">ชื่อไฟล์ ก-ฮ</option><option value="conf">ความมั่นใจต่ำก่อน</option></select>
        <label class="row" style="gap:6px;font-size:.9rem"><input type="checkbox" class="switch" data-review ${review ? 'checked' : ''}>เฉพาะที่ต้องตรวจ</label>
      </div>
      <div class="crumbs" data-crumbs></div>
      <div data-floorchip></div>
      <div style="margin-top:14px" data-body></div>
    </section>
  </div>`}`;
  if (!photos.length) return;

  function drawTree() {
    const li = n => {
      const kids = [...n.children.values()].sort((a, b) => a.name.localeCompare(b.name, 'th', { numeric: true }));
      const open = path === n.path || path.startsWith(n.path + '/');
      const cat = folderCat(n.name);
      return `<li><button data-p="${esc(n.path)}" ${path === n.path ? 'aria-current="true"' : ''} title="${esc(n.path)}">${icon(open && kids.length ? 'folderOpen' : 'folder')}${cat ? `<i style="width:6px;height:6px;border-radius:50%;background:${CAT_COLOR[cat]};flex:none"></i>` : ''}<span class="lbl">${esc(n.name)}</span><span class="cnt">${n.count}</span></button>${open && kids.length ? `<ul>${kids.map(li).join('')}</ul>` : ''}</li>`;
    };
    $('[data-tree]', main).innerHTML = `<ul><li><button data-p="" ${path === '' ? 'aria-current="true"' : ''}>${icon('building')}<span class="lbl">ทุกตึก</span><span class="cnt">${tree.count}</span></button></li>${[...tree.children.values()].map(li).join('')}</ul>`;
    $$('[data-p]', main).forEach(b => b.onclick = () => { path = b.dataset.p; history.replaceState(null, '', '#/app/browse?path=' + encodeURIComponent(path)); drawAll(); });
  }

  async function drawBody() {
    const node = find(path);
    const parts = path.split('/').filter(Boolean);
    $('[data-crumbs]', main).innerHTML = `<button data-c="">ทุกตึก</button>` + parts.map((p, i) => `<span>/</span><button data-c="${esc(parts.slice(0, i + 1).join('/'))}">${esc(p)}</button>`).join('');
    $$('[data-c]', main).forEach(b => b.onclick = () => { path = b.dataset.c; drawAll(); });
    const filtering = q || fcat || review || ffloor;
    $('[data-floorchip]', main).innerHTML = ffloor ? `<button class="chip-btn" data-clrfloor style="margin-top:10px">${icon('building')} เฉพาะชั้น ${esc(ffloor)} ${icon('x')}</button>` : '';
    $('[data-clrfloor]', main)?.addEventListener('click', () => { ffloor = ''; drawBody(); });
    const needle = q.toLowerCase();
    let list = photos.filter(p => (filtering ? (p.folderPath === path || p.folderPath.startsWith(path ? path + '/' : '')) : p.folderPath === path));
    if (needle) list = list.filter(p => `${p.indexCode} ${p.point} ${p.fileName} ${p.folderPath} ${p.building} floor ${p.floor} ${p.zone}`.toLowerCase().includes(needle));
    if (fcat) list = list.filter(p => p.category === fcat);
    if (ffloor) list = list.filter(p => String(p.floor || '').toUpperCase() === ffloor.toUpperCase());
    if (review) list = list.filter(p => (p.confidence ?? 1) < LOW);
    list.sort({ new: (a, b) => b.uploadedAt - a.uploadedAt, old: (a, b) => a.uploadedAt - b.uploadedAt, name: (a, b) => a.fileName.localeCompare(b.fileName, 'th', { numeric: true }), conf: (a, b) => (a.confidence ?? 1) - (b.confidence ?? 1) }[sort]);
    const subs = filtering ? [] : [...node.children.values()].sort((a, b) => a.name.localeCompare(b.name, 'th', { numeric: true }));
    const body = $('[data-body]', main);
    if (!subs.length && !list.length) {
      body.innerHTML = `<div class="card">${empty({ ic: 'search', title: 'ไม่พบรูป', text: filtering ? 'ลองเปลี่ยนคำค้นหรือตัวกรอง' : 'โฟลเดอร์นี้ยังว่าง' , action: filtering ? '<button class="btn" data-reset>ล้างตัวกรอง</button>' : '' })}</div>`;
      $('[data-reset]', body)?.addEventListener('click', () => { q = ''; fcat = ''; review = false; $('[data-q]', main).value = ''; $('[data-cat]', main).value = ''; $('[data-review]', main).checked = false; drawBody(); });
      return;
    }
    const tiles = await Promise.all(list.slice(0, 300).map(async p => `<button class="tile" data-open="${p.id}">${await thumbImg(p)}${catChip(p.category)}<div class="meta"><div class="fn" title="${esc(p.fileName)}">${esc(p.fileName)}</div>${filtering ? `<div class="fn muted" style="font-size:.7rem">${esc(p.folderPath)}</div>` : ''}${(p.confidence ?? 1) < LOW ? '<span class="chip warn" style="position:static;justify-self:start">ควรตรวจ</span>' : ''}</div></button>`));
    body.innerHTML = `${subs.length ? `<div class="folders">${subs.map(n => `<button class="folder ${folderCat(n.name)}" data-sub="${esc(n.path)}">${icon('folder')}<div style="min-width:0"><div class="fname" title="${esc(n.name)}">${esc(n.name)}</div><div class="fsub">${n.count} รูป${n.children.size ? ` · ${n.children.size} โฟลเดอร์ย่อย` : ''}</div></div></button>`).join('')}</div>` : ''}
      ${list.length ? `<div class="spread" style="margin-bottom:10px"><span class="muted" style="font-size:.9rem">${list.length} รูป${list.length > 300 ? ' (แสดง 300 รูปแรก)' : ''}</span></div><div class="thumbs">${tiles.join('')}</div>` : ''}`;
    $$('[data-sub]', body).forEach(b => b.onclick = () => { path = b.dataset.sub; drawAll(); });
    $$('[data-open]', body).forEach(el => el.onclick = () => openPhoto(photos.find(p => p.id === el.dataset.open), () => { S.invalidate(); browsePage(main, { path }); }));
  }
  function drawAll() { drawTree(); drawBody(); }
  let tmr;
  $('[data-q]', main).oninput = e => { clearTimeout(tmr); tmr = setTimeout(() => { q = e.target.value.trim(); drawBody(); }, 200); };
  $('[data-cat]', main).onchange = e => { fcat = e.target.value; drawBody(); };
  $('[data-sort]', main).onchange = e => { sort = e.target.value; drawBody(); };
  $('[data-review]', main).onchange = e => { review = e.target.checked; drawBody(); };
  $('[data-zip]', main).onclick = e => downloadZip(photos.filter(p => !path || p.folderPath === path || p.folderPath.startsWith(path + '/')), path, e.currentTarget);
  drawAll();
}

async function downloadZip(list, path, btn) {
  if (!list.length) return toast('โฟลเดอร์นี้ไม่มีรูป', 'err');
  const label = btn.innerHTML; btn.disabled = true;
  try {
    if (S.backend.db.zip && path) {
      btn.innerHTML = '<span class="spinner"></span> กำลังสร้าง ZIP…';
      const out = await S.backend.db.zip(path);
      const a = document.createElement('a'); a.href = URL.createObjectURL(out); a.download = `${path.split('/').pop()}.zip`; a.click();
      return;
    }
    const JSZip = await loadScript('vendor/jszip.min.js', 'JSZip');
    const zip = new JSZip();
    let i = 0;
    for (const p of list) {
      btn.innerHTML = `<span class="spinner"></span> ${++i}/${list.length}`;
      const b = await S.backend.db.blob(p.id, false, p);
      if (b) zip.file(`${p.folderPath}/${p.fileName}`, b);
    }
    const out = await zip.generateAsync({ type: 'blob' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(out);
    a.download = `${(path || 'ทุกตึก').split('/').pop()}.zip`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    S.backend.db.log('ดาวน์โหลด ZIP', `${path || 'ทุกตึก'} (${list.length} รูป)`);
  } catch (e) { toast('สร้าง ZIP ไม่สำเร็จ: ' + e.message, 'err'); }
  finally { btn.disabled = false; btn.innerHTML = label; }
}

export async function openPhoto(p, onChange) {
  if (!p) return;
  const url = await S.backend.db.url(p.id, false, p);
  S.backend.db.track?.('view', `${p.folderPath}/${p.fileName}`, { photoId: p.id });
  const canEdit = S.user.role === 'admin' || p.uploadedBy === S.user.uid;
  const d = modal({
    title: p.fileName, wide: true,
    body: `<div class="detail"><img src="${esc(url)}" alt="${esc(p.category)}">
      <div class="stack">
        <div class="row">${catChip(p.category)}<span class="conf" style="color:${(p.confidence ?? 1) < LOW ? 'var(--warn)' : 'var(--ok)'}">ความมั่นใจ ${Math.round((p.confidence ?? 1) * 100)}%</span></div>
        <dl class="kv">
          <dt>อินเด็กโค้ด</dt><dd class="mono">${esc(p.indexCode || '-')}</dd>
          <dt>พอยต์</dt><dd class="mono">${esc(p.point || '-')}</dd>
          <dt>ตึก</dt><dd>${esc(p.buildingFolder)}</dd>
          <dt>ชั้น / โซน</dt><dd>${esc(p.floor || '-')} / ${esc(p.zone || '-')}</dd>
          <dt>โฟลเดอร์</dt><dd class="mono" style="font-size:.82rem">${esc(p.folderPath)}/</dd>
          <dt>เหตุผล</dt><dd class="muted">${esc(p.reason || '-')}</dd>
          <dt>อัปโหลดโดย</dt><dd>${esc(p.uploaderName || '-')} · ${p.source === 'line' ? 'LINE' : 'เว็บ'}</dd>
          <dt>เมื่อ</dt><dd>${fmtDate(p.uploadedAt)}</dd>
          <dt>ขนาด</dt><dd>${p.width || '?'}×${p.height || '?'} px</dd>
        </dl>
        ${canEdit ? `<hr class="divider"><form class="stack" data-edit><h3 style="margin:0">ย้ายโฟลเดอร์ / แก้ไข</h3>
          <div class="row" style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
            <label class="field">ประเภท<select class="input" name="category">${CATEGORIES.map(c => `<option ${c === p.category ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
            <label class="field">พอยต์<input class="input code" name="point" value="${esc(p.point || '')}"></label>
          </div>
          <label class="field">อินเด็กโค้ด<input class="input code" name="indexCode" value="${esc(p.indexCode || '')}"></label>
          <div class="row"><button class="btn primary">บันทึกการแก้ไข</button></div></form>` : ''}
      </div></div>`,
    footer: `${canEdit ? `<button class="btn danger" data-del style="margin-right:auto">${icon('trash')}ลบรูป</button>` : ''}<a class="btn" href="${esc(url)}" download="${esc(p.fileName)}">${icon('download')}ดาวน์โหลด</a><button class="btn primary" data-close>ปิด</button>`,
  });
  $('[data-edit]', d)?.addEventListener('submit', async e => {
    e.preventDefault(); const f = Object.fromEntries(new FormData(e.target));
    const n = recompute(p, { category: f.category, indexCode: f.indexCode.trim(), point: f.point.trim() });
    await S.backend.db.updatePhoto(p.id, { category: n.category, indexCode: n.indexCode, point: n.point, building: n.building, buildingFolder: n.buildingFolder, floor: n.floor, zone: n.zone, layout: n.layout, folderPath: n.folderPath, fileName: n.fileName, confidence: 1, reason: 'แก้ไขโดย ' + S.user.displayName, engine: 'manual' });
    toast('ย้ายไป ' + n.folderPath, 'ok'); d.close(); S.invalidate(); onChange?.();
  });
  $('[data-del]', d)?.addEventListener('click', async () => {
    if (!(await confirmDialog({ title: 'ลบรูปนี้?', message: `<b>${esc(p.fileName)}</b> จะถูกลบถาวร กู้คืนไม่ได้`, confirm: 'ลบถาวร', danger: true }))) return;
    await S.backend.db.deletePhoto(p.id); toast('ลบรูปแล้ว'); d.close(); S.invalidate(); onChange?.();
  });
}

// ======================= ตั้งค่า =======================
export async function settingsPage(main) {
  const u = S.user, A = S.backend.auth;
  const sessions = await A.listSessions().catch(() => []);
  const theme = u.prefs?.theme || localStorage.getItem('ps.theme') || 'system';
  main.innerHTML = `<div class="page-h"><div><h1>ตั้งค่า</h1><p>โปรไฟล์ ความปลอดภัย การแสดงผล และข้อมูลของคุณ</p></div></div>
  <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(340px,1fr));align-items:start">
    <section class="card stack"><h2>บัญชี</h2>
      <div class="spread"><div><b>${esc(u.displayName)}</b><div class="muted" style="font-size:.88rem">${esc(u.email)}</div></div><a class="btn" href="#/app/profile">${icon('user')}แก้ไขโปรไฟล์</a></div>
      <hr class="divider" style="margin:4px 0">
      <div class="spread"><div><b>รหัสผ่าน</b><div class="muted" style="font-size:.88rem">ตั้งเป็นอะไรก็ได้ อย่างน้อย 6 ตัวอักษร</div></div><button class="btn" data-cpw>${icon('key')}เปลี่ยนรหัสผ่าน</button></div></section>

    <section class="card stack"><h2>การแสดงผล</h2>
      <div class="spread"><span>ภาษา</span><div class="seg" data-lang>${['th', 'en'].map(l => `<button aria-pressed="${getLang() === l}" data-v="${l}">${l === 'th' ? 'ไทย' : 'English'}</button>`).join('')}</div></div>
      <div class="spread"><span>ธีม</span><div class="seg" data-themepick>${[['light', 'สว่าง'], ['dark', 'มืด'], ['system', 'ตามเครื่อง']].map(([v, l]) => `<button aria-pressed="${theme === v}" data-v="${v}">${l}</button>`).join('')}</div></div>
      <label class="spread"><span>แจ้งเตือนเมื่อมีรูปที่ต้องตรวจ</span><input type="checkbox" class="switch" data-notify ${u.prefs?.notify !== false ? 'checked' : ''}></label>
    </section>

    <section class="card stack"><h2>ความปลอดภัย</h2>
      <div class="spread"><div><b>Passkey</b><div class="muted" style="font-size:.88rem">${u.hasPasskey ? 'เปิดใช้แล้ว เข้าสู่ระบบด้วยนิ้ว/ใบหน้า' : 'เข้าสู่ระบบด้วยนิ้ว ใบหน้า หรือ PIN ของเครื่อง ปลอดภัยจากฟิชชิง'}</div></div><button class="btn" data-pk>${u.hasPasskey ? 'เพิ่มอีกเครื่อง' : 'เพิ่ม Passkey'}</button></div>
      <hr class="divider" style="margin:4px 0">
      <div class="spread"><div><b>ยืนยันสองขั้น (MFA)</b><div class="muted" style="font-size:.88rem">ขอรหัส 6 หลักจากแอป Authenticator ทุกครั้งที่ใช้รหัสผ่าน</div>${u.mfa && A.demoTotp ? `<div class="mono" style="margin-top:4px">รหัสเดโมตอนนี้: <b data-totp>${A.demoTotp()}</b></div>` : ''}</div><input type="checkbox" class="switch" data-mfa ${u.mfa ? 'checked' : ''} aria-label="เปิดปิด MFA"></div>
    </section>

    <section class="card stack"><h2>อุปกรณ์ที่เข้าสู่ระบบ</h2>
      <div class="stack" style="gap:8px">${sessions.map(s => `<div class="spread"><div><b>${esc(deviceName(s.ua))}</b>${s.current ? ' <span class="chip ok">เครื่องนี้</span>' : ''}<div class="muted" style="font-size:.85rem">ใช้งานล่าสุด ${fmtAgo(s.at)}</div></div></div>`).join('') || '<p class="muted">ไม่มีข้อมูล</p>'}</div>
      <div><button class="btn danger" data-outall>${icon('logout')}ออกจากระบบทุกอุปกรณ์</button></div>
    </section>

    <section class="card stack"><h2>เชื่อม AI ของ LINE bot</h2>
      <p class="muted" style="margin:0">ใส่ URL ของ LINE bot (ngrok) เพื่อให้เว็บใช้ AI ตัวเดียวกับ LINE ในการจำแนกรูป</p>
      <form class="stack" data-bot><label class="field">Bot URL<input class="input code" name="baseUrl" placeholder="https://xxxx.ngrok-free.app" value="${esc(CONFIG.botApi.baseUrl)}"></label>
      <label class="field">API Key<div class="pw-wrap"><input class="input code" type="password" name="apiKey" value="${esc(CONFIG.botApi.apiKey)}" autocomplete="off"></div></label>
      <label class="check"><input type="checkbox" name="useAsStorage" ${CONFIG.botApi.useAsStorage ? 'checked' : ''}><span>ใช้คลังรูปเดียวกับ LINE bot <span class="muted">(รูปที่ส่งทาง LINE จะเห็นในเว็บทันที)</span></span></label>
      <div class="row"><button class="btn primary">บันทึก</button><button class="btn" type="button" data-test>ทดสอบการเชื่อมต่อ</button></div><div data-botmsg></div></form>
    </section>

    <section class="card stack"><h2>ข้อมูลของฉัน</h2>
      <p class="muted" style="margin:0">ตาม พ.ร.บ.คุ้มครองข้อมูลส่วนบุคคล (PDPA) คุณขอสำเนาหรือลบข้อมูลของตัวเองได้ทุกเมื่อ</p>
      <div class="row"><button class="btn" data-export>${icon('download')}ดาวน์โหลดข้อมูลของฉัน (JSON)</button></div>
      <hr class="divider" style="margin:4px 0">
      <div><b style="color:var(--err)">ลบบัญชี</b><p class="muted" style="font-size:.88rem">ลบบัญชีและรูปทั้งหมดที่คุณอัปโหลด กู้คืนไม่ได้</p><button class="btn danger" data-delacc>${icon('trash')}ลบบัญชีถาวร</button></div>
    </section>
  </div>`;
  $('[data-cpw]', main).onclick = () => changePasswordDialog();
  $$('[data-lang] button', main).forEach(b => b.onclick = () => { setLang(b.dataset.v); A.updateProfile({ prefs: { ...u.prefs, lang: b.dataset.v } }); });
  $$('[data-themepick] button', main).forEach(b => b.onclick = () => { localStorage.setItem('ps.theme', b.dataset.v); applyTheme(b.dataset.v); A.updateProfile({ prefs: { ...S.user.prefs, theme: b.dataset.v } }); });
  $('[data-notify]', main).onchange = e => A.updateProfile({ prefs: { ...S.user.prefs, notify: e.target.checked } });
  $('[data-pk]', main).onclick = async () => { try { await A.registerPasskey(); toast('เพิ่ม Passkey แล้ว ครั้งหน้ากด "เข้าสู่ระบบด้วย Passkey" ได้เลย', 'ok'); } catch (e) { toast(e.name === 'NotAllowedError' ? 'ยกเลิกการเพิ่ม Passkey' : e.message, 'err'); } };
  $('[data-mfa]', main).onchange = async e => { try { await A.setMfa(e.target.checked); toast(e.target.checked ? 'เปิด MFA แล้ว' : 'ปิด MFA แล้ว', 'ok'); } catch (err) { e.target.checked = !e.target.checked; toast(err.message, 'err'); } };
  $('[data-outall]', main).onclick = async () => { if (await confirmDialog({ title: 'ออกจากระบบทุกอุปกรณ์?', message: 'ทุกเครื่องรวมเครื่องนี้จะต้องเข้าสู่ระบบใหม่', confirm: 'ออกจากทุกเครื่อง', danger: true })) { await A.signOutAll(); go('/login'); } };
  $('[data-bot]', main).onsubmit = e => { e.preventDefault(); const o = Object.fromEntries(new FormData(e.target)); o.baseUrl = o.baseUrl.trim().replace(/\/$/, ''); o.useAsStorage = !!o.useAsStorage; localStorage.setItem('ps.botApi', JSON.stringify(o)); CONFIG.botApi = o; toast('บันทึกแล้ว กำลังโหลดใหม่…', 'ok'); setTimeout(() => location.reload(), 800); };
  $('[data-test]', main).onclick = async () => {
    const box = $('[data-botmsg]', main); const url = $('[name=baseUrl]', main).value.trim().replace(/\/$/, '');
    if (!url) return (box.innerHTML = `<div class="alert warn">กรอก URL ก่อน</div>`);
    box.innerHTML = '<span class="spinner"></span>';
    try { const r = await fetch(url + '/api/stats', { headers: { 'X-API-Key': $('[name=apiKey]', main).value, 'ngrok-skip-browser-warning': '1' } }); if (!r.ok) throw new Error('HTTP ' + r.status); box.innerHTML = `<div class="alert ok">${icon('check')}เชื่อมต่อสำเร็จ</div>`; }
    catch (e) { box.innerHTML = `<div class="alert err">${icon('info')}<div>เชื่อมต่อไม่ได้ (${esc(e.message)}) ตรวจว่า bot และ ngrok ยังเปิดอยู่ และ URL ถูกต้อง</div></div>`; }
  };
  $('[data-export]', main).onclick = async () => {
    const photos = (await S.loadPhotos()).filter(p => p.uploadedBy === u.uid);
    const data = { exportedAt: new Date().toISOString(), profile: u, photos, sessions };
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })); a.download = 'my-photosort-data.json'; a.click();
  };
  $('[data-delacc]', main).onclick = async () => {
    if (!(await confirmDialog({ title: 'ลบบัญชีถาวร?', message: 'บัญชีและรูปทั้งหมดที่คุณอัปโหลดจะถูกลบ และกู้คืนไม่ได้', confirm: 'ลบบัญชี', danger: true, typeToConfirm: 'ลบบัญชี' }))) return;
    try { await A.deleteAccount(); toast('ลบบัญชีแล้ว'); go('/'); } catch (e) { toast(e.message, 'err'); }
  };
  const ti = $('[data-totp]', main); if (ti) { const iv = setInterval(() => { ti.textContent = A.demoTotp(); }, 5000); return () => clearInterval(iv); }
}

// ======================= หลังบ้าน =======================
export async function adminPage(main, params) {
  const tab = params.tab || 'users';
  const tabs = [['users', 'ผู้ใช้และสิทธิ์'], ['logins', 'ประวัติเข้าสู่ระบบ'], ['activity', 'กิจกรรม/การเข้าชม'], ['audit', 'บันทึกการแก้ไข'], ['stats', 'สถิติ'], ['rules', 'กฎแยกตึก'], ['backup', 'สำรองข้อมูล']];
  main.innerHTML = `<div class="page-h"><div><h1>หลังบ้าน</h1><p>ผู้ใช้ ประวัติเข้าสู่ระบบ กิจกรรม กฎการแยก และสำรองข้อมูล</p></div></div>
    <div class="tabs" role="tablist">${tabs.map(([k, l]) => `<button role="tab" aria-selected="${k === tab}" data-t="${k}">${l}</button>`).join('')}</div><div data-p><div class="skel" style="height:240px"></div></div>`;
  $$('[data-t]', main).forEach(b => b.onclick = () => go('/app/admin?tab=' + b.dataset.t));
  const P = $('[data-p]', main);
  const db = S.backend.db;

  if (tab === 'users') await adminUsers(P);
  if (tab === 'logins') await adminLogins(P);
  if (tab === 'activity') await adminActivity(P);
  if (tab === 'audit') {
    const a = await db.listAudit();
    P.innerHTML = a.length ? `<div class="card flush tscroll"><table class="t"><thead><tr><th>เวลา</th><th>ผู้ทำ</th><th>การกระทำ</th><th>รายละเอียด</th></tr></thead><tbody>${a.slice(0, 300).map(x => `<tr><td style="white-space:nowrap">${fmtDate(x.at)}</td><td>${esc(x.by)}</td><td><b>${esc(x.action)}</b></td><td class="mono" style="font-size:.82rem">${esc(x.detail || '')}</td></tr>`).join('')}</tbody></table></div>` : `<div class="card">${empty({ ic: 'list', title: 'ยังไม่มีบันทึก', text: 'ทุกการเข้าสู่ระบบ อัปโหลด แก้ไข และลบ จะถูกบันทึกที่นี่' })}</div>`;
  }
  if (tab === 'stats') {
    const photos = await S.loadPhotos();
    const days = {}; photos.forEach(p => { const d = new Date(p.uploadedAt).toISOString().slice(0, 10); days[d] = (days[d] || 0) + 1; });
    const last = Array.from({ length: 14 }, (_, i) => { const d = new Date(Date.now() - (13 - i) * 86400000).toISOString().slice(0, 10); return [d, days[d] || 0]; });
    const mx = Math.max(1, ...last.map(x => x[1]));
    const src = photos.reduce((m, p) => (m[p.source || 'web'] = (m[p.source || 'web'] || 0) + 1, m), {});
    const eng = photos.reduce((m, p) => (m[p.engine || 'local'] = (m[p.engine || 'local'] || 0) + 1, m), {});
    const manual = eng.manual || 0;
    P.innerHTML = `<div class="kpis">
      <div class="card kpi"><div class="k-l">รูปทั้งหมด</div><div class="k-v">${fmtNum(photos.length)}</div></div>
      <div class="card kpi"><div class="k-l">จาก LINE / เว็บ</div><div class="k-v">${fmtNum(src.line || 0)} / ${fmtNum(src.web || 0)}</div></div>
      <div class="card kpi"><div class="k-l">AI แยกถูกโดยไม่ต้องแก้</div><div class="k-v">${photos.length ? Math.round((photos.length - manual) / photos.length * 100) : 0}%</div><div class="k-s">แก้เอง ${manual} รูป</div></div>
      <div class="card kpi"><div class="k-l">เวลาที่ประหยัดได้ (ประมาณ)</div><div class="k-v">${Math.round(photos.length * 20 / 60)} นาที</div><div class="k-s">คิด 20 วินาทีต่อรูปถ้าแยกมือ</div></div></div>
      <div class="card"><h3>รูปที่อัปโหลด 14 วันล่าสุด</h3>
      <div style="display:grid;grid-template-columns:repeat(14,1fr);gap:6px;align-items:end;height:160px;margin-top:12px" role="img" aria-label="กราฟจำนวนรูปรายวัน">${last.map(([d, n]) => `<div title="${d}: ${n} รูป" style="display:grid;gap:4px;justify-items:center;height:100%;align-content:end"><span class="mono" style="font-size:.7rem;color:var(--ink-3)">${n || ''}</span><i style="display:block;width:100%;height:${n / mx * 120}px;min-height:2px;background:var(--brand);border-radius:4px 4px 0 0"></i><span class="mono" style="font-size:.66rem;color:var(--ink-3)">${d.slice(8)}</span></div>`).join('')}</div></div>`;
  }
  if (tab === 'rules') {
    let rules = getRules();
    const draw = () => {
      P.innerHTML = `<div class="card stack"><p class="muted" style="margin:0">กำหนดว่าอินเด็กโค้ดแบบไหนไปอยู่ตึกไหน และใช้รูปแบบโฟลเดอร์แบบใด ระบบตรวจกฎ "คำในโค้ด" ก่อน "ตัวหน้าสุด"</p>
      <div class="tscroll"><table class="t"><thead><tr><th>ถ้าพบ</th><th>ชนิด</th><th>โฟลเดอร์ตึก</th><th>รูปแบบ</th><th>หมายเหตุ</th><th></th></tr></thead><tbody>
      ${rules.map((r, i) => `<tr><td><input class="input code" data-k="match" data-i="${i}" value="${esc(r.match)}" style="min-height:34px" aria-label="ข้อความที่ต้องพบ"></td>
        <td><select class="input" data-k="type" data-i="${i}" style="min-height:34px" aria-label="ชนิด"><option value="prefix" ${r.type === 'prefix' ? 'selected' : ''}>ตัวหน้าสุด</option><option value="keyword" ${r.type === 'keyword' ? 'selected' : ''}>คำในโค้ด</option></select></td>
        <td><input class="input code" data-k="folder" data-i="${i}" value="${esc(r.folder)}" style="min-height:34px" aria-label="โฟลเดอร์ตึก"></td>
        <td><select class="input" data-k="layout" data-i="${i}" style="min-height:34px" aria-label="รูปแบบ"><option value="auto" ${(r.layout || 'auto') === 'auto' ? 'selected' : ''}>อัตโนมัติ</option><option value="single" ${r.layout === 'single' ? 'selected' : ''}>แยกตามประเภท (แบบ O02)</option><option value="point" ${r.layout === 'point' ? 'selected' : ''}>แยกตามพอยต์ (แบบ ABB)</option></select></td>
        <td><input class="input" data-k="note" data-i="${i}" value="${esc(r.note || '')}" style="min-height:34px" aria-label="หมายเหตุ"></td>
        <td><button class="icon-btn" data-del="${i}" aria-label="ลบกฎ">${icon('trash')}</button></td></tr>`).join('')}</tbody></table></div>
      <div class="row"><button class="btn" data-add>+ เพิ่มกฎ</button><button class="btn primary" data-save>บันทึกกฎ</button><button class="btn ghost" data-reset>คืนค่าเริ่มต้น</button></div></div>`;
      $$('[data-k]', P).forEach(el => el.onchange = () => { rules[+el.dataset.i][el.dataset.k] = el.value; if (el.dataset.k === 'folder' && rules[+el.dataset.i].type === 'keyword') rules[+el.dataset.i].code = el.value; });
      $$('[data-del]', P).forEach(b => b.onclick = () => { rules.splice(+b.dataset.del, 1); draw(); });
      $('[data-add]', P).onclick = () => { rules.push({ match: '', type: 'prefix', folder: '', layout: 'auto', note: '' }); draw(); };
      $('[data-save]', P).onclick = () => { saveRules(rules.filter(r => r.match && r.folder)); db.log('แก้กฎแยกตึก', `${rules.length} กฎ`); toast('บันทึกกฎแล้ว รูปที่อัปโหลดต่อจากนี้จะใช้กฎใหม่', 'ok'); };
      $('[data-reset]', P).onclick = () => { resetRules(); rules = structuredClone(DEFAULT_RULES); draw(); toast('คืนค่าเริ่มต้นแล้ว'); };
    };
    draw();
  }
  if (tab === 'backup') {
    P.innerHTML = `<div class="card stack"><h3>สำรองข้อมูล</h3><p class="muted">ข้อมูลรูป (metadata) ทั้งหมดเป็น JSON หรือรูปทั้งหมดพร้อมโครงสร้างโฟลเดอร์เป็น ZIP · บน Firebase ตั้งสำรองอัตโนมัติรายวันได้ด้วย Scheduled Backups ของ Firestore (ดูคู่มือ)</p>
      <div class="row"><button class="btn" data-json>${icon('download')}ดาวน์โหลด metadata (JSON)</button><button class="btn primary" data-zipall>${icon('download')}ดาวน์โหลดรูปทั้งหมด (ZIP)</button></div></div>`;
    $('[data-json]', P).onclick = async () => { const photos = await S.loadPhotos(true); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), rules: getRules(), photos }, null, 2)], { type: 'application/json' })); a.download = `photosort-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click(); db.log('สำรองข้อมูล', 'JSON'); };
    $('[data-zipall]', P).onclick = async e => downloadZip(await S.loadPhotos(true), '', e.currentTarget);
  }
}

// ======================= หน้าสาธารณะ =======================
export function helpPage() {
  const faq = [
    ['ระบบรู้ได้อย่างไรว่ารูปอยู่ตึกไหน?', 'อ่านจากอินเด็กโค้ด ส่วนแรกคือรหัสตึก (เช่น O02, CUP) ส่วนที่สองคือชั้น (026 = ชั้น 26, 00M = ชั้นลอย, 0B3 = ชั้นใต้ดิน B3) และมีกฎพิเศษ เช่น อินเด็กโค้ดเจ็ทแฟนจะไปตึก CI เสมอ แอดมินเพิ่มกฎได้ที่หลังบ้าน'],
    ['แยก Graphic, IVIVA และ Onsite อย่างไร?', 'AI ดูลักษณะภาพ: IVIVA คือภาพแคปหน้าจอที่พื้นเรียบสีเข้ม, Graphic คือภาพถ่ายจอแผนผังที่มีเส้นรายละเอียดเยอะ, Onsite คือภาพหน้างานจริง เช่น ฝ้าและโคมไฟ ถ้าไม่มั่นใจจะขึ้น "ควรตรวจ" ให้คนดู'],
    ['ทำไมบางตึกแยกโฟลเดอร์คนละแบบ?', 'ตึกแบบ ABB CUB ส่งงานเป็นโฟลเดอร์ต่ออินเด็กโค้ด+พอยต์ (รวมทุกประเภทไว้ด้วยกัน) ส่วนตึกแบบ O02 แยกเป็น Graphic / IVIVA / Work site ระบบเลือกให้ตามกฎของตึก'],
    ['อัปโหลดหลายอินเด็กโค้ดพร้อมกันได้ไหม?', 'ได้ ลากรูปจาก LINE Album มาวางพร้อมกันได้เลย ระบบอ่านอินเด็กโค้ดจากชื่อไฟล์แต่ละรูป หรือแก้อินเด็กโค้ดของแต่ละรูปก่อนกดบันทึกได้'],
    ['ส่งรูปผ่าน LINE ได้ไหม?', 'ได้ พิมพ์อินเด็กโค้ดในแชต LINE bot แล้วส่งรูป รูปจะเข้าโฟลเดอร์เดียวกับในเว็บ'],
    ['ข้อมูลเก็บที่ไหน ปลอดภัยไหม?', 'โหมดเดโมเก็บทุกอย่างในเบราว์เซอร์เครื่องนี้ ใช้งานจริงเก็บบน Firebase: บัญชีใน Firebase Authentication, ข้อมูลผู้ใช้ ประวัติเข้าสู่ระบบ กิจกรรม และข้อมูลรูปใน Cloud Firestore, ไฟล์รูปใน Cloud Storage (สิงคโปร์) ทุกการเข้าถึงต้องล็อกอินและถูกตรวจสิทธิ์ที่เซิร์ฟเวอร์'],
    ['ตั้งรหัสผ่านอะไรก็ได้ไหม เปลี่ยนหรือลบบัญชีอย่างไร?', 'ตั้งได้ตามใจชอบ ขอแค่ 6 ตัวอักษรขึ้นไป เปลี่ยนรหัสหรือลบบัญชีได้ที่หน้า จัดการบัญชี (ใช้อีเมลและรหัสเดิมยืนยัน) หรือในหน้าตั้งค่าหลังเข้าสู่ระบบ ลืมรหัสให้กด ลืมรหัสผ่าน ที่หน้าเข้าสู่ระบบ'],
    ['ดูอาคาร 3 มิติอย่างไร?', 'เปิดเมนู อาคาร 3 มิติ ลากเพื่อหมุน เลื่อนล้อเมาส์เพื่อซูม กดปุ่ม แยกชั้น เพื่อดูทีละชั้น ชั้นที่สว่างคือชั้นที่มีรูป สีของชั้นบอกประเภทภาพที่มีมากที่สุด คลิกชั้นเพื่อเปิดรูปของชั้นนั้น'],
  ];
  return `<div class="prose"><h1>ช่วยเหลือ</h1><p class="muted">คำถามที่พบบ่อยและช่องทางติดต่อ</p>
  <div class="faq">${faq.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join('')}</div>
  <h2 id="contact">ติดต่อเรา</h2>
  <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(220px,1fr))">
    <div class="card">${icon('line')}<h3 style="margin-top:8px">แชตกับ LINE bot</h3><p class="muted">ถามเรื่องอินเด็กโค้ด โฟลเดอร์ และสถานะงานได้ตลอด 24 ชม.</p></div>
    <div class="card">${icon('mail')}<h3 style="margin-top:8px">คุยกับทีมงาน</h3><p class="muted">ติดต่อผู้ดูแลระบบของโครงการ ตอบในเวลาทำการ จ.–ศ. 9:00–18:00</p></div>
  </div></div>`;
}
export function privacyPage() {
  return `<div class="prose"><h1>นโยบายความเป็นส่วนตัว</h1><p class="muted">ตาม พ.ร.บ.คุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562 (PDPA)</p>
  <h2>ข้อมูลที่เก็บ</h2><ul>
    <li><b>บัญชี:</b> ชื่อ นามสกุล อีเมล หน่วยงาน ตำแหน่ง เบอร์โทร (ถ้ากรอก) เวลาสมัคร และวิธีเข้าสู่ระบบ รหัสผ่านเก็บเป็นค่าแฮชเท่านั้น ไม่มีใครอ่านรหัสจริงได้</li>
    <li><b>ประวัติเข้าสู่ระบบ:</b> เวลา วิธีที่ใช้ สำเร็จหรือไม่ ประเภทอุปกรณ์ ระบบปฏิบัติการ เบราว์เซอร์ ขนาดหน้าจอ ภาษา และโซนเวลา</li>
    <li><b>กิจกรรม:</b> หน้าที่เปิด (รวมผู้เยี่ยมชมที่ยังไม่เข้าสู่ระบบ โดยใช้รหัสสุ่มประจำเครื่อง) การอัปโหลด ดู แก้ไข และลบรูป</li>
    <li><b>รูปงานทดสอบ</b> และข้อมูลจากการจำแนก (อินเด็กโค้ด ตึก ชั้น ประเภท)</li>
    <li>ไม่เก็บตำแหน่ง GPS และไม่ใช้คุกกี้โฆษณา</li></ul>
  <h2>วัตถุประสงค์</h2><p>ใช้เพื่อจัดเก็บและส่งมอบรูปงานทดสอบระบบของโครงการเท่านั้น ไม่ขายหรือส่งต่อให้บุคคลภายนอก</p>
  <h2>ที่เก็บข้อมูล</h2><p>Google Firebase (ภูมิภาค asia-southeast1 สิงคโปร์) เข้ารหัสระหว่างส่งและขณะจัดเก็บ</p>
  <h2>สิทธิของคุณ</h2><p>ดูข้อมูลและประวัติทั้งหมดของตัวเองได้ที่หน้าโปรไฟล์ ดาวน์โหลดสำเนาเป็นไฟล์ JSON แก้ไขข้อมูลส่วนตัว เปลี่ยนรหัสผ่าน หรือลบบัญชีได้ทุกเมื่อที่หน้า <a href="#/account">จัดการบัญชี</a> การลบบัญชีจะลบข้อมูลส่วนตัว รูป ประวัติเข้าสู่ระบบ และกิจกรรมของคุณ</p>
  <h2>ผู้ที่เห็นข้อมูล</h2><p>คุณเห็นข้อมูลของตัวเอง ผู้ดูแลระบบของโครงการเห็นข้อมูลบัญชี ประวัติเข้าสู่ระบบ และกิจกรรมของทุกคน เพื่อดูแลความปลอดภัยและการใช้งาน</p>
  <h2>คุกกี้</h2><p>ใช้เฉพาะที่จำเป็นต่อการเข้าสู่ระบบและการตั้งค่า ไม่มีคุกกี้โฆษณา</p></div>`;
}
export function termsPage() {
  return `<div class="prose"><h1>ข้อกำหนดการใช้งาน</h1>
  <ol><li>ระบบนี้ใช้สำหรับงานทดสอบระบบของโครงการ ผู้ใช้ต้องอัปโหลดเฉพาะรูปที่เกี่ยวข้องกับงาน</li><li>ผู้ใช้รับผิดชอบความถูกต้องของอินเด็กโค้ดที่ระบุ ผลการจำแนกโดย AI ควรได้รับการตรวจก่อนส่งมอบ</li><li>ห้ามแชร์บัญชีหรือพยายามเข้าถึงข้อมูลที่ไม่มีสิทธิ์</li><li>ผู้ดูแลระบบอาจระงับบัญชีที่ใช้งานผิดวัตถุประสงค์</li></ol></div>`;
}

// ======================= คุกกี้ (PDPA) =======================
export function cookieConsent(force = false) {
  if (!force && localStorage.getItem('ps.cookie')) return;
  $('.cookie')?.remove();
  const c = document.createElement('div');
  c.className = 'card cookie'; c.setAttribute('role', 'dialog'); c.setAttribute('aria-label', 'การใช้คุกกี้');
  c.innerHTML = `<b>เว็บนี้ใช้คุกกี้และพื้นที่เก็บข้อมูลที่จำเป็น</b><p class="muted" style="font-size:.9rem;margin:6px 0 12px">ใช้เพื่อให้คุณเข้าสู่ระบบค้างไว้ จำการตั้งค่า และบันทึกการเข้าชมหน้าและประวัติเข้าสู่ระบบเพื่อความปลอดภัย ไม่มีคุกกี้โฆษณา <a href="#/privacy">อ่านนโยบาย</a></p>
    <div class="row"><button class="btn primary sm" data-a="all">ยอมรับ</button><button class="btn sm" data-a="essential">เฉพาะที่จำเป็น</button></div>`;
  document.body.append(c);
  $$('[data-a]', c).forEach(b => b.onclick = () => { localStorage.setItem('ps.cookie', b.dataset.a); c.remove(); });
}
export function afterPublic(root) { $$('[data-cookie-reopen]', root).forEach(b => b.onclick = () => cookieConsent(true)); }
