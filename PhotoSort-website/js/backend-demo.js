// ===== โหมดเดโม: เก็บทุกอย่างในเบราว์เซอร์ (IndexedDB + localStorage) =====
// ใช้สาธิตได้ทันทีโดยไม่ต้องมี Firebase โครงสร้างข้อมูลเหมือนของจริงทุกฟิลด์
// รหัสผ่านถูกแฮชด้วย PBKDF2-SHA256 210,000 รอบ + salt (ไม่เก็บรหัสจริง)

import { deviceInfo } from './device.js';

const DB_NAME = 'photosort-demo';
let dbp;
function idb() {
  if (dbp) return dbp;
  dbp = new Promise((res, rej) => {
    const r = indexedDB.open(DB_NAME, 1);
    r.onupgradeneeded = () => {
      const db = r.result;
      db.createObjectStore('photos', { keyPath: 'id' });
      db.createObjectStore('blobs');
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  return dbp;
}
async function tx(store, mode, fn) {
  const db = await idb();
  return new Promise((res, rej) => {
    const t = db.transaction(store, mode);
    const s = t.objectStore(store);
    const out = fn(s);
    t.oncomplete = () => res(out?.result ?? out);
    t.onerror = () => rej(t.error);
  });
}

const LS = {
  get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set: (k, v) => localStorage.setItem(k, JSON.stringify(v)),
};
const uid = () => crypto.randomUUID();
const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

async function hashPw(pw, saltB64) {
  const salt = saltB64 ? unb64(saltB64) : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 210000 }, key, 256);
  return { hash: b64(bits), salt: b64(salt) };
}

// ข้อความผิดพลาดกลางๆ ไม่บอกว่ามีบัญชีหรือไม่
const GENERIC = 'อีเมลหรือรหัสผ่านไม่ถูกต้อง';

export function createDemoBackend() {
  let listeners = [];
  let current = null;
  const sessionId = sessionStorage.getItem('ps.sid') || (() => { const s = uid(); sessionStorage.setItem('ps.sid', s); return s; })();

  const users = () => LS.get('ps.users', []);
  const saveUsers = u => LS.set('ps.users', u);
  const publicUser = u => u && ({ uid: u.uid, email: u.email, displayName: u.displayName, firstName: u.firstName || '', lastName: u.lastName || '', org: u.org || '', position: u.position || '', phone: u.phone || '', lastLoginAt: u.lastLoginAt || 0, loginCount: u.loginCount || 0, signupDevice: u.signupDevice || null, hasPassword: !!u.hash, role: u.role, createdAt: u.createdAt, prefs: u.prefs || {}, onboarded: !!u.onboarded, hasPasskey: !!(u.passkeys || []).length, mfa: !!u.mfa, emailVerified: !!u.emailVerified, provider: u.provider });

  function emit() { listeners.forEach(f => f(current)); }
  function setCurrent(u) {
    current = publicUser(u);
    if (u) {
      LS.set('ps.session', { uid: u.uid, sid: sessionId, at: Date.now() });
      const s = LS.get('ps.sessions', []).filter(x => x.sid !== sessionId);
      s.push({ sid: sessionId, uid: u.uid, ua: navigator.userAgent, at: Date.now() });
      LS.set('ps.sessions', s);
    } else localStorage.removeItem('ps.session');
    emit();
  }
  function restore() {
    const s = LS.get('ps.session', null);
    const u = s && users().find(x => x.uid === s.uid);
    const rev = u?.revokedBefore || 0;
    current = u && s.at > rev ? publicUser(u) : null;
  }
  restore();

  // จำกัดการลองผิด: 5 ครั้ง -> ล็อก 5 นาที (ต่ออีเมล)
  function checkLock(email) {
    const l = LS.get('ps.lock', {})[email];
    if (l && l.until > Date.now()) throw new Error(`ลองผิดหลายครั้งเกินไป กรุณารอ ${Math.ceil((l.until - Date.now()) / 60000)} นาที`);
  }
  function fail(email) {
    const all = LS.get('ps.lock', {}); const l = all[email] || { n: 0, until: 0 };
    l.n++; if (l.n >= 5) { l.until = Date.now() + 5 * 60000; l.n = 0; }
    all[email] = l; LS.set('ps.lock', all);
  }
  function clearFail(email) { const all = LS.get('ps.lock', {}); delete all[email]; LS.set('ps.lock', all); }

  function newUser(email, name, provider, profile = {}) {
    const list = users();
    const full = [profile.firstName, profile.lastName].filter(Boolean).join(' ');
    const u = { uid: uid(), email, displayName: full || name || email.split('@')[0], firstName: profile.firstName || '', lastName: profile.lastName || '', org: profile.org || '', position: profile.position || '', phone: profile.phone || '', role: list.length === 0 ? 'admin' : 'member', createdAt: Date.now(), signupDevice: deviceInfo(), provider, prefs: { lang: 'th', theme: 'dark', notify: true }, passkeys: [], emailVerified: provider !== 'password', loginCount: 0 };
    list.push(u); saveUsers(list);
    audit('สมัครสมาชิก', `${u.displayName} <${email}>`, u);
    track('signup', `สมัครด้วย ${provider}`, u);
    return u;
  }
  // บันทึกประวัติเข้าสู่ระบบ: เวลา วิธี อุปกรณ์ เบราว์เซอร์ ระบบปฏิบัติการ หน้าจอ ภาษา โซนเวลา สำเร็จหรือไม่
  function recordLogin(u, method, ok = true, email) {
    const l = LS.get('ps.logins', []);
    l.unshift({ id: uid(), uid: u?.uid || null, email: u?.email || email || '', name: u?.displayName || '', at: Date.now(), method, ok, sid: sessionId, ...deviceInfo() });
    LS.set('ps.logins', l.slice(0, 2000));
    if (u && ok) { const list = users(); const x = list.find(y => y.uid === u.uid); if (x) { x.lastLoginAt = Date.now(); x.loginCount = (x.loginCount || 0) + 1; saveUsers(list); } }
  }
  // บันทึกกิจกรรม: เปิดหน้า อัปโหลด ดูรูป แก้ไข ลบ
  function track(type, detail = '', who = current, extra = {}) {
    const a = LS.get('ps.activity', []);
    let vid = localStorage.getItem('ps.vid'); if (!vid) { vid = uid(); localStorage.setItem('ps.vid', vid); }
    a.unshift({ id: uid(), at: Date.now(), type, detail, uid: who?.uid || null, email: who?.email || '', name: who?.displayName || 'ผู้เยี่ยมชม', visitor: vid, sid: sessionId, ...extra });
    LS.set('ps.activity', a.slice(0, 5000));
  }
  function login(u, method) { recordLogin(u, method, true); setCurrent(users().find(x => x.uid === u.uid) || u); audit('เข้าสู่ระบบ', method, u); track('login', method, u); }

  function audit(action, detail, who = current) {
    const a = LS.get('ps.audit', []);
    a.unshift({ id: uid(), at: Date.now(), action, detail, by: who?.email || 'system' });
    LS.set('ps.audit', a.slice(0, 500));
  }

  const auth = {
    mode: 'demo',
    current: () => current,
    onChange(cb) { listeners.push(cb); cb(current); return () => (listeners = listeners.filter(f => f !== cb)); },
    async signUpPassword(email, pw, profile = {}) {
      email = email.trim().toLowerCase();
      if (typeof profile === 'string') profile = { firstName: profile };
      if (users().some(u => u.email === email)) throw new Error('อีเมลนี้มีบัญชีอยู่แล้ว ลองเข้าสู่ระบบ หรือกด "ลืมรหัสผ่าน" เพื่อตั้งรหัสใหม่');
      const u = newUser(email, '', 'password', profile);
      Object.assign(u, await hashPw(pw));
      saveUsers(users().map(x => x.uid === u.uid ? u : x));
      login(u, 'สมัครสมาชิก + รหัสผ่าน');
      return { needVerify: false };
    },
    // เปลี่ยนรหัสผ่าน: ต้องรู้รหัสเดิม (ใช้ได้ทั้งจากหน้าเข้าสู่ระบบและหน้าตั้งค่า)
    async changePassword(email, oldPw, newPw) {
      email = (email || current?.email || '').trim().toLowerCase();
      checkLock(email);
      const list = users(); const u = list.find(x => x.email === email);
      if (!u) { await hashPw(oldPw || 'x'); fail(email); throw new Error(GENERIC); }
      if (u.hash) { const h = await hashPw(oldPw || '', u.salt); if (h.hash !== u.hash) { fail(email); recordLogin(u, 'เปลี่ยนรหัสผ่าน', false); throw new Error(GENERIC); } }
      else if (!current || current.uid !== u.uid) { throw new Error('บัญชีนี้ยังไม่เคยตั้งรหัสผ่าน ให้เข้าสู่ระบบด้วยรหัสทางอีเมล แล้วตั้งรหัสในหน้าตั้งค่า'); }
      clearFail(email);
      Object.assign(u, await hashPw(newPw)); u.passwordChangedAt = Date.now(); saveUsers(list);
      audit('เปลี่ยนรหัสผ่าน', email, u); track('password', 'เปลี่ยนรหัสผ่าน', u);
      return true;
    },
    // ลืมรหัส: ยืนยันด้วยรหัส 6 หลักทางอีเมล แล้วตั้งรหัสใหม่
    async resetPasswordWithCode(email, code, newPw) {
      email = email.trim().toLowerCase(); checkLock(email);
      const o = JSON.parse(sessionStorage.getItem('ps.otp') || 'null');
      if (!o || o.email !== email || o.code !== String(code).trim() || o.exp < Date.now()) { fail(email); throw new Error('รหัสไม่ถูกต้องหรือหมดอายุ'); }
      const list = users(); const u = list.find(x => x.email === email);
      sessionStorage.removeItem('ps.otp'); clearFail(email);
      if (!u) throw new Error('รหัสไม่ถูกต้องหรือหมดอายุ');
      Object.assign(u, await hashPw(newPw)); u.passwordChangedAt = Date.now(); u.emailVerified = true; saveUsers(list);
      audit('ตั้งรหัสผ่านใหม่', email, u); track('password', 'ตั้งรหัสใหม่ผ่านอีเมล', u);
      return true;
    },
    // ลบบัญชีจากหน้าเข้าสู่ระบบ: ยืนยันด้วยอีเมล + รหัสผ่าน
    async deleteAccountWithPassword(email, pw) {
      email = email.trim().toLowerCase(); checkLock(email);
      const u = users().find(x => x.email === email);
      if (!u || !u.hash) { await hashPw(pw); fail(email); throw new Error(GENERIC); }
      const h = await hashPw(pw, u.salt); if (h.hash !== u.hash) { fail(email); throw new Error(GENERIC); }
      clearFail(email);
      await removeUser(publicUser(u));
      return true;
    },
    async signInPassword(email, pw) {
      email = email.trim().toLowerCase();
      checkLock(email);
      const u = users().find(x => x.email === email);
      if (!u || !u.hash) { await hashPw(pw); fail(email); recordLogin(u, 'รหัสผ่าน', false, email); throw new Error(GENERIC); }
      const h = await hashPw(pw, u.salt);
      if (h.hash !== u.hash) { fail(email); recordLogin(u, 'รหัสผ่าน', false, email); throw new Error(GENERIC); }
      clearFail(email);
      if (u.mfa) return { mfaRequired: true, uid: u.uid };
      login(u, 'รหัสผ่าน');
      return {};
    },
    async verifyMfa(uidv, code) {
      const u = users().find(x => x.uid === uidv);
      if (!u || code !== demoTotp(u)) throw new Error('รหัสยืนยันไม่ถูกต้อง');
      login(u, 'รหัสผ่าน + MFA');
    },
    async signInGoogle() {
      // เดโม: จำลองบัญชี Google (ของจริงเปิดหน้าต่าง Google ผ่าน Firebase Auth)
      const email = prompt('โหมดเดโม: ใส่อีเมล Google ที่จะจำลอง', 'demo.user@gmail.com');
      if (!email) throw new Error('ยกเลิก');
      let u = users().find(x => x.email === email.toLowerCase()) || newUser(email.toLowerCase(), '', 'google');
      login(u, 'Google');
    },
    async sendEmailCode(email) {
      email = email.trim().toLowerCase();
      checkLock(email);
      const code = String(Math.floor(100000 + crypto.getRandomValues(new Uint32Array(1))[0] % 900000));
      sessionStorage.setItem('ps.otp', JSON.stringify({ email, code, exp: Date.now() + 10 * 60000 }));
      return { demoCode: code };
    },
    async verifyEmailCode(email, code) {
      email = email.trim().toLowerCase();
      checkLock(email);
      const o = JSON.parse(sessionStorage.getItem('ps.otp') || 'null');
      if (!o || o.email !== email || o.code !== code.trim() || o.exp < Date.now()) { fail(email); recordLogin(null, 'รหัสทางอีเมล', false, email); throw new Error('รหัสไม่ถูกต้องหรือหมดอายุ'); }
      sessionStorage.removeItem('ps.otp'); clearFail(email);
      let u = users().find(x => x.email === email) || newUser(email, '', 'email-otp');
      u.emailVerified = true; saveUsers(users().map(x => x.uid === u.uid ? u : x));
      login(u, 'รหัสครั้งเดียวทางอีเมล');
    },
    async registerPasskey() {
      if (!current) throw new Error('กรุณาเข้าสู่ระบบก่อน');
      if (!window.PublicKeyCredential) throw new Error('เบราว์เซอร์นี้ไม่รองรับ Passkey');
      const cred = await navigator.credentials.create({ publicKey: {
        challenge: crypto.getRandomValues(new Uint8Array(32)),
        rp: { name: 'PhotoSort' },
        user: { id: new TextEncoder().encode(current.uid), name: current.email, displayName: current.displayName },
        pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
        authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
        timeout: 60000,
      } });
      const list = users(); const u = list.find(x => x.uid === current.uid);
      u.passkeys = [...(u.passkeys || []), { id: b64(cred.rawId), at: Date.now() }];
      saveUsers(list); setCurrent(u); audit('เพิ่ม Passkey', navigator.platform);
    },
    async signInPasskey() {
      if (!window.PublicKeyCredential) throw new Error('เบราว์เซอร์นี้ไม่รองรับ Passkey');
      const a = await navigator.credentials.get({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), userVerification: 'required', timeout: 60000 } });
      const id = b64(a.rawId);
      const u = users().find(x => (x.passkeys || []).some(p => p.id === id));
      // หมายเหตุ: ของจริงต้องตรวจลายเซ็นที่เซิร์ฟเวอร์ (Cloud Function) ดูเอกสาร
      if (!u) throw new Error('ไม่พบ Passkey นี้ในระบบ ลองวิธีอื่นแล้วเพิ่ม Passkey ในหน้าตั้งค่า');
      login(u, 'Passkey');
    },
    async resetPassword(email) { /* เดโม: ทำเหมือนส่งอีเมลเสมอ ไม่บอกว่ามีบัญชีหรือไม่ */ return true; },
    async signOut() { audit('ออกจากระบบ', ''); track('logout', ''); setCurrent(null); },
    async signOutAll() {
      const list = users(); const u = list.find(x => x.uid === current.uid);
      u.revokedBefore = Date.now(); saveUsers(list);
      LS.set('ps.sessions', LS.get('ps.sessions', []).filter(s => s.uid !== u.uid));
      audit('ออกจากระบบทุกอุปกรณ์', ''); setCurrent(null);
    },
    async listSessions() { return LS.get('ps.sessions', []).filter(s => s.uid === current?.uid).map(s => ({ ...s, current: s.sid === sessionId })); },
    async updateProfile(patch) {
      const list = users(); const u = list.find(x => x.uid === current.uid);
      Object.assign(u, patch);
      if ('firstName' in patch || 'lastName' in patch) u.displayName = [u.firstName, u.lastName].filter(Boolean).join(' ') || u.displayName;
      saveUsers(list); setCurrent(u);
      const keys = Object.keys(patch).filter(k => k !== 'prefs');
      if (keys.length) track('profile', 'แก้ไข ' + keys.join(', '));
    },
    async setMfa(on) { await auth.updateProfile({ mfa: on }); audit(on ? 'เปิด MFA' : 'ปิด MFA', ''); },
    demoTotp: () => current && demoTotp(users().find(x => x.uid === current.uid)),
    async deleteAccount() { await removeUser(current); },
  };
  async function removeUser(me) {
    const photos = (await db.listPhotos()).filter(p => p.uploadedBy === me.uid);
    for (const p of photos) await db.deletePhoto(p.id, true);
    saveUsers(users().filter(x => x.uid !== me.uid));
    // ลบประวัติส่วนตัวตาม PDPA (เก็บแค่บันทึกตรวจสอบว่ามีการลบบัญชี)
    LS.set('ps.logins', LS.get('ps.logins', []).filter(x => x.uid !== me.uid));
    LS.set('ps.activity', LS.get('ps.activity', []).filter(x => x.uid !== me.uid));
    LS.set('ps.sessions', LS.get('ps.sessions', []).filter(x => x.uid !== me.uid));
    audit('ลบบัญชี', me.email, me);
    if (current?.uid === me.uid) setCurrent(null);
  }
  function demoTotp(u) { const t = Math.floor(Date.now() / 30000); let h = 0; for (const c of u.uid + t) h = (h * 31 + c.charCodeAt(0)) >>> 0; return String(h % 1000000).padStart(6, '0'); }

  const urlCache = new Map();
  const db = {
    async listPhotos() { return (await tx('photos', 'readonly', s => s.getAll())) || []; },
    async addPhoto(rec, blob, thumb) {
      const id = uid();
      const r = { ...rec, id, uploadedBy: current.uid, uploaderName: current.displayName, uploadedAt: Date.now(), source: rec.source || 'web', storagePath: `sorted/${rec.folderPath}/${rec.fileName}` };
      await tx('blobs', 'readwrite', s => { s.put(blob, id); s.put(thumb, id + ':t'); });
      await tx('photos', 'readwrite', s => s.put(r));
      track('upload', `${r.folderPath}/${r.fileName}`, current, { photoId: id, category: r.category });
      return r;
    },
    async updatePhoto(id, patch) {
      const all = await db.listPhotos(); const r = all.find(x => x.id === id);
      const n = { ...r, ...patch, updatedAt: Date.now(), storagePath: `sorted/${patch.folderPath || r.folderPath}/${patch.fileName || r.fileName}` };
      await tx('photos', 'readwrite', s => s.put(n));
      audit('แก้ไขรูป', `${r.fileName} → ${n.folderPath}`); track('edit', `${r.fileName} → ${n.folderPath}`, current, { photoId: id });
      return n;
    },
    async deletePhoto(id, silent) {
      await tx('photos', 'readwrite', s => s.delete(id));
      await tx('blobs', 'readwrite', s => { s.delete(id); s.delete(id + ':t'); });
      if (!silent) { audit('ลบรูป', id); track('delete', id, current, { photoId: id }); }
    },
    async blob(id, thumb) { return tx('blobs', 'readonly', s => s.get(thumb ? id + ':t' : id)); },
    async url(id, thumb) {
      const k = id + (thumb ? ':t' : '');
      if (urlCache.has(k)) return urlCache.get(k);
      const b = await db.blob(id, thumb); if (!b) return '';
      const u = URL.createObjectURL(b); urlCache.set(k, u); return u;
    },
    async listUsers() { return users().map(publicUser); },
    async setRole(u, role) { const l = users(); l.find(x => x.uid === u).role = role; saveUsers(l); audit('เปลี่ยนสิทธิ์', `${u} → ${role}`); },
    async listAudit() { return LS.get('ps.audit', []); },
    log: (a, d) => audit(a, d),
    track: (type, detail, extra) => track(type, detail, current, extra),
    async listLogins(u) { const l = LS.get('ps.logins', []); return u ? l.filter(x => x.uid === u) : l; },
    async listActivity(u) { const l = LS.get('ps.activity', []); return u ? l.filter(x => x.uid === u) : l; },
    async getUser(u) { return publicUser(users().find(x => x.uid === u)); },
    async adminDeleteUser(u) { const x = users().find(y => y.uid === u); if (x) await removeUser(publicUser(x)); },
  };
  return { auth, db };
}
