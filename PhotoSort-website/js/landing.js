// ===== หน้าแรก: ฉากอาคาร 3 มิติเต็มจอ + เรื่องราวของระบบ =====
import { CONFIG } from './config.js';
import { S } from './state.js';
import { esc, $, $$, icon } from './ui.js';

const FEED = [
  ['CUP-002-0007-EE-CENL-CONUNT-002 Relay D14', 'ABB CUB', 'Graphic'],
  ['O02-026-0033-EE-LTG-CR33', 'O02 · Floor 26', 'IVIVA'],
  ['O02-008-0012-EE-LTG-ZN04', 'O02', 'Onsite'],
  ['CI-0B1-0004-ME-JETFAN-003', 'CI', 'Onsite'],
  ['CUP-001-0009-EE-CENL-CONUNT-001 Relay 3', 'ABB CUB', 'IVIVA'],
  ['O02-010-0021-EE-LTG-CS35', 'O02 · Floor 10', 'IVIVA'],
  ['O02-015-0002-EE-LTG-ZN01', 'O02', 'Graphic'],
];

export function landingPage(root, { header, footer, after }) {
  const signedIn = !!S.user;
  root.innerHTML = `${header(true)}
  <main id="main" class="lp" data-theme="dark">
    <section class="lp-hero" aria-label="แนะนำระบบ">
      <img class="lp-photo" src="assets/one-bangkok.jpg" alt="อาคารโครงการ ONE BANGKOK" fetchpriority="high">
      <div class="lp-vignette" aria-hidden="true"></div>
      <div class="lp-hero-in">
        <div class="lp-copy">
          <span class="pill">${icon('sparkle')} Electrical Commissioning</span>
          <h1 class="lp-title"><span class="ln">ONE</span> <span class="ln grad">BANGKOK</span></h1>
          <p class="lp-lead">จัดเก็บภาพการทดสอบระบบไฟฟ้าแยกตามอาคาร ชั้น และประเภทภาพโดยอัตโนมัติ พร้อมเปิดดูภาพแต่ละชั้นผ่านแบบจำลองอาคาร 3 มิติ</p>
          <div class="lp-cta">
            <a class="btn primary lg glow" href="${signedIn ? '#/app' : '#/signup'}">${signedIn ? 'เข้าสู่แอป' : 'สร้างบัญชีฟรี'} ${icon('chevron')}</a>
            <a class="btn lg glass" href="${signedIn ? '#/app/buildings' : '#/login'}">${icon('building')}${signedIn ? 'สำรวจอาคาร 3 มิติ' : 'เข้าสู่ระบบ'}</a>
          </div>
          <div class="lp-trust"><span>${icon('check')} ใช้ได้ทั้งเว็บและ LINE</span><span>${icon('check')} ตั้งรหัสผ่านเองได้</span><span>${icon('check')} ข้อมูลตาม PDPA</span></div>
        </div>
        <aside class="lp-hud glass-card" aria-label="ตัวอย่างการคัดแยก">
          <div class="hud-h"><span class="live"><i></i> กำลังคัดแยก</span><span class="mono muted" data-clock></span></div>
          <ul class="hud-feed" data-feed></ul>
          <div class="hud-k">
            <div><b data-count="701">0</b><span>รูปทดสอบ</span></div>
            <div><b data-count="98.6" data-dec="1">0</b><span>% แยกถูก</span></div>
            <div><b data-count="3">0</b><span>ประเภทภาพ</span></div>
          </div>
        </aside>
      </div>
      <div class="lp-credit">ภาพ <a href="https://commons.wikimedia.org/wiki/File:One_Bangkok_Buildings_1.jpg" target="_blank" rel="noopener">OraMAAG</a> · <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">CC BY-SA 4.0</a></div>
      <a class="lp-scroll" href="#lp-how" aria-label="เลื่อนลงดูต่อ"><span></span></a>
    </section>

    <section class="lp-strip" aria-label="ตัวเลขสำคัญ">
      <div class="wrap strip-in">
        <div data-reveal><b data-count="701">0</b><span>รูปจากงานจริงที่ใช้ทดสอบ AI</span></div>
        <div data-reveal><b><span data-count="98.6" data-dec="1">0</span>%</b><span>แยกประเภทถูกโดยไม่ต้องแก้</span></div>
        <div data-reveal><b>&lt;1<small>วิ</small></b><span>ต่อรูปบนเครื่องคุณ</span></div>
        <div data-reveal><b data-count="20">0</b><span>วินาทีที่ประหยัดได้ต่อรูป</span></div>
      </div>
    </section>

    <section class="wrap lp-sec" id="lp-how">
      <div class="sec-h" data-reveal><span class="kicker">วิธีทำงาน</span><h2>จากหน้างาน ถึงโฟลเดอร์ส่งงาน ใน 3 จังหวะ</h2><p>ไม่ต้องเปลี่ยนวิธีทำงานของทีม ถ่ายรูปเหมือนเดิม ส่งเหมือนเดิม ระบบทำส่วนที่น่าเบื่อให้</p></div>
      <ol class="how">
        <li data-reveal><div class="how-vis"><div class="code-chip mono">CUP-002-0007-EE-CENL-CONUNT-002 <b>Relay D14</b></div><div class="photos-mini"><i></i><i></i><i></i><i></i></div></div><span class="num">01</span><h3>พิมพ์อินเด็กโค้ด แล้วส่งรูป</h3><p>ผ่านเว็บหรือแชต LINE ส่งหลายรูปพร้อมกันได้ ถ้าไม่ได้พิมพ์โค้ด ระบบใช้โค้ดล่าสุดของคุณให้</p></li>
        <li data-reveal><div class="how-vis scan"><div class="scan-box"><span class="tag i">IVIVA</span><span class="tag g">Graphic</span><span class="tag o">Onsite</span><i class="beam"></i></div></div><span class="num">02</span><h3>AI ดูภาพ แยกประเภท</h3><p>แยกภาพแคปหน้าจอ IVIVA ภาพจอแผนผัง Graphic และรูปหน้างาน รูปที่ไม่มั่นใจจะถูกไฮไลต์ให้ตรวจ</p></li>
        <li data-reveal><div class="how-vis tree mono"><b>ABB CUB/</b><br>└ CUP-002-…-002 Relay D14/<br><b>O02/</b><br>├ <span class="t-g">Graphic/</span><br>├ <span class="t-i">IVIVA/Floor 26/CR33/</span><br>└ <span class="t-o">Work site/</span></div><span class="num">03</span><h3>เข้าโฟลเดอร์ ดาวน์โหลดเป็น ZIP</h3><p>ตั้งชื่อไฟล์ตามมาตรฐานทีม โครงสร้างเดียวกับที่ใช้ส่งงานจริง กดดาวน์โหลดได้ทั้งตึกหรือทีละชั้น</p></li>
      </ol>
    </section>

    <section class="wrap lp-sec">
      <div class="sec-h" data-reveal><span class="kicker">3 ประเภทภาพ</span><h2>รู้ว่ารูปไหนเป็นอะไร ตั้งแต่วินาทีแรก</h2></div>
      <div class="cats">
        <article class="cat-card i" data-reveal><div class="mock mock-iviva" aria-hidden="true"><div class="bar"></div>${'<div class="row"><i></i><i></i><i></i></div>'.repeat(6)}</div><h3>IVIVA</h3><p>ภาพแคปหน้าจอระบบ IVIVA (Subsystem Points) เก็บแยกตามชั้นและโซน <span class="mono">IVIVA/Floor 26/CR33</span></p></article>
        <article class="cat-card g" data-reveal><div class="mock mock-graphic" aria-hidden="true"><svg viewBox="0 0 200 120"><rect x="10" y="10" width="180" height="100" rx="4"/><path d="M10 50h80v60M90 10v40M140 10v100M90 80h50"/><circle cx="50" cy="30" r="5"/><circle cx="115" cy="30" r="5"/><circle cx="165" cy="60" r="5"/><circle cx="50" cy="80" r="5"/><circle cx="115" cy="95" r="5"/></svg></div><h3>Graphic</h3><p>ภาพถ่ายจอแผนผังควบคุมแสงสว่าง (Lighting Control) รวมไว้ในโฟลเดอร์ Graphic ของแต่ละตึก</p></article>
        <article class="cat-card o" data-reveal><div class="mock mock-onsite" aria-hidden="true"><i class="l1"></i><i class="l2"></i><i class="l3"></i><i class="l4"></i></div><h3>Onsite</h3><p>ภาพหน้างานจริง ฝ้า โคมไฟ ตู้ควบคุม เก็บใน Work site พร้อมตั้งชื่อไฟล์ตามอินเด็กโค้ด</p></article>
      </div>
    </section>

    <section class="wrap lp-sec">
      <div class="sec-h" data-reveal><span class="kicker">รองรับทุกอาคาร</span><h2>ตึกใหม่ไม่ต้องตั้งค่า ระบบเรียนรู้จากอินเด็กโค้ด</h2></div>
      <div class="bldgs">
        <article class="bldg glass-card" data-reveal><div class="bl-ic">${icon('building')}</div><h3>O02 Tower</h3><p>แยกตามประเภทภาพ: Graphic / IVIVA (ตามชั้นและโซน) / Work site</p><span class="mono muted">O02-026-0033-…</span></article>
        <article class="bldg glass-card" data-reveal><div class="bl-ic">${icon('building')}</div><h3>ABB CUB</h3><p>แยกตามพอยต์: ทุกรูปของ Relay เดียวกันอยู่โฟลเดอร์เดียว รับทั้งรหัส CUP และ CUB</p><span class="mono muted">CUP-001-0009-…-001 Relay 3</span></article>
        <article class="bldg glass-card" data-reveal><div class="bl-ic">${icon('building')}</div><h3>CI · Jet fan</h3><p>อินเด็กโค้ดเจ็ทแฟนไปตึก CI เสมอ ไม่ว่าจะขึ้นต้นด้วยอะไร</p><span class="mono muted">…-JETFAN-003</span></article>
        <article class="bldg glass-card dashed" data-reveal><div class="bl-ic">+</div><h3>ตึกอื่นๆ</h3><p>อ่านรหัสตึกจากตัวหน้าของอินเด็กโค้ดอัตโนมัติ แอดมินเพิ่มกฎเองได้ในหลังบ้าน</p><span class="mono muted">XXX-0B3-…</span></article>
      </div>
    </section>

    <section class="wrap lp-sec">
      <div class="sec-h" data-reveal><span class="kicker">ทุกอย่างในที่เดียว</span><h2>ครบวงจร แต่ใช้ง่าย</h2></div>
      <div class="bento">
        <article class="b-card big" data-reveal><div class="b-ic">${icon('building')}</div><h3>สำรวจอาคารเป็น 3 มิติ</h3><p>หมุน ซูม แยกชั้นอาคาร ชั้นที่มีรูปเยอะจะสว่างกว่า คลิกชั้นไหนก็เปิดรูปของชั้นนั้นทันที</p><div class="mini-tower" aria-hidden="true">${Array.from({ length: 12 }, (_, i) => `<i style="--i:${i}"></i>`).join('')}</div></article>
        <article class="b-card" data-reveal><div class="b-ic line">${icon('line')}</div><h3>LINE bot</h3><p>ส่งรูปในแชต ระบบแยกเข้าคลังเดียวกับเว็บ</p></article>
        <article class="b-card" data-reveal><div class="b-ic">${icon('shield')}</div><h3>ปลอดภัย</h3><p>รหัสผ่านแฮช, Passkey, จำกัดการลองผิด, สิทธิ์ตามบทบาท</p></article>
        <article class="b-card" data-reveal><div class="b-ic">${icon('user')}</div><h3>บันทึกการใช้งานละเอียด</h3><p>ชื่อ นามสกุล หน่วยงาน ประวัติเข้าสู่ระบบ อุปกรณ์ และทุกกิจกรรม ดูได้ในโปรไฟล์และหลังบ้าน</p></article>
        <article class="b-card" data-reveal><div class="b-ic">${icon('download')}</div><h3>ZIP พร้อมส่ง</h3><p>โครงสร้างโฟลเดอร์ตรงตามที่ทีมใช้ ใช้ได้ทั้งคอมและมือถือ โหมดมืด/สว่าง</p></article>
      </div>
    </section>

    <section class="wrap lp-sec" aria-labelledby="lp-line-title">
      <div class="lp-line-panel" data-reveal>
        <div class="lp-line-copy">
          <span class="kicker">ใช้งานบนมือถือ</span>
          <h2 id="lp-line-title">ส่งรูปผ่านแชต LINE ได้เลย</h2>
          <p>สแกน QR Code ด้วยโทรศัพท์เพื่อเปิดแชตกับ LINE bot แล้วส่งรูปหน้างานได้ทันที ไม่ต้องเปิดเว็บไซต์บนมือถือ</p>
        </div>
        <figure class="lp-line-qr">
          <img src="assets/line-qr.png" alt="QR Code สำหรับเปิดแชต LINE bot" width="485" height="478" loading="lazy" decoding="async">
          <figcaption>สแกนเพื่อเริ่มแชตกับ LINE bot</figcaption>
        </figure>
      </div>
    </section>

    <section class="wrap lp-sec">
      <div class="sec-h" data-reveal><span class="kicker">แผนผังเว็บไซต์</span><h2>ทุกหน้าที่เว็บแอปที่ดีควรมี</h2><p>ออกแบบตามแนวทางเว็บแอปสมัยใหม่: หน้าสาธารณะ บัญชีผู้ใช้ ส่วนทำงาน ส่วนผู้ดูแล และหน้าระบบสำหรับทุกสถานการณ์</p></div>
      <div class="sitemap" data-reveal>
        ${[
          ['สาธารณะ', [['หน้าแรก', '#/'], ['ช่วยเหลือ / FAQ', '#/help'], ['นโยบายความเป็นส่วนตัว', '#/privacy'], ['ข้อกำหนดการใช้งาน', '#/terms']]],
          ['บัญชี', [['เข้าสู่ระบบ', '#/login'], ['สมัครสมาชิก', '#/signup'], ['จัดการบัญชี (เปลี่ยนรหัส/ลบ)', '#/account'], ['ลืมรหัสผ่าน', '#/forgot']]],
          ['ทำงาน', [['ภาพรวม', '#/app'], ['อาคาร 3 มิติ', '#/app/buildings'], ['อัปโหลดรูป', '#/app/upload'], ['โฟลเดอร์รูป', '#/app/browse']]],
          ['ส่วนตัว', [['โปรไฟล์และประวัติ', '#/app/profile'], ['ตั้งค่า', '#/app/settings'], ['เริ่มต้นใช้งาน', '#/app/welcome']]],
          ['ผู้ดูแล', [['ผู้ใช้และสิทธิ์', '#/app/admin'], ['ประวัติเข้าสู่ระบบ', '#/app/admin?tab=logins'], ['กิจกรรม/การเข้าชม', '#/app/admin?tab=activity'], ['กฎแยกตึก / สำรองข้อมูล', '#/app/admin?tab=rules']]],
          ['หน้าระบบ', [['404 ไม่พบหน้า', '#/ไม่มีหน้านี้'], ['ออฟไลน์', ''], ['ปิดปรับปรุง', ''], ['แจ้งข้อผิดพลาด 500', '']]],
        ].map(([h, items]) => `<div class="sm-col"><h4>${h}</h4><ul>${items.map(([l, href]) => `<li>${href ? `<a href="${href}">${l}</a>` : `<span>${l}</span>`}</li>`).join('')}</ul></div>`).join('')}
      </div>
    </section>

    <section class="wrap lp-sec narrow">
      <div class="sec-h" data-reveal><span class="kicker">คำถามที่พบบ่อย</span><h2>สงสัยอะไร ถามได้</h2></div>
      <div class="faq" data-reveal>
        <details><summary>ข้อมูลและรูปเก็บไว้ที่ไหน?</summary><p>โหมดเดโมเก็บในเบราว์เซอร์ของเครื่องนี้ (IndexedDB และ localStorage) ใช้งานจริงเก็บบน Firebase: บัญชีใน Firebase Authentication ข้อมูลใน Cloud Firestore และไฟล์รูปใน Cloud Storage ที่ศูนย์ข้อมูลสิงคโปร์</p></details>
        <details><summary>ตั้งรหัสผ่านอะไรก็ได้จริงไหม?</summary><p>ได้ ขอแค่ยาว 6 ตัวอักษรขึ้นไป ระบบจะแนะนำถ้ารหัสเดาง่าย แต่ไม่บังคับ เปลี่ยนรหัสได้ทุกเมื่อจากหน้า "จัดการบัญชี" หรือหน้าตั้งค่า</p></details>
        <details><summary>ลบบัญชีได้ไหม แล้วข้อมูลหายหมดหรือเปล่า?</summary><p>ลบได้ทันทีจากหน้าจัดการบัญชีหรือหน้าตั้งค่า ระบบลบบัญชี รูปที่คุณอัปโหลด ประวัติเข้าสู่ระบบ และกิจกรรมของคุณ เหลือเพียงบันทึกว่ามีการลบบัญชีเพื่อการตรวจสอบ</p></details>
        <details><summary>ถ้า AI แยกผิดทำอย่างไร?</summary><p>รูปที่ระบบไม่มั่นใจจะมีป้าย "ควรตรวจ" กดที่รูปแล้วเลือกประเภทหรือแก้อินเด็กโค้ดได้ในคลิกเดียว ไฟล์จะย้ายโฟลเดอร์ให้อัตโนมัติ</p></details>
        <details><summary>ต้องติดตั้งโปรแกรมอะไรไหม?</summary><p>ไม่ต้อง เปิดผ่านเบราว์เซอร์ได้เลย ทั้งคอมพิวเตอร์และมือถือ ส่วนการส่งรูปผ่าน LINE ใช้แอป LINE ที่มีอยู่แล้ว</p></details>
      </div>
    </section>

    <section class="wrap lp-final" data-reveal>
      <div class="final-in">
        <h2>พร้อมให้รูปเข้าที่เองแล้วหรือยัง?</h2>
        <p>สมัครใช้เวลาไม่ถึงนาที ใส่ชื่อ อีเมล และตั้งรหัสผ่านที่คุณจำได้</p>
        <div class="lp-cta center"><a class="btn primary lg glow" href="${signedIn ? '#/app' : '#/signup'}">${signedIn ? 'เข้าสู่แอป' : 'เริ่มใช้งานเลย'}</a><a class="btn lg glass" href="#/help">ดูคู่มือ</a></div>
      </div>
    </section>
  </main>${footer()}`;
  after?.(root);
  const photo = $('.lp-photo', root);
  let disposePhoto;
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    Promise.all([import('./photo3d.js'), photo.decode()]).then(([mod]) => {
      if (photo.isConnected) disposePhoto = mod.mountPhoto(photo);
    }).catch(() => {}); // Keep the original photo if WebGL is unavailable.
  }

  // ---------- ฟีดคัดแยก ----------
  const feed = $('[data-feed]', root); let fi = 0;
  const push = () => {
    const [code, dest, cat] = FEED[fi++ % FEED.length];
    const li = document.createElement('li'); li.className = 'in';
    li.innerHTML = `<span class="dot ${cat[0].toLowerCase()}"></span><div><div class="mono c">${esc(code)}</div><div class="d">→ ${esc(dest)} / <b>${cat === 'Onsite' ? 'Work site' : cat}</b></div></div>`;
    feed.prepend(li); while (feed.children.length > 4) feed.lastChild.remove();
  };
  for (let i = 0; i < 3; i++) push();
  const iv = setInterval(push, 2200);
  const clock = $('[data-clock]', root); const tick = () => clock && (clock.textContent = new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
  tick(); const iv2 = setInterval(tick, 1000);

  // ---------- เลื่อนแล้วค่อยๆ ปรากฏ + ตัวเลขวิ่ง ----------
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
  $$('[data-reveal]', root).forEach((el, i) => { el.style.setProperty('--d', (i % 4) * 70 + 'ms'); io.observe(el); });
  const cio = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; cio.unobserve(e.target); countUp(e.target); }), { threshold: 0.5 });
  $$('[data-count]', root).forEach(el => cio.observe(el));

  // หัวเว็บโปร่งใส -> กระจกเมื่อเลื่อน
  const hdr = $('.pub-top', root);
  const onScroll = () => hdr?.classList.toggle('solid', scrollY > 40);
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  return () => { disposePhoto?.(); clearInterval(iv); clearInterval(iv2); io.disconnect(); cio.disconnect(); removeEventListener('scroll', onScroll); };
}

