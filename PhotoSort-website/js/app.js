import { CONFIG, isFirebase } from './config.js';
import { S, applyTheme } from './state.js';
import { t } from './i18n.js';
import { esc, $, $$, icon, toast, fmtAgo, initials } from './ui.js';
import { landingPage } from './landing.js';
import { authPage, forgotPage } from './auth.js';
import { createDemoBackend } from './backend-demo.js';
import * as V from './views.js';

const root = document.getElementById('root');

// ---------------- router ----------------
const routes = {
  '/': { view: () => landingPage(root, { header: pubHeader, footer, after: V.afterPublic }), public: true },
  '/login': { view: p => authPage(root, p, 'login'), public: true, guestOnly: true },
  '/signup': { view: p => authPage(root, p, 'signup'), public: true, guestOnly: true },
  '/account': { view: p => authPage(root, p, 'account'), public: true },
  '/forgot': { view: () => forgotPage(root), public: true },
  '/help': { view: p => publicPage(V.helpPage, p), public: true },
  '/privacy': { view: p => publicPage(V.privacyPage, p), public: true },
  '/terms': { view: p => publicPage(V.termsPage, p), public: true },
  '/app': { view: p => appShell(V.dashboard, p, 'dashboard') },
  '/app/welcome': { view: p => appShell(V.welcome, p, 'dashboard') },
  '/app/buildings': { view: p => appShell(V.buildingsPage, p, 'buildings') },
  '/app/profile': { view: p => appShell(V.profilePage, p, 'profile') },
  '/app/upload': { view: p => appShell(V.uploadPage, p, 'upload') },
  '/app/browse': { view: p => appShell(V.browsePage, p, 'browse') },
  '/app/settings': { view: p => appShell(V.settingsPage, p, 'settings') },
  '/app/admin': { view: p => appShell(V.adminPage, p, 'admin'), admin: true },
};

export function go(path) { location.hash = '#' + path; }
function parseHash() {
  const h = location.hash.slice(1) || '/';
  const [path, qs] = h.split('?');
  return { path, params: Object.fromEntries(new URLSearchParams(qs || '')) };
}

