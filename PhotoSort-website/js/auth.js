// ===== หน้าบัญชี: เข้าสู่ระบบ / สมัครสมาชิก / จัดการบัญชี (เปลี่ยนรหัส, ลบบัญชี) / ลืมรหัสผ่าน =====
import { CONFIG } from './config.js';
import { S } from './state.js';
import { esc, $, $$, icon, toast } from './ui.js';
import { checkLocal, isBreached, PW_MIN } from './password.js';
import { fallbackSvg } from './landing.js';

const POSITIONS = ['วิศวกร Commissioning', 'วิศวกรไฟฟ้า', 'ช่างเทคนิค', 'ผู้ควบคุมงาน', 'ผู้จัดการโครงการ', 'นักศึกษาฝึกงาน', 'อาจารย์ / ผู้ตรวจ'];
const go = p => (location.hash = '#' + p);

let sideScene = null;
function shell(root, inner) {
  sideScene?.destroy(); sideScene = null;
  root.innerHTML = `<div class="auth2" data-theme="dark">
    <aside class="a2-side" aria-hidden="true">
      <div class="a2-canvas" data-a3d></div>
      <div class="a2-over">
        <a class="logo" href="#/" tabindex="-1">${icon('logo')}<span>${CONFIG.appName}</span></a>
        <div class="a2-quote"><p>“ส่งรูปไปเฉยๆ แล้วมันก็รู้ได้เลย<br>แล้วแยกให้เราเลย”</p><span>ทีม Commissioning ระบบไฟอาคาร</span></div>
      </div>
    </aside>
    <main class="a2-main" id="main"><div class="a2-box glass-card">${inner}</div></main></div>`;
  const host = $('[data-a3d]', root);
  if (innerWidth > 900) import('./building3d.js').then(m => { if (!host.isConnected) return; sideScene = m.createBuildingScene(host, { mode: 'hero' }); if (sideScene.fallback) host.innerHTML = fallbackSvg(); }).catch(() => (host.innerHTML = fallbackSvg()));
  return () => { sideScene?.destroy(); sideScene = null; };
}