function countUp(el) {
  const to = parseFloat(el.dataset.count), dec = +el.dataset.dec || 0;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = to.toFixed(dec); return; }
  const t0 = performance.now(), dur = 1400;
  const step = now => { const k = Math.min(1, (now - t0) / dur); const e = 1 - Math.pow(1 - k, 3); el.textContent = (to * e).toFixed(dec); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}

export function fallbackSvg() {
  // ภาพนิ่งสำรอง เมื่อเครื่องไม่รองรับ WebGL
  const floors = Array.from({ length: 22 }, (_, i) => `<rect x="150" y="${330 - i * 13}" width="100" height="10" rx="1" fill="url(#gw)" opacity="${0.55 + (i % 5) * 0.09}"/>`).join('');
  return `<svg class="b3d-svg" viewBox="0 0 400 360" role="img" aria-label="ภาพอาคาร"><defs><linearGradient id="gw" x1="0" x2="1"><stop offset="0" stop-color="#5b7cff"/><stop offset="1" stop-color="#8b5cf6"/></linearGradient></defs>
  <rect x="40" y="290" width="90" height="50" fill="#1b2340"/><rect x="270" y="300" width="80" height="40" fill="#1b2340"/>${floors}<line x1="0" y1="340" x2="400" y2="340" stroke="#2a3a7a"/></svg>`;
}
