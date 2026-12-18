// ===== หน้าอาคาร 3 มิติ, โปรไฟล์, และข้อมูลผู้ใช้ละเอียดสำหรับหลังบ้าน =====
import { S } from './state.js';
import { esc, $, $$, icon, toast, modal, confirmDialog, fmtDate, fmtAgo, fmtNum, initials } from './ui.js';
import { deviceInfo, deviceLabel } from './device.js';
import { checkLocal, PW_MIN } from './password.js';

const go = p => (location.hash = '#' + p);
const CAT_VAR = { IVIVA: 'var(--c-iviva)', Graphic: 'var(--c-graphic)', Onsite: 'var(--c-onsite)' };
const ACT = {
  page: ['เปิดหน้า', 'eye'], upload: ['อัปโหลดรูป', 'upload'], view: ['ดูรูป', 'image'], edit: ['แก้ไขรูป', 'edit'], delete: ['ลบรูป', 'trash'],
  login: ['เข้าสู่ระบบ', 'key'], logout: ['ออกจากระบบ', 'logout'], signup: ['สมัครสมาชิก', 'user'], password: ['รหัสผ่าน', 'key'], profile: ['แก้โปรไฟล์', 'edit'],
};
const PAGE_NAME = { '/': 'หน้าแรก', '/login': 'เข้าสู่ระบบ', '/signup': 'สมัครสมาชิก', '/account': 'จัดการบัญชี', '/forgot': 'ลืมรหัสผ่าน', '/help': 'ช่วยเหลือ', '/privacy': 'ความเป็นส่วนตัว', '/terms': 'ข้อกำหนด', '/app': 'ภาพรวม', '/app/welcome': 'เริ่มต้นใช้งาน', '/app/buildings': 'อาคาร 3 มิติ', '/app/upload': 'อัปโหลดรูป', '/app/browse': 'โฟลเดอร์รูป', '/app/profile': 'โปรไฟล์', '/app/settings': 'ตั้งค่า', '/app/admin': 'หลังบ้าน' };
const pageName = p => PAGE_NAME[(p || '').split('?')[0]] || p;

async function load3d() { return import('./building3d.js'); }