const busy = (btn, on) => { if (!btn) return; btn.disabled = on; btn.dataset.label ??= btn.innerHTML; btn.innerHTML = on ? '<span class="spinner"></span> กำลังดำเนินการ…' : btn.dataset.label; };
const msgBox = root => (text, kind = 'err') => { const m = $('[data-msg]', root); m.innerHTML = text ? `<div class="alert ${kind}">${icon(kind === 'ok' ? 'check' : 'info')}<div>${text}</div></div>` : ''; if (text) m.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); };
const pwField = (name, label, ac, extra = '') => `<label class="field">${label}<div class="pw-wrap"><input class="input" type="password" name="${name}" maxlength="128" autocomplete="${ac}" required ${extra}><button type="button" class="btn ghost sm toggle" data-eye aria-label="แสดงรหัสผ่าน">แสดง</button></div></label>`;
function wireEyes(root) {
  $$('[data-eye]', root).forEach(b => b.onclick = () => { const i = b.previousElementSibling; const s = i.type === 'password'; i.type = s ? 'text' : 'password'; b.textContent = s ? 'ซ่อน' : 'แสดง'; b.setAttribute('aria-label', s ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'); });
}
function wireMeter(root, input, emailInput) {
  const meter = $('.meter i', root), hint = $('[data-pwhint]', root);
  const colors = ['var(--err)', 'var(--warn)', '#eab308', 'var(--ok)', 'var(--ok)'];
  input.addEventListener('input', () => {
    const r = checkLocal(input.value, { email: emailInput?.value || '' });
    meter.style.width = (input.value ? (r.score + 1) * 20 : 0) + '%'; meter.style.background = colors[r.score];
    hint.innerHTML = input.value ? `<b style="color:${colors[r.score]}">${r.label}</b>${r.issues.length ? ' · ' + r.issues.join(' · ') : r.tips.length ? ' · คำแนะนำ: ' + r.tips.join(', ') + ' (ไม่บังคับ)' : ''}` : `ตั้งได้ตามใจชอบ อย่างน้อย ${PW_MIN} ตัวอักษร`;
  });
}
const meterHtml = () => `<div class="meter" aria-hidden="true"><i></i></div><span class="hint" data-pwhint aria-live="polite">ตั้งได้ตามใจชอบ อย่างน้อย ${PW_MIN} ตัวอักษร</span>`;
function after() { const a = sessionStorage.getItem('ps.after'); sessionStorage.removeItem('ps.after'); location.hash = S.user && !S.user.onboarded ? '#/app/welcome' : (a || '#/app'); }

export function authPage(root, params, initial = 'login') {
  const tabs = [['login', 'เข้าสู่ระบบ'], ['signup', 'สมัครสมาชิก'], ['account', 'จัดการบัญชี']];
  const cleanup = shell(root, `
    <a href="#/" class="back">${icon('chevron')} กลับหน้าแรก</a>
    <div class="a2-tabs" role="tablist" aria-label="เลือกการทำงาน">${tabs.map(([k, l]) => `<a role="tab" href="#/${k}" aria-selected="${k === initial}">${l}</a>`).join('')}<i class="ink" style="--x:${tabs.findIndex(t => t[0] === initial)}"></i></div>
    <div data-panel></div>
    <div data-msg aria-live="polite"></div>`);
  const P = $('[data-panel]', root); const msg = msgBox(root);

  if (initial === 'login') {
    P.innerHTML = `<h1>ยินดีต้อนรับกลับ</h1><p class="muted">เข้าสู่ระบบเพื่อจัดการรูปงานทดสอบของคุณ</p>
      <form class="stack" data-f novalidate>
        <input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
        <label class="field">อีเมล<input class="input" type="email" name="email" autocomplete="username" required autofocus></label>
        ${pwField('pw', `<span class="spread">รหัสผ่าน <a href="#/forgot" class="small">ลืมรหัสผ่าน?</a></span>`, 'current-password')}
        <button class="btn primary lg block glow" type="submit">เข้าสู่ระบบ</button>
      </form>
      <div class="or">หรือ</div>
      <div class="alt3">
        <button class="btn" data-passkey ${window.PublicKeyCredential ? '' : 'disabled'}>${icon('fingerprint')}Passkey</button>
        <button class="btn" data-google>${icon('google')}Google</button>
        <button class="btn" data-otp>${icon('mail')}รหัสทางอีเมล</button>
      </div>
      <p class="muted small center">ยังไม่มีบัญชี? <a href="#/signup">สมัครสมาชิก</a> · อยากเปลี่ยนรหัสหรือลบบัญชี? <a href="#/account">จัดการบัญชี</a></p>`;
    wireEyes(P);
    $('[data-f]', P).onsubmit = async e => {
      e.preventDefault(); const f = new FormData(e.target); if (f.get('website')) return;
      const email = f.get('email').trim(), pw = f.get('pw');
      if (!/^\S+@\S+\.\S+$/.test(email)) return msg('กรุณากรอกอีเมลให้ถูกต้อง');
      if (!pw) return msg('กรุณากรอกรหัสผ่าน');
      const b = e.submitter; busy(b, true);
      try { const r = await S.backend.auth.signInPassword(email, pw); if (r.mfaRequired) return mfaStep(r.uid); toast('เข้าสู่ระบบแล้ว', 'ok'); after(); }
      catch (err) { msg(esc(err.message)); busy(b, false); }
    };
    function mfaStep(uidv) {
      P.innerHTML = `<h1>ยืนยันสองขั้น</h1><form class="stack" data-mfa><div class="alert info">${icon('shield')}<div>กรอกรหัส 6 หลักจากแอป Authenticator${S.backend.auth.mode === 'demo' ? '<br><small>โหมดเดโม: รหัสแสดงในหน้าตั้งค่าของบัญชี</small>' : ''}</div></div>
        <label class="field">รหัสยืนยัน<input class="input otp" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required autofocus></label><button class="btn primary lg block">ยืนยัน</button></form>`;
      $('[data-mfa]', P).onsubmit = async e => { e.preventDefault(); try { await S.backend.auth.verifyMfa(uidv, new FormData(e.target).get('code').trim()); after(); } catch (err) { msg(esc(err.message)); } };
    }
    $('[data-passkey]', P).onclick = async e => { const b = e.currentTarget; busy(b, true); try { await S.backend.auth.signInPasskey(); after(); } catch (err) { msg(esc(err.name === 'NotAllowedError' ? 'ยกเลิกการใช้ Passkey' : err.message)); busy(b, false); } };
    $('[data-google]', P).onclick = async () => { try { await S.backend.auth.signInGoogle(); after(); } catch (err) { if (err.message !== 'ยกเลิก') msg(esc(err.message)); } };
    $('[data-otp]', P).onclick = () => otpFlow(P, msg);
  }

  if (initial === 'signup') {
    P.innerHTML = `<h1>สร้างบัญชีใหม่</h1><p class="muted">กรอกข้อมูลของคุณ ใช้เวลาไม่ถึงนาที</p>
      <form class="stack" data-f novalidate>
        <input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
        <div class="two"><label class="field">ชื่อ *<input class="input" name="firstName" autocomplete="given-name" required autofocus></label>
        <label class="field">นามสกุล *<input class="input" name="lastName" autocomplete="family-name" required></label></div>
        <label class="field">อีเมล *<input class="input" type="email" name="email" autocomplete="email" required></label>
        <div class="two"><label class="field">หน่วยงาน / บริษัท<input class="input" name="org" autocomplete="organization" placeholder="เช่น ABB, มหาวิทยาลัย…"></label>
        <label class="field">ตำแหน่ง<input class="input" name="position" list="positions" autocomplete="organization-title" placeholder="เลือกหรือพิมพ์เอง"><datalist id="positions">${POSITIONS.map(p => `<option value="${p}">`).join('')}</datalist></label></div>
        <label class="field">เบอร์โทร (ไม่บังคับ)<input class="input" type="tel" name="phone" autocomplete="tel" inputmode="tel"></label>
        <div>${pwField('pw', 'รหัสผ่าน *', 'new-password')}${meterHtml()}</div>
        ${pwField('pw2', 'ยืนยันรหัสผ่าน *', 'new-password')}
        <label class="check"><input type="checkbox" name="consent" required><span>ฉันยอมรับ <a href="#/terms" target="_blank">ข้อกำหนด</a> และ <a href="#/privacy" target="_blank">นโยบายความเป็นส่วนตัว</a> และยินยอมให้บันทึกข้อมูลการใช้งานตามที่ระบุ</span></label>
        <button class="btn primary lg block glow" type="submit">สร้างบัญชี</button>
      </form>
      <p class="muted small center">มีบัญชีแล้ว? <a href="#/login">เข้าสู่ระบบ</a></p>`;
    wireEyes(P); wireMeter(P, $('[name=pw]', P), $('[name=email]', P));
    $('[data-f]', P).onsubmit = async e => {
      e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)); if (f.website) return;
      const email = f.email.trim();
      if (!f.firstName.trim() || !f.lastName.trim()) return msg('กรุณากรอกชื่อและนามสกุล');
      if (!/^\S+@\S+\.\S+$/.test(email)) return msg('กรุณากรอกอีเมลให้ถูกต้อง');
      const r = checkLocal(f.pw, { email }); if (!r.ok) return msg('รหัสผ่าน' + r.issues.join(' · '));
      if (f.pw !== f.pw2) return msg('รหัสผ่านทั้งสองช่องไม่ตรงกัน');
      if (!f.consent) return msg('กรุณายอมรับข้อกำหนดและนโยบายความเป็นส่วนตัว');
      const b = e.submitter; busy(b, true);
      try {
        isBreached(f.pw).then(n => n && toast(`คำแนะนำ: รหัสนี้เคยรั่วในเหตุข้อมูลหลุด ${n.toLocaleString()} ครั้ง ควรเปลี่ยนภายหลัง`, 'err'));
        await S.backend.auth.signUpPassword(email, f.pw, { firstName: f.firstName.trim(), lastName: f.lastName.trim(), org: f.org.trim(), position: f.position.trim(), phone: f.phone.trim() });
        toast('สร้างบัญชีสำเร็จ ยินดีต้อนรับ!', 'ok'); after();
      } catch (err) { msg(esc(err.message)); busy(b, false); }
    };
  }

  if (initial === 'account') {
    const me = S.user;
    P.innerHTML = `<h1>จัดการบัญชี</h1><p class="muted">เปลี่ยนรหัสผ่านเป็นอะไรก็ได้ที่คุณต้องการ หรือลบบัญชีถาวร ยืนยันตัวตนด้วยอีเมลและรหัสผ่านปัจจุบัน</p>
      <div class="seg2" role="radiogroup" aria-label="สิ่งที่ต้องการทำ">
        <label><input type="radio" name="act" value="change" checked><span>${icon('key')}เปลี่ยนรหัสผ่าน</span></label>
        <label class="danger"><input type="radio" name="act" value="delete"><span>${icon('trash')}ลบบัญชี</span></label>
      </div>
      <form class="stack" data-f novalidate>
        <label class="field">อีเมลของบัญชี<input class="input" type="email" name="email" autocomplete="username" value="${esc(me?.email || '')}" required></label>
        ${pwField('old', 'รหัสผ่านปัจจุบัน', 'current-password')}
        <div data-change class="stack"><div>${pwField('pw', 'รหัสผ่านใหม่', 'new-password')}${meterHtml()}</div>${pwField('pw2', 'ยืนยันรหัสผ่านใหม่', 'new-password')}</div>
        <div data-delete class="stack" hidden><div class="alert err">${icon('info')}<div>การลบบัญชีจะลบ <b>ข้อมูลส่วนตัว รูปที่คุณอัปโหลด ประวัติเข้าสู่ระบบ และกิจกรรมทั้งหมด</b> และกู้คืนไม่ได้</div></div>
          <label class="field"><span>พิมพ์คำว่า <b>ลบบัญชี</b> เพื่อยืนยัน</span><input class="input" name="confirm" autocomplete="off"></label></div>
        <button class="btn primary lg block" type="submit" data-go>บันทึกรหัสผ่านใหม่</button>
      </form>
      <p class="muted small center">ลืมรหัสผ่านปัจจุบัน? <a href="#/forgot">ตั้งรหัสใหม่ผ่านอีเมล</a></p>`;
    wireEyes(P); wireMeter(P, $('[name=pw]', P), $('[name=email]', P));
    const sync = () => {
      const del = $('[name=act]:checked', P).value === 'delete';
      $('[data-change]', P).hidden = del; $('[data-delete]', P).hidden = !del;
      $$('[data-change] input', P).forEach(i => (i.required = !del));
      const b = $('[data-go]', P); b.className = `btn lg block ${del ? 'danger solid' : 'primary'}`; b.innerHTML = del ? `${icon('trash')}ลบบัญชีถาวร` : 'บันทึกรหัสผ่านใหม่'; delete b.dataset.label;
      msg('');
    };
    $$('[name=act]', P).forEach(r => (r.onchange = sync));
    $('[data-f]', P).onsubmit = async e => {
      e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)); const del = $('[name=act]:checked', P).value === 'delete';
      const email = f.email.trim();
      if (!/^\S+@\S+\.\S+$/.test(email)) return msg('กรุณากรอกอีเมลให้ถูกต้อง');
      if (!f.old) return msg('กรุณากรอกรหัสผ่านปัจจุบัน');
      const b = e.submitter;
      if (del) {
        if (f.confirm.trim() !== 'ลบบัญชี') return msg('พิมพ์คำว่า "ลบบัญชี" ให้ตรงเพื่อยืนยัน');
        busy(b, true);
        S.suppressRender = true;
        try { await S.backend.auth.deleteAccountWithPassword(email, f.old); S.suppressRender = false; P.innerHTML = `<div class="done-state"><div class="ok-ic">${icon('check')}</div><h1>ลบบัญชีเรียบร้อย</h1><p class="muted">ข้อมูลของ ${esc(email)} ถูกลบออกจากระบบแล้ว ขอบคุณที่ใช้งาน</p><a class="btn primary lg" href="#/">กลับหน้าแรก</a></div>`; msg(''); }
        catch (err) { S.suppressRender = false; msg(esc(err.message)); busy(b, false); }
      } else {
        const r = checkLocal(f.pw, { email }); if (!r.ok) return msg('รหัสผ่านใหม่' + r.issues.join(' · '));
        if (f.pw !== f.pw2) return msg('รหัสผ่านใหม่ทั้งสองช่องไม่ตรงกัน');
        if (f.pw === f.old) return msg('รหัสใหม่ต้องไม่ซ้ำกับรหัสเดิม');
        busy(b, true); S.suppressRender = true;
        try { await S.backend.auth.changePassword(email, f.old, f.pw); S.suppressRender = false; e.target.reset(); $('[name=email]', P).value = email; busy(b, false); msg(`เปลี่ยนรหัสผ่านของ <b>${esc(email)}</b> เรียบร้อย ใช้รหัสใหม่ได้ทันที`, 'ok'); toast('เปลี่ยนรหัสผ่านแล้ว', 'ok'); }
        catch (err) { S.suppressRender = false; msg(esc(err.message)); busy(b, false); }
      }
    };
  }
  if (params.link) S.backend.auth.completeEmailLink?.().then(ok => ok && after()).catch(e => msg(esc(e.message)));
  return cleanup;
}