let unmount = null;
async function render() {
  const { path, params } = parseHash();
  unmount?.(); unmount = null;
  document.querySelectorAll('dialog[open]').forEach(d => d.close());
  document.querySelector('.menu')?.remove();
  if (CONFIG.maintenance && !(S.user?.role === 'admin')) return (root.innerHTML = maintenancePage());
  const r = routes[path];
  if (!r) return publicPage(() => notFound(), params);
  if (!r.public && !S.user) { sessionStorage.setItem('ps.after', location.hash); return go('/login'); }
  if (r.guestOnly && S.user) return go('/app');
  if (r.admin && S.user?.role !== 'admin') return appShell(() => `<div class="center-page"><div><div class="code">403</div><h2>หน้านี้สำหรับผู้ดูแลระบบ</h2><p class="muted">บัญชีของคุณยังไม่มีสิทธิ์แอดมิน ติดต่อผู้ดูแลเพื่อขอสิทธิ์</p><a class="btn" href="#/app">กลับหน้าภาพรวม</a></div></div>`, params, '');
  trackPage(path, params);
  try {
    const res = await r.view(params);
    if (typeof res === 'function') unmount = res;
  } catch (e) {
    console.error(e);
    root.innerHTML = errorPage(e);
  }
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', render);
// บันทึกการเข้าชมหน้า (ทั้งผู้ใช้และผู้เยี่ยมชม) ไม่บันทึกซ้ำถ้ารีเฟรชหน้าเดิมภายใน 5 วินาที
let lastPage = { p: '', t: 0 };
function trackPage(path, params) {
  const p = path + (params.tab ? '?tab=' + params.tab : '');
  if (p === lastPage.p && Date.now() - lastPage.t < 5000) return;
  lastPage = { p, t: Date.now() };
  try { S.backend.db.track?.('page', p, { title: document.title, ref: document.referrer ? new URL(document.referrer).host : '' }); } catch {}
}

// ---------------- shells ----------------
function pubHeader(overlay = false) {
  return `<a class="skip" href="#main">ข้ามไปเนื้อหา</a>
  <header class="pub-top ${overlay ? 'overlay' : ''}" ${overlay ? 'data-theme="dark"' : ''}><div class="in">
    <a class="logo" href="#/">${icon('logo')}<span>${CONFIG.appName}</span></a>
    <nav aria-label="เมนูหลัก">
      <a class="hide-m" href="#/#lp-how">วิธีใช้</a>
      <a class="hide-m" href="#/help">${t('help')}</a>
      ${S.user ? `<a class="btn primary" href="#/app">เข้าแอป</a>` : `<a href="#/login">${t('signin')}</a><a class="btn primary" href="#/signup">${t('start')}</a>`}
    </nav></div></header>`;
}
export function footer() {
  return `<footer class="site"><div class="in">
    <div><a class="logo" href="#/">${icon('logo')}<span>${CONFIG.appName}</span></a><p class="muted" style="margin-top:10px">ระบบคัดแยกและจัดเก็บรูปงานทดสอบระบบควบคุมแสงสว่าง ตามอินเด็กโค้ด ตึก ชั้น และประเภทภาพ</p></div>
    <div><h4>ผลิตภัณฑ์</h4><ul><li><a href="#/app/upload">อัปโหลดรูป</a></li><li><a href="#/app/browse">โฟลเดอร์รูป</a></li><li><a href="#/help">LINE bot</a></li></ul></div>
    <div><h4>ช่วยเหลือ</h4><ul><li><a href="#/help">คำถามที่พบบ่อย</a></li><li><a href="#/help#contact">ติดต่อเรา</a></li></ul></div>
    <div><h4>นโยบาย</h4><ul><li><a href="#/privacy">ความเป็นส่วนตัว (PDPA)</a></li><li><a href="#/terms">ข้อกำหนดการใช้งาน</a></li><li><button class="btn ghost sm" style="padding:0" data-cookie-reopen>ตั้งค่าคุกกี้</button></li></ul></div>
  </div></footer>`;
}
function publicPage(fn, params) {
  root.innerHTML = `${pubHeader()}<main id="main" class="wrap" style="padding-top:32px">${fn(params)}</main>${footer()}`;
  V.afterPublic?.(root);
}

function appShell(fn, params, active) {
  const u = S.user;
  const nav = (k, href, ic) => `<a href="${href}" ${active === k ? 'aria-current="page"' : ''}>${icon(ic)}<span>${t(k)}</span></a>`;
  root.innerHTML = `<a class="skip" href="#main">ข้ามไปเนื้อหา</a>
  ${S.backend.auth.mode === 'demo' && S.backend.db.mode !== 'bot' ? `<div class="banner demo">โหมดเดโม: ข้อมูลเก็บในเบราว์เซอร์นี้เท่านั้น · ใส่ค่า Firebase ใน <code>js/config.js</code> เพื่อใช้งานจริง</div>` : ''}
  <div class="app">
    <aside class="side" aria-label="เมนูหลัก">
      <a class="logo" href="#/">${icon('logo')}<span>${CONFIG.appName}</span></a>
      <div class="sect">${t('work')}</div>
      <nav>${nav('dashboard', '#/app', 'home')}${nav('buildings', '#/app/buildings', 'building')}${nav('upload', '#/app/upload', 'upload')}${nav('browse', '#/app/browse', 'folder')}</nav>
      <div class="sect">${t('account')}</div>
      <nav>${nav('profile', '#/app/profile', 'user')}${nav('settings', '#/app/settings', 'settings')}${u.role === 'admin' ? nav('admin', '#/app/admin', 'shield') : ''}${nav('help', '#/help', 'help')}</nav>
      <div class="foot"><b>ส่งรูปผ่าน LINE ได้ด้วย</b><br>พิมพ์อินเด็กโค้ดแล้วส่งรูปในแชต ระบบจะแยกเข้าโฟลเดอร์เดียวกับเว็บ</div>
    </aside>
    <div class="main">
      <header class="topbar">
        <form class="search" role="search" data-search>${icon('search')}<label class="sr-only" for="q">${t('search')}</label><input id="q" class="input" name="q" placeholder="${t('search')}" autocomplete="off"><kbd>/</kbd></form>
        <div class="right">
          <a class="btn primary sm" href="#/app/upload" style="margin-right:6px">${icon('upload')}<span class="hide-s">อัปโหลด</span></a>
          <div style="position:relative"><button class="icon-btn" data-notif aria-label="${t('notifications')}" aria-haspopup="true">${icon('bell')}<span class="dot" hidden></span></button></div>
          <div style="position:relative"><button class="avatar" data-profile aria-label="${t('profile')}" aria-haspopup="true">${esc(initials(u.displayName || u.email))}</button></div>
        </div>
      </header>
      <main id="main" class="content" tabindex="-1"></main>
      ${footer()}
    </div>
    <nav class="bottom-nav" aria-label="เมนูมือถือ">${nav('dashboard', '#/app', 'home')}${nav('buildings', '#/app/buildings', 'building')}${nav('upload', '#/app/upload', 'upload')}${nav('browse', '#/app/browse', 'folder')}${nav('profile', '#/app/profile', 'user')}</nav>
  </div>`;
  const main = $('#main');
  $('[data-search]').onsubmit = e => { e.preventDefault(); const q = new FormData(e.target).get('q').trim(); go('/app/browse' + (q ? '?q=' + encodeURIComponent(q) : '')); };
  $('[data-profile]').onclick = e => toggleMenu(e.currentTarget, profileMenu());
  $('[data-notif]').onclick = async e => toggleMenu(e.currentTarget, await notifMenu());
  refreshNotifDot();
  V.afterPublic?.(root);
  return fn(main, params);
}

function toggleMenu(anchor, html) {
  const open = $('.menu');
  if (open) { open.remove(); if (open.previousElementSibling === anchor) return; }
  const m = document.createElement('div'); m.className = 'menu'; m.innerHTML = html;
  anchor.after(m);
  const close = ev => { if (!m.contains(ev.target) && ev.target !== anchor) { m.remove(); document.removeEventListener('click', close); } };
  setTimeout(() => document.addEventListener('click', close));
  m.addEventListener('click', e => { if (e.target.closest('a')) m.remove(); });
  $('[data-signout]', m)?.addEventListener('click', async () => { m.remove(); await S.backend.auth.signOut(); toast('ออกจากระบบแล้ว'); go('/'); });
}
function profileMenu() {
  const u = S.user;
  return `<div class="mh"><b>${esc(u.displayName)}</b><div class="muted" style="font-size:.85rem">${esc(u.email)}</div>${u.position || u.org ? `<div class="muted" style="font-size:.82rem">${esc([u.position, u.org].filter(Boolean).join(' · '))}</div>` : ''}<span class="chip" style="margin-top:6px">${u.role === 'admin' ? 'ผู้ดูแลระบบ' : 'สมาชิก'}</span></div>
  <a href="#/app/profile">${icon('user')}โปรไฟล์และประวัติการใช้งาน</a>
  <a href="#/app/settings">${icon('settings')}ตั้งค่าและความปลอดภัย</a>
  ${u.role === 'admin' ? `<a href="#/app/admin">${icon('shield')}หลังบ้าน</a>` : ''}
  <a href="#/help">${icon('help')}ช่วยเหลือ</a>
  <button data-signout>${icon('logout')}${t('signout')}</button>`;
}
async function notifMenu() {
  const [audit, photos] = await Promise.all([S.backend.db.listAudit().catch(() => []), S.loadPhotos().catch(() => [])]);
  const low = photos.filter(p => (p.confidence ?? 1) < 0.7).length;
  localStorage.setItem('ps.notifSeen', Date.now()); refreshNotifDot();
  const items = audit.slice(0, 6).map(a => `<div class="notif-item"><b>${esc(a.action)}</b> ${esc(a.detail || '')}<div class="muted" style="font-size:.78rem">${esc(a.by)} · ${fmtAgo(a.at)}</div></div>`).join('');
  return `<div class="mh"><b>${t('notifications')}</b></div>
    ${low ? `<a href="#/app/browse?review=1" class="notif-item" style="color:var(--warn)">${icon('info')} มี ${low} รูปที่ระบบไม่มั่นใจ รอตรวจ</a>` : ''}
    ${items || '<div class="notif-item muted">ยังไม่มีการแจ้งเตือน</div>'}`;
}
async function refreshNotifDot() {
  const a = await S.backend.db.listAudit().catch(() => []);
  const seen = +localStorage.getItem('ps.notifSeen') || 0;
  const dot = $('[data-notif] .dot'); if (dot) dot.hidden = !a.some(x => x.at > seen && x.by !== S.user?.email);
}
document.addEventListener('keydown', e => {
  if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { const q = $('#q'); if (q) { e.preventDefault(); q.focus(); } }
});

// ---------------- system pages ----------------
function notFound() { return `<div class="center-page"><div><div class="code">404</div><h2>ไม่พบหน้านี้</h2><p class="muted">ลิงก์อาจพิมพ์ผิดหรือหน้าถูกย้ายไปแล้ว</p><div class="row" style="justify-content:center"><a class="btn primary" href="#/">หน้าแรก</a><a class="btn" href="#/app/browse">ไปที่โฟลเดอร์รูป</a></div></div></div>`; }
function errorPage(e) { return `<div class="center-page"><div><div class="code">500</div><h2>เกิดข้อผิดพลาดในระบบ</h2><p class="muted">ลองโหลดหน้าใหม่ ถ้ายังไม่หายแจ้งผู้ดูแลพร้อมข้อความนี้</p><pre class="mono" style="background:var(--surface-2);padding:10px;border-radius:8px;max-width:520px;white-space:pre-wrap;text-align:left">${esc(e?.message || e)}</pre><button class="btn primary" onclick="location.reload()">โหลดใหม่</button></div></div>`; }
function maintenancePage() { return `<div class="center-page"><div>${icon('logo')}<h2 style="margin-top:16px">ปิดปรับปรุงชั่วคราว</h2><p class="muted">เรากำลังอัปเดตระบบ จะกลับมาในไม่ช้า ระหว่างนี้ส่งรูปผ่าน LINE ได้ตามปกติ</p></div></div>`; }

// ---------------- offline + cookie ----------------
function offlineBanner() {
  const show = () => { let b = $('.banner.offline'); if (!navigator.onLine && !b) { b = document.createElement('div'); b.className = 'banner offline'; b.setAttribute('role', 'status'); b.textContent = 'ออฟไลน์อยู่ ข้อมูลที่เห็นอาจไม่ล่าสุด ระบบจะเชื่อมต่อใหม่อัตโนมัติ'; document.body.prepend(b); } else if (navigator.onLine && b) { b.remove(); toast('กลับมาออนไลน์แล้ว', 'ok'); } };
  addEventListener('online', show); addEventListener('offline', show); show();
}

// ---------------- boot ----------------
async function boot() {
  applyTheme();
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => applyTheme());
  root.innerHTML = `<div class="center-page"><span class="spinner" style="color:var(--brand);width:28px;height:28px"></span></div>`;
  try {
    S.backend = isFirebase() ? await (await import('./backend-firebase.js')).createFirebaseBackend() : createDemoBackend();
  } catch (e) {
    console.error(e); toast('เชื่อมต่อ Firebase ไม่ได้ ใช้โหมดเดโมแทน', 'err');
    S.backend = createDemoBackend();
  }
  if (CONFIG.botApi.baseUrl && CONFIG.botApi.useAsStorage) {
    const { withBotStorage } = await import('./backend-bot.js');
    S.backend.db = withBotStorage(S.backend.db, S.backend.auth);
  }
  let first = true;
  S.backend.auth.onChange(u => {
    const was = S.user?.uid; S.user = u;
    if (u?.prefs?.theme) applyTheme(u.prefs.theme);
    if (was !== u?.uid) S.invalidate();
    if (!first && !S.suppressRender) render();
  });
  first = false;
  offlineBanner();
  V.cookieConsent();
  render();
}
boot();