// ---------------- อาคาร 3 มิติ ----------------
export async function buildingsPage(main) {
  main.innerHTML = `<div class="page-h"><div><h1>อาคาร 3 มิติ</h1><p>หมุน ซูม และคลิกชั้นเพื่อเปิดรูปของชั้นนั้น ชั้นที่สว่างกว่าคือชั้นที่มีรูปมากกว่า</p></div>
    <div class="row"><button class="btn" data-explode aria-pressed="false">${icon('list')}แยกชั้น</button><button class="btn" data-reset>${icon('home')}มุมมองทั้งหมด</button></div></div>
    <div class="bx" data-theme="dark">
      <div class="bx-stage"><div class="bx-canvas" data-c></div>
        <div class="bx-chips" data-chips role="toolbar" aria-label="เลือกอาคาร"></div>
        <div class="bx-legend"><span><i style="background:var(--c-iviva)"></i>IVIVA</span><span><i style="background:var(--c-graphic)"></i>Graphic</span><span><i style="background:var(--c-onsite)"></i>Onsite</span><span class="muted">สีชั้น = ประเภทที่มีมากที่สุด</span></div>
        <div class="bx-tip" data-tip hidden></div>
        <div class="bx-hint muted">ลากเพื่อหมุน · เลื่อนล้อเพื่อซูม · คลิกชั้นเพื่อเปิดรูป</div>
      </div>
      <aside class="bx-panel" data-panel><div class="skel" style="height:200px"></div></aside>
    </div>`;
  const photos = await S.loadPhotos().catch(() => []);
  const m = await load3d();
  const data = m.photosToBuildingData(photos);
  const host = $('[data-c]', main);
  const tip = $('[data-tip]', main);
  let sel = '';
  const scene = m.createBuildingScene(host, {
    mode: 'explorer', data,
    onHover: h => {
      if (!h) { tip.hidden = true; return; }
      const r = host.getBoundingClientRect();
      tip.hidden = false; tip.style.transform = `translate(${h.x - r.left + 14}px, ${h.y - r.top + 14}px)`;
      const cats = Object.entries(h.cats || {});
      tip.innerHTML = `<b>${esc(h.label)} · ชั้น ${esc(h.floor)}</b><div>${h.count ? `${fmtNum(h.count)} รูป` : 'ยังไม่มีรูป'}</div>${cats.length ? `<div class="tip-cats">${cats.map(([c, n]) => `<span><i style="background:${CAT_VAR[c]}"></i>${c} ${n}</span>`).join('')}</div>` : ''}<small>คลิกเพื่อเปิด</small>`;
    },
    onFloorClick: f => openFloor(f.building, f.floor, f.count),
  });
  if (scene.fallback) host.innerHTML = `<div class="empty"><h3>เครื่องนี้แสดงภาพ 3 มิติไม่ได้</h3><p>ใช้รายการชั้นด้านข้างแทนได้ตามปกติ</p></div>`;
  function openFloor(b, floor, count) {
    if (!count) return toast(`${b} ชั้น ${floor} ยังไม่มีรูป`);
    go(`/app/browse?path=${encodeURIComponent(b)}&floor=${encodeURIComponent(floor)}`);
  }
  function drawChips() {
    const list = scene.buildings();
    $('[data-chips]', main).innerHTML = `<button class="chip-btn" aria-pressed="${!sel}" data-b="">ทั้งหมด</button>` + list.map(b => `<button class="chip-btn" aria-pressed="${sel === b.id}" data-b="${esc(b.id)}">${esc(b.label)} <span class="mono">${fmtNum(b.total || 0)}</span></button>`).join('');
    $$('[data-b]', main).forEach(x => x.onclick = () => { sel = x.dataset.b; scene.focusBuilding(sel || null); drawChips(); drawPanel(); });
  }
  function drawPanel() {
    const list = scene.buildings();
    const P = $('[data-panel]', main);
    if (!sel) {
      P.innerHTML = `<h3>อาคารทั้งหมด</h3><p class="muted small">${photos.length ? `${fmtNum(photos.length)} รูปใน ${list.filter(b => b.total).length} อาคาร` : 'ยังไม่มีรูป อัปโหลดรูปแรกเพื่อให้ชั้นต่างๆ สว่างขึ้น'}</p>
        <div class="bx-blist">${list.map(b => `<button data-pick="${esc(b.id)}"><span class="bx-bi">${icon('building')}</span><span><b>${esc(b.label)}</b><small class="muted">${b.floors.length} ชั้น · ${b.floors.filter(f => f.count).length} ชั้นมีรูป</small></span><span class="mono">${fmtNum(b.total || 0)}</span></button>`).join('')}</div>
        ${photos.length ? '' : '<a class="btn primary block" href="#/app/upload">อัปโหลดรูป</a>'}`;
      $$('[data-pick]', P).forEach(x => x.onclick = () => { sel = x.dataset.pick; scene.focusBuilding(sel); drawChips(); drawPanel(); });
      return;
    }
    const b = list.find(x => x.id === sel); if (!b) return;
    const mx = Math.max(1, ...b.floors.map(f => f.count));
    P.innerHTML = `<div class="spread"><h3>${esc(b.label)}</h3><a class="small" href="#/app/browse?path=${encodeURIComponent(b.id)}">เปิดโฟลเดอร์</a></div>
      <p class="muted small">${fmtNum(b.total || 0)} รูป · ${b.floors.length} ชั้น</p>
      <div class="bx-floors">${[...b.floors].reverse().map(f => `<button data-fl="${esc(f.key)}" ${f.count ? '' : 'class="empty-f"'}><span class="fl">ชั้น ${esc(f.key)}</span><span class="fbar">${['IVIVA', 'Graphic', 'Onsite'].map(c => `<i style="width:${(f.cats[c] || 0) / mx * 100}%;background:${CAT_VAR[c]}"></i>`).join('')}</span><span class="mono">${f.count || ''}</span></button>`).join('')}</div>`;
    $$('[data-fl]', P).forEach(x => { x.onmouseenter = () => scene.pulseFloor(sel, x.dataset.fl); x.onclick = () => openFloor(sel, x.dataset.fl, b.floors.find(f => f.key === x.dataset.fl)?.count); });
  }
  drawChips(); drawPanel();
  $('[data-explode]', main).onclick = e => { const on = scene.toggleExploded(); e.currentTarget.setAttribute('aria-pressed', on); };
  $('[data-reset]', main).onclick = () => { sel = ''; scene.focusBuilding(null); drawChips(); drawPanel(); };
  return () => scene.destroy();
}