function otpFlow(P, msg) {
  P.innerHTML = `<h1>เข้าสู่ระบบด้วยรหัสทางอีเมล</h1><p class="muted">ไม่ต้องใช้รหัสผ่าน เราจะส่งรหัสครั้งเดียวไปที่อีเมลของคุณ</p>
    <form class="stack" data-o><label class="field">อีเมล<input class="input" type="email" name="email" autocomplete="email" required autofocus></label>
    <button class="btn primary lg block">${S.backend.auth.mode === 'firebase' ? 'ส่งลิงก์เข้าสู่ระบบ' : 'ส่งรหัส 6 หลัก'}</button></form>
    <p class="center small"><a href="#/login" data-back>← ใช้รหัสผ่านแทน</a></p>`;
  $('[data-back]', P).onclick = e => { e.preventDefault(); dispatchEvent(new HashChangeEvent('hashchange')); };
  $('[data-o]', P).onsubmit = async e => {
    e.preventDefault(); const email = new FormData(e.target).get('email').trim(); if (!/^\S+@\S+\.\S+$/.test(email)) return msg('กรุณากรอกอีเมลให้ถูกต้อง');
    const b = e.submitter; busy(b, true);
    try {
      const r = await S.backend.auth.sendEmailCode(email);
      if (r.link) { busy(b, false); return msg(`ส่งลิงก์ไปที่ <b>${esc(email)}</b> แล้ว เปิดอีเมลบนเครื่องนี้เพื่อเข้าสู่ระบบ`, 'ok'); }
      P.innerHTML = `<h1>กรอกรหัส 6 หลัก</h1><form class="stack" data-v><div class="alert info">${icon('mail')}<div>ส่งรหัสไปที่ <b>${esc(email)}</b> แล้ว (หมดอายุใน 10 นาที)<br><small>โหมดเดโม: รหัสคือ <b class="mono">${r.demoCode}</b></small></div></div>
        <label class="field">รหัส 6 หลัก<input class="input otp" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required autofocus></label><button class="btn primary lg block">ยืนยัน</button></form>`;
      $('[data-v]', P).onsubmit = async ev => { ev.preventDefault(); const bb = ev.submitter; busy(bb, true); try { await S.backend.auth.verifyEmailCode(email, new FormData(ev.target).get('code')); after(); } catch (err) { msg(esc(err.message)); busy(bb, false); } };
    } catch (err) { msg(esc(err.message)); busy(b, false); }
  };
}