// การ์ด 3 มิติขนาดเล็กบนแดชบอร์ด
export async function mountMini3D(el, photos) {
  const m = await load3d();
  if (!el.isConnected) return () => {};
  const s = m.createBuildingScene(el, { mode: 'explorer', data: m.photosToBuildingData(photos), onFloorClick: f => f.count && go(`/app/browse?path=${encodeURIComponent(f.building)}&floor=${encodeURIComponent(f.floor)}`) });
  return () => s.destroy();
}

// ---------------- ตาราง/รายการที่ใช้ร่วมกัน ----------------
export function loginsTable(list, { showUser = false } = {}) {
  if (!list.length) return `<div class="empty"><h3>ยังไม่มีประวัติ</h3><p>ทุกครั้งที่เข้าสู่ระบบจะถูกบันทึกที่นี่</p></div>`;
  return `<div class="tscroll"><table class="t"><thead><tr><th>เวลา</th>${showUser ? '<th>ผู้ใช้</th>' : ''}<th>วิธี</th><th>อุปกรณ์</th><th>เบราว์เซอร์</th><th>หน้าจอ · ภาษา · โซนเวลา</th><th>ผล</th></tr></thead><tbody>
  ${list.slice(0, 300).map(x => `<tr><td style="white-space:nowrap">${fmtDate(x.at)}<div class="muted small">${fmtAgo(x.at)}</div></td>${showUser ? `<td><b>${esc(x.name || '-')}</b><div class="muted small">${esc(x.email)}</div></td>` : ''}<td>${esc(x.method)}</td><td>${esc(x.type || '')}<div class="muted small">${esc(x.os || '')}</div></td><td>${esc(x.browser || '')}</td><td class="mono small">${esc(x.screen || '')} · ${esc(x.lang || '')}<br>${esc(x.tz || '')}</td><td>${x.ok ? '<span class="chip ok">สำเร็จ</span>' : '<span class="chip err">ไม่สำเร็จ</span>'}</td></tr>`).join('')}
  </tbody></table></div>`;
}
export function activityList(list, { showUser = false } = {}) {
  if (!list.length) return `<div class="empty"><h3>ยังไม่มีกิจกรรม</h3><p>การเปิดหน้า อัปโหลด ดูรูป และแก้ไข จะแสดงที่นี่</p></div>`;
  return `<ol class="timeline">${list.slice(0, 200).map(a => { const [l, ic] = ACT[a.type] || [a.type, 'info']; return `<li class="tl-${esc(a.type)}"><span class="tl-ic">${icon(ic)}</span><div><b>${l}</b> ${a.type === 'page' ? esc(pageName(a.detail)) : `<span class="mono small">${esc(a.detail || '')}</span>`}<div class="muted small">${showUser ? `${esc(a.name || 'ผู้เยี่ยมชม')}${a.email ? ` (${esc(a.email)})` : ` · ผู้เยี่ยมชม ${esc((a.visitor || '').slice(0, 8))}`} · ` : ''}${fmtDate(a.at)}</div></div></li>`; }).join('')}</ol>`;
}
function storageTable() {
  const demo = S.backend.auth.mode === 'demo';
  const rows = [
    ['ชื่อ นามสกุล อีเมล หน่วยงาน ตำแหน่ง เบอร์โทร', 'localStorage › ps.users', 'Firestore › users/{uid}'],
    ['รหัสผ่าน (เก็บเฉพาะค่าแฮช PBKDF2 ไม่เก็บรหัสจริง)', 'localStorage › ps.users (hash + salt)', 'Firebase Authentication (scrypt)'],
    ['ประวัติเข้าสู่ระบบ (เวลา วิธี อุปกรณ์ เบราว์เซอร์ OS หน้าจอ ภาษา โซนเวลา)', 'localStorage › ps.logins', 'Firestore › loginHistory'],
    ['กิจกรรมและการเข้าชมหน้า', 'localStorage › ps.activity', 'Firestore › activity'],
    ['รูปและข้อมูลรูป', 'IndexedDB › photosort-demo', 'Cloud Storage › sorted/… + Firestore › photos'],
    ['บันทึกการแก้ไขสำหรับตรวจสอบ', 'localStorage › ps.audit', 'Firestore › auditLog (แก้/ลบไม่ได้)'],
  ];
  return `<div class="tscroll"><table class="t"><thead><tr><th>ข้อมูล</th><th>${demo ? '<span class="chip ok">ใช้อยู่</span> ' : ''}โหมดเดโม (เบราว์เซอร์นี้)</th><th>${!demo ? '<span class="chip ok">ใช้อยู่</span> ' : ''}ใช้งานจริง (Firebase)</th></tr></thead><tbody>${rows.map(r => `<tr><td>${r[0]}</td><td class="mono small">${r[1]}</td><td class="mono small">${r[2]}</td></tr>`).join('')}</tbody></table></div>`;
}

// ---------------- โปรไฟล์ ----------------
export async function profilePage(main) {
  const u = S.user, A = S.backend.auth, db = S.backend.db;
  const [logins, acts, photos] = await Promise.all([db.listLogins?.(u.uid).catch(() => []) ?? [], db.listActivity?.(u.uid).catch(() => []) ?? [], S.loadPhotos().catch(() => [])]);
  const mine = photos.filter(p => p.uploadedBy === u.uid);
  const dev = deviceInfo();
  const count = t => acts.filter(a => a.type === t).length;
  main.innerHTML = `<section class="prof-hero" data-theme="dark">
      <div class="ph-bg" aria-hidden="true"></div>
      <div class="ph-av">${esc(initials(u.displayName || u.email))}</div>
      <div class="ph-info"><h1>${esc(u.displayName || '-')}</h1><p>${esc([u.position, u.org].filter(Boolean).join(' · ') || 'ยังไม่ได้ระบุตำแหน่งและหน่วยงาน')}</p>
        <div class="ph-chips"><span class="chip">${u.role === 'admin' ? 'ผู้ดูแลระบบ' : u.role === 'viewer' ? 'ดูอย่างเดียว' : 'สมาชิก'}</span><span class="chip">สมาชิกตั้งแต่ ${fmtDate(u.createdAt)}</span><span class="chip">เข้าสู่ระบบ ${fmtNum(u.loginCount || logins.filter(l => l.ok).length)} ครั้ง</span></div></div>
    </section>
    <div class="kpis" style="margin-top:18px">
      <div class="card kpi"><div class="k-l">${icon('upload')}รูปที่อัปโหลด</div><div class="k-v">${fmtNum(mine.length)}</div></div>
      <div class="card kpi"><div class="k-l">${icon('image')}รูปที่เปิดดู</div><div class="k-v">${fmtNum(count('view'))}</div></div>
      <div class="card kpi"><div class="k-l">${icon('eye')}หน้าที่เข้าชม</div><div class="k-v">${fmtNum(count('page'))}</div></div>
      <div class="card kpi"><div class="k-l">${icon('key')}เข้าสู่ระบบล่าสุด</div><div class="k-v" style="font-size:1.1rem">${u.lastLoginAt ? fmtAgo(u.lastLoginAt) : '-'}</div><div class="k-s">${u.lastLoginAt ? fmtDate(u.lastLoginAt) : ''}</div></div>
    </div>
    <div class="prof-grid">
      <section class="card stack"><h2>ข้อมูลส่วนตัว</h2>
        <form class="stack" data-prof>
          <div class="two"><label class="field">ชื่อ<input class="input" name="firstName" value="${esc(u.firstName)}" autocomplete="given-name" required></label><label class="field">นามสกุล<input class="input" name="lastName" value="${esc(u.lastName)}" autocomplete="family-name" required></label></div>
          <label class="field">อีเมล<input class="input" value="${esc(u.email)}" disabled><span class="hint">ใช้เป็นชื่อผู้ใช้ เปลี่ยนไม่ได้</span></label>
          <div class="two"><label class="field">หน่วยงาน / บริษัท<input class="input" name="org" value="${esc(u.org)}" autocomplete="organization"></label><label class="field">ตำแหน่ง<input class="input" name="position" value="${esc(u.position)}" autocomplete="organization-title"></label></div>
          <label class="field">เบอร์โทร<input class="input" type="tel" name="phone" value="${esc(u.phone)}" autocomplete="tel"></label>
          <div class="row"><button class="btn primary">บันทึกข้อมูล</button><button class="btn" type="button" data-pw>${icon('key')}เปลี่ยนรหัสผ่าน</button></div>
        </form>
      </section>
      <section class="card stack"><h2>อุปกรณ์ที่ใช้อยู่ตอนนี้</h2>
        <dl class="kv"><dt>ประเภท</dt><dd>${esc(dev.type)}</dd><dt>ระบบปฏิบัติการ</dt><dd>${esc(dev.os)}</dd><dt>เบราว์เซอร์</dt><dd>${esc(dev.browser)}</dd><dt>หน้าจอ</dt><dd>${esc(dev.screen)}</dd><dt>ภาษา</dt><dd>${esc(dev.lang)}</dd><dt>โซนเวลา</dt><dd>${esc(dev.tz)}</dd>
        ${u.signupDevice ? `<dt>สมัครจาก</dt><dd>${esc(deviceLabel(u.signupDevice))}</dd>` : ''}</dl>
        <p class="muted small" style="margin:0">หมายเหตุ: เว็บไม่บันทึกตำแหน่ง GPS ของคุณ และเบราว์เซอร์อ่าน IP เองไม่ได้ (ระบบจริงบันทึก IP ที่เซิร์ฟเวอร์)</p>
      </section>
    </div>
    <section class="card" style="margin-top:18px"><div class="card-h"><h2>ประวัติการเข้าสู่ระบบ</h2><span class="muted small">${logins.length} ครั้ง</span></div>${loginsTable(logins)}</section>
    <div class="prof-grid" style="margin-top:18px">
      <section class="card"><div class="card-h"><h2>กิจกรรมล่าสุด</h2><span class="muted small">${acts.length} รายการ</span></div>${activityList(acts)}</section>
      <section class="card stack"><h2>ข้อมูลของคุณเก็บที่ไหน</h2>${storageTable()}
        <div class="row"><button class="btn" data-export>${icon('download')}ดาวน์โหลดข้อมูลทั้งหมดของฉัน</button><a class="btn danger" href="#/account">${icon('trash')}ลบบัญชี</a></div></section>
    </div>`;
  $('[data-prof]', main).onsubmit = async e => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)); for (const k in f) f[k] = f[k].trim(); await A.updateProfile(f); toast('บันทึกข้อมูลแล้ว', 'ok'); profilePage(main); };
  $('[data-pw]', main).onclick = () => changePasswordDialog();
  $('[data-export]', main).onclick = () => {
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), profile: u, loginHistory: logins, activity: acts, photos: mine.map(({ metrics, ...p }) => p) }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'my-photosort-data.json'; a.click();
  };
}