export function forgotPage(root) {
  const fb = S.backend.auth.mode === 'firebase';
  const cleanup = shell(root, `<a href="#/login" class="back">${icon('chevron')} กลับไปเข้าสู่ระบบ</a>
    <h1>ลืมรหัสผ่าน</h1><p class="muted">${fb ? 'กรอกอีเมลที่ใช้สมัคร เราจะส่งลิงก์ตั้งรหัสใหม่ให้' : 'ยืนยันอีเมลด้วยรหัส 6 หลัก แล้วตั้งรหัสผ่านใหม่ได้ตามใจชอบ'}</p>
    <div data-panel><form class="stack" data-f><label class="field">อีเมล<input class="input" type="email" name="email" autocomplete="email" required autofocus></label>
    <button class="btn primary lg block">${fb ? 'ส่งลิงก์ตั้งรหัสใหม่' : 'ส่งรหัสยืนยัน'}</button></form></div><div data-msg aria-live="polite"></div>`);
  const P = $('[data-panel]', root); const msg = msgBox(root);
  $('[data-f]', P).onsubmit = async e => {
    e.preventDefault(); const email = new FormData(e.target).get('email').trim(); if (!/^\S+@\S+\.\S+$/.test(email)) return msg('กรุณากรอกอีเมลให้ถูกต้อง');
    if (fb) { await S.backend.auth.resetPassword(email); return msg('ถ้ามีบัญชีที่ใช้อีเมลนี้ คุณจะได้รับลิงก์ภายในไม่กี่นาที', 'ok'); }
    const r = await S.backend.auth.sendEmailCode(email);
    P.innerHTML = `<form class="stack" data-r><div class="alert info">${icon('mail')}<div>ส่งรหัสไปที่ <b>${esc(email)}</b> แล้ว<br><small>โหมดเดโม: รหัสคือ <b class="mono">${r.demoCode}</b></small></div></div>
      <label class="field">รหัส 6 หลัก<input class="input otp" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required></label>
      <div>${pwField('pw', 'รหัสผ่านใหม่', 'new-password')}${meterHtml()}</div>${pwField('pw2', 'ยืนยันรหัสผ่านใหม่', 'new-password')}
      <button class="btn primary lg block">ตั้งรหัสผ่านใหม่</button></form>`;
    wireEyes(P); wireMeter(P, $('[name=pw]', P));
    $('[data-r]', P).onsubmit = async ev => {
      ev.preventDefault(); const f = Object.fromEntries(new FormData(ev.target));
      const c = checkLocal(f.pw); if (!c.ok) return msg('รหัสผ่าน' + c.issues.join(' · ')); if (f.pw !== f.pw2) return msg('รหัสผ่านทั้งสองช่องไม่ตรงกัน');
      const b = ev.submitter; busy(b, true);
      try { await S.backend.auth.resetPasswordWithCode(email, f.code, f.pw); P.innerHTML = `<div class="done-state"><div class="ok-ic">${icon('check')}</div><h2>ตั้งรหัสใหม่แล้ว</h2><p class="muted">เข้าสู่ระบบด้วยรหัสผ่านใหม่ได้เลย</p><a class="btn primary lg" href="#/login">เข้าสู่ระบบ</a></div>`; msg(''); }
      catch (err) { msg(esc(err.message)); busy(b, false); }
    };
  };
  return cleanup;
}