export function changePasswordDialog() {
  const u = S.user;
  const d = modal({ title: 'เปลี่ยนรหัสผ่าน', body: `<form class="stack" data-f id="cpw">
    ${u.hasPassword === false && S.backend.auth.mode === 'demo' ? '<div class="alert info">บัญชีนี้ยังไม่เคยตั้งรหัสผ่าน (เข้าด้วย Google/อีเมล) เว้นช่องรหัสปัจจุบันว่างได้</div>' : ''}
    <label class="field">รหัสผ่านปัจจุบัน<input class="input" type="password" name="old" autocomplete="current-password"></label>
    <label class="field">รหัสผ่านใหม่<input class="input" type="password" name="pw" autocomplete="new-password" required><span class="hint">ตั้งได้ตามใจชอบ อย่างน้อย ${PW_MIN} ตัวอักษร</span></label>
    <label class="field">ยืนยันรหัสผ่านใหม่<input class="input" type="password" name="pw2" autocomplete="new-password" required></label><div data-m></div></form>`,
    footer: `<button class="btn" data-close>ยกเลิก</button><button class="btn primary" form="cpw">บันทึก</button>` });
  $('[data-f]', d).onsubmit = async e => {
    e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)); const m = $('[data-m]', d);
    const c = checkLocal(f.pw, { email: u.email });
    if (!c.ok) return (m.innerHTML = `<div class="alert err">${c.issues.join(' · ')}</div>`);
    if (f.pw !== f.pw2) return (m.innerHTML = `<div class="alert err">รหัสผ่านใหม่ทั้งสองช่องไม่ตรงกัน</div>`);
    try { S.suppressRender = true; await S.backend.auth.changePassword(u.email, f.old, f.pw); S.suppressRender = false; d.close(); toast('เปลี่ยนรหัสผ่านแล้ว', 'ok'); }
    catch (err) { S.suppressRender = false; m.innerHTML = `<div class="alert err">${esc(err.message)}</div>`; }
  };
}

// ---------------- หลังบ้าน: รายละเอียดผู้ใช้ ----------------
export async function adminUsers(P) {
  const db = S.backend.db;
  const [users, photos, logins] = await Promise.all([db.listUsers(), S.loadPhotos(), db.listLogins?.().catch(() => []) ?? []]);
  P.innerHTML = `<div class="card flush tscroll"><table class="t"><thead><tr><th>ผู้ใช้</th><th>หน่วยงาน / ตำแหน่ง</th><th>สิทธิ์</th><th>รูป</th><th>เข้าสู่ระบบ</th><th>สมัครเมื่อ</th><th></th></tr></thead><tbody>
    ${users.map(x => { const ls = logins.filter(l => l.uid === x.uid && l.ok); return `<tr><td><div class="urow"><span class="avatar sm">${esc(initials(x.displayName || x.email))}</span><div><b>${esc(x.displayName)}</b><div class="muted small">${esc(x.email)}</div></div></div></td>
    <td>${esc(x.org || '-')}<div class="muted small">${esc(x.position || '')}</div></td>
    <td><label class="sr-only" for="r${esc(x.uid)}">สิทธิ์</label><select class="input" id="r${esc(x.uid)}" data-role="${esc(x.uid)}" style="min-height:34px;width:auto" ${x.uid === S.user.uid ? 'disabled title="เปลี่ยนสิทธิ์ตัวเองไม่ได้"' : ''}>${[['admin', 'ผู้ดูแลระบบ'], ['member', 'สมาชิก'], ['viewer', 'ดูอย่างเดียว']].map(([v, l]) => `<option value="${v}" ${x.role === v ? 'selected' : ''}>${l}</option>`).join('')}</select></td>
    <td class="mono">${photos.filter(p => p.uploadedBy === x.uid).length}</td>
    <td>${fmtNum(x.loginCount || ls.length)} ครั้ง<div class="muted small">${x.lastLoginAt ? 'ล่าสุด ' + fmtAgo(x.lastLoginAt) : ''}</div></td>
    <td style="white-space:nowrap">${fmtDate(x.createdAt)}</td>
    <td><button class="btn sm" data-detail="${esc(x.uid)}">ดูรายละเอียด</button></td></tr>`; }).join('')}</tbody></table></div>
    <p class="muted small" style="margin-top:10px">สิทธิ์ถูกตรวจที่ฝั่งเซิร์ฟเวอร์ด้วย Firestore Security Rules ไม่ใช่แค่ซ่อนปุ่มบนหน้าเว็บ</p>`;
  $$('[data-role]', P).forEach(s => s.onchange = async () => { await db.setRole(s.dataset.role, s.value); toast('เปลี่ยนสิทธิ์แล้ว', 'ok'); });
  $$('[data-detail]', P).forEach(b => b.onclick = () => userDetail(b.dataset.detail, () => adminUsers(P)));
}

async function userDetail(uid, onChange) {
  const db = S.backend.db;
  const [u, logins, acts, photos] = await Promise.all([db.getUser?.(uid) ?? (await db.listUsers()).find(x => x.uid === uid), db.listLogins?.(uid).catch(() => []) ?? [], db.listActivity?.(uid).catch(() => []) ?? [], S.loadPhotos()]);
  if (!u) return toast('ไม่พบผู้ใช้', 'err');
  const n = t => acts.filter(a => a.type === t).length;
  const d = modal({ title: u.displayName || u.email, wide: true, body: `<div class="ud">
    <div class="ud-head"><span class="avatar lg">${esc(initials(u.displayName || u.email))}</span><div><h3 style="margin:0">${esc(u.displayName)}</h3><div class="muted">${esc(u.email)}</div></div></div>
    <dl class="kv two-col"><dt>ชื่อ</dt><dd>${esc(u.firstName || '-')}</dd><dt>นามสกุล</dt><dd>${esc(u.lastName || '-')}</dd><dt>หน่วยงาน</dt><dd>${esc(u.org || '-')}</dd><dt>ตำแหน่ง</dt><dd>${esc(u.position || '-')}</dd><dt>เบอร์โทร</dt><dd>${esc(u.phone || '-')}</dd><dt>สิทธิ์</dt><dd>${esc(u.role)}</dd>
    <dt>สมัครเมื่อ</dt><dd>${fmtDate(u.createdAt)}</dd><dt>สมัครจาก</dt><dd>${esc(deviceLabel(u.signupDevice))}</dd><dt>เข้าสู่ระบบล่าสุด</dt><dd>${u.lastLoginAt ? fmtDate(u.lastLoginAt) : '-'}</dd><dt>จำนวนครั้ง</dt><dd>${fmtNum(u.loginCount || 0)}</dd>
    <dt>รูปที่อัปโหลด</dt><dd>${photos.filter(p => p.uploadedBy === uid).length}</dd><dt>ดูรูป / เปิดหน้า</dt><dd>${n('view')} / ${n('page')}</dd></dl>
    <h3>ประวัติการเข้าสู่ระบบ</h3>${loginsTable(logins)}
    <h3 style="margin-top:16px">กิจกรรม</h3>${activityList(acts)}</div>`,
    footer: uid === S.user.uid ? '<button class="btn" data-close>ปิด</button>' : `<button class="btn danger" data-del>${icon('trash')}ลบผู้ใช้นี้</button><button class="btn" data-close>ปิด</button>` });
  $('[data-del]', d)?.addEventListener('click', async () => {
    if (!(await confirmDialog({ title: `ลบ ${u.displayName}?`, message: 'ลบบัญชี รูป ประวัติเข้าสู่ระบบ และกิจกรรมของผู้ใช้นี้ กู้คืนไม่ได้', confirm: 'ลบผู้ใช้', danger: true }))) return;
    await db.adminDeleteUser(uid); S.invalidate(); d.close(); toast('ลบผู้ใช้แล้ว', 'ok'); onChange?.();
  });
}

export async function adminLogins(P) {
  const list = await S.backend.db.listLogins?.().catch(() => []) ?? [];
  const ok = list.filter(l => l.ok).length;
  const by = k => list.reduce((m, l) => (m[l[k]] = (m[l[k]] || 0) + 1, m), {});
  const top = o => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, v]) => `<span class="chip">${esc(k)} <b>${v}</b></span>`).join(' ');
  P.innerHTML = `<div class="kpis"><div class="card kpi"><div class="k-l">เข้าสู่ระบบทั้งหมด</div><div class="k-v">${fmtNum(list.length)}</div></div><div class="card kpi"><div class="k-l">สำเร็จ / ไม่สำเร็จ</div><div class="k-v">${fmtNum(ok)} / <span style="color:var(--err)">${fmtNum(list.length - ok)}</span></div></div>
    <div class="card kpi"><div class="k-l">อุปกรณ์</div><div class="k-s" style="margin-top:8px">${top(by('type')) || '-'}</div></div><div class="card kpi"><div class="k-l">เบราว์เซอร์</div><div class="k-s" style="margin-top:8px">${top(by('browser')) || '-'}</div></div></div>
    <div class="card">${loginsTable(list, { showUser: true })}</div>`;
}
export async function adminActivity(P) {
  const list = await S.backend.db.listActivity?.().catch(() => []) ?? [];
  const pages = list.filter(a => a.type === 'page');
  const visitors = new Set(pages.map(a => a.visitor)).size;
  const byPage = pages.reduce((m, a) => { const k = pageName(a.detail); m[k] = (m[k] || 0) + 1; return m; }, {});
  const mx = Math.max(1, ...Object.values(byPage));
  P.innerHTML = `<div class="kpis"><div class="card kpi"><div class="k-l">การเข้าชมหน้า</div><div class="k-v">${fmtNum(pages.length)}</div></div><div class="card kpi"><div class="k-l">ผู้เยี่ยมชม (เครื่อง)</div><div class="k-v">${fmtNum(visitors)}</div></div>
    <div class="card kpi"><div class="k-l">อัปโหลด / ดูรูป</div><div class="k-v">${fmtNum(list.filter(a => a.type === 'upload').length)} / ${fmtNum(list.filter(a => a.type === 'view').length)}</div></div><div class="card kpi"><div class="k-l">ผู้เยี่ยมชมที่ยังไม่ล็อกอิน</div><div class="k-v">${fmtNum(pages.filter(a => !a.uid).length)}</div><div class="k-s">ครั้ง</div></div></div>
    <div class="prof-grid"><section class="card"><h3>หน้าที่มีคนเข้ามากที่สุด</h3><div class="blist pages">${Object.entries(byPage).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([k, v]) => `<div class="brow"><b>${esc(k)}</b><div class="bar"><i style="width:${v / mx * 100}%;background:var(--brand)"></i></div><span class="n">${v}</span></div>`).join('') || '<p class="muted">ยังไม่มีข้อมูล</p>'}</div></section>
    <section class="card"><h3>กิจกรรมล่าสุดทั้งระบบ</h3>${activityList(list, { showUser: true })}</section></div>`;
}
