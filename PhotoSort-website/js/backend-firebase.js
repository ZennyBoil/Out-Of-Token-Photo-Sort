// ===== โหมดใช้งานจริง: Firebase =====
//  Firebase Authentication -> ใครเป็นใคร (อีเมล/รหัสผ่าน, Google, ลิงก์ทางอีเมล, Passkey ผ่าน Cloud Function)
//  Cloud Firestore         -> ข้อมูลรูป (metadata), ผู้ใช้, บันทึกการแก้ไข (audit)
//  Cloud Storage           -> ไฟล์รูปจริง เก็บตามพาทโฟลเดอร์ที่แยกแล้ว sorted/{ตึก}/{...}/{ชื่อไฟล์}
import { CONFIG } from './config.js';
import { loadScript } from './ui.js';
import { deviceInfo } from './device.js';

const V = '13.5.1';
const CDN = `https://www.gstatic.com/firebasejs/${V}`;

export async function createFirebaseBackend() {
  const [{ initializeApp }, A, F, S, Fn] = await Promise.all([
    import(`${CDN}/firebase-app.js`),
    import(`${CDN}/firebase-auth.js`),
    import(`${CDN}/firebase-firestore.js`),
    import(`${CDN}/firebase-storage.js`),
    import(`${CDN}/firebase-functions.js`),
  ]);
  const app = initializeApp(CONFIG.firebase);
  const fa = A.getAuth(app);
  fa.languageCode = 'th';
  const fs = F.getFirestore(app);
  const st = S.getStorage(app);
  const fn = Fn.getFunctions(app, 'asia-southeast1');

  let current = null;
  let listeners = [];
  const sid = sessionStorage.getItem('ps.sid') || (() => { const s = crypto.randomUUID(); sessionStorage.setItem('ps.sid', s); return s; })();

  let pendingProfile = null; // ข้อมูลจากฟอร์มสมัคร รอเขียนลง users/{uid}
  let vid = localStorage.getItem('ps.vid'); if (!vid) { vid = crypto.randomUUID(); localStorage.setItem('ps.vid', vid); }
  // ประวัติเข้าสู่ระบบ -> loginHistory, กิจกรรม -> activity (ดู firestore.rules)
  async function recordLogin(method) {
    const u = fa.currentUser; if (!u) return;
    try {
      await F.addDoc(F.collection(fs, 'loginHistory'), { uid: u.uid, email: u.email, at: F.serverTimestamp(), method, ok: true, sid, ...deviceInfo() });
      await F.updateDoc(F.doc(fs, 'users', u.uid), { lastLoginAt: F.serverTimestamp(), loginCount: F.increment(1) });
    } catch (e) { console.warn(e); }
  }
  async function track(type, detail = '', extra = {}) {
    const u = fa.currentUser;
    try { await F.addDoc(F.collection(fs, 'activity'), { uid: u?.uid || null, email: u?.email || '', name: current?.displayName || 'ผู้เยี่ยมชม', type, detail: String(detail).slice(0, 500), visitor: vid, sid, at: F.serverTimestamp(), ...extra }); } catch (e) { /* ไม่ให้การบันทึกทำให้แอปพัง */ }
  }
  const ms = x => x?.toMillis?.() || x || 0;

  async function audit(action, detail) {
    try { await F.addDoc(F.collection(fs, 'auditLog'), { action, detail, by: fa.currentUser?.email || 'system', uid: fa.currentUser?.uid || null, at: F.serverTimestamp() }); } catch (e) { console.warn(e); }
  }

  // สร้าง/อ่านเอกสารผู้ใช้ users/{uid}
  async function loadProfile(u) {
    const ref = F.doc(fs, 'users', u.uid);
    let snap = await F.getDoc(ref);
    if (!snap.exists()) {
      // ทุกคนเริ่มเป็น member (กฎ Firestore บังคับ) แอดมินคนแรกตั้งใน Firebase Console ดูคู่มือ
      const pf = pendingProfile || {}; pendingProfile = null;
      const full = [pf.firstName, pf.lastName].filter(Boolean).join(' ');
      await F.setDoc(ref, { email: u.email, displayName: full || u.displayName || u.email.split('@')[0], firstName: pf.firstName || '', lastName: pf.lastName || '', org: pf.org || '', position: pf.position || '', phone: pf.phone || '', role: 'member', createdAt: F.serverTimestamp(), signupDevice: deviceInfo(), loginCount: 0, prefs: { lang: 'th', theme: 'dark', notify: true }, onboarded: false });
      snap = await F.getDoc(ref);
      audit('สมัครสมาชิก', u.email);
    }
    const d = snap.data();
    // บังคับออกจากระบบถ้าเคยกด "ออกจากทุกอุปกรณ์" หลังจากเครื่องนี้ล็อกอิน
    const tok = await u.getIdTokenResult();
    if (d.revokedBefore && new Date(tok.authTime).getTime() < d.revokedBefore.toMillis()) { await A.signOut(fa); return null; }
    await F.setDoc(F.doc(fs, 'users', u.uid, 'sessions', sid), { ua: navigator.userAgent, at: F.serverTimestamp() }, { merge: true });
    return { uid: u.uid, email: u.email, emailVerified: u.emailVerified, provider: u.providerData[0]?.providerId, hasPasskey: !!d.hasPasskey, mfa: A.multiFactor(u).enrolledFactors.length > 0, ...d, createdAt: ms(d.createdAt), lastLoginAt: ms(d.lastLoginAt), hasPassword: u.providerData.some(p => p.providerId === 'password') };
  }

  await new Promise(res => {
    A.onAuthStateChanged(fa, async u => {
      current = u ? await loadProfile(u).catch(e => (console.error(e), null)) : null;
      listeners.forEach(f => f(current));
      res();
    });
  });

  // ข้อความผิดพลาดกลางๆ (ไม่บอกว่ามีบัญชีหรือไม่)
  const friendly = e => {
    const c = e?.code || '';
    if (c.includes('too-many-requests')) return new Error('ลองหลายครั้งเกินไป กรุณารอสักครู่');
    if (c.includes('popup-closed')) return new Error('ยกเลิก');
    if (c.includes('network')) return new Error('เชื่อมต่ออินเทอร์เน็ตไม่ได้');
    return new Error('อีเมลหรือรหัสผ่านไม่ถูกต้อง');
  };

  // รอให้ onAuthStateChanged โหลดโปรไฟล์เสร็จ
  function waitProfile() { return new Promise(res => { if (current && current.uid === fa.currentUser?.uid) return res(current); const off = auth.onChange(u => { if (u && u.uid === fa.currentUser?.uid) { setTimeout(() => off()); res(u); } }); setTimeout(res, 8000); }); }
  let mfaResolver = null;
  const auth = {
    mode: 'firebase',
    current: () => current,
    onChange(cb) { listeners.push(cb); cb(current); return () => (listeners = listeners.filter(f => f !== cb)); },
    async signUpPassword(email, pw, profile = {}) {
      try {
        pendingProfile = profile;
        const c = await A.createUserWithEmailAndPassword(fa, email, pw);
        const full = [profile.firstName, profile.lastName].filter(Boolean).join(' ');
        if (full) await A.updateProfile(c.user, { displayName: full });
        A.sendEmailVerification(c.user).catch(() => {});
        await waitProfile(); await recordLogin('สมัครสมาชิก + รหัสผ่าน'); track('signup', 'รหัสผ่าน');
        return { needVerify: false };
      } catch (e) {
        pendingProfile = null;
        if (e.code === 'auth/email-already-in-use') throw new Error('อีเมลนี้มีบัญชีอยู่แล้ว ลองเข้าสู่ระบบ หรือกด "ลืมรหัสผ่าน"');
        if (e.code === 'auth/weak-password') throw new Error('รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร');
        throw friendly(e);
      }
    },
    async changePassword(email, oldPw, newPw) {
      try {
        const u = fa.currentUser;
        if (u && u.email === email) await A.reauthenticateWithCredential(u, A.EmailAuthProvider.credential(email, oldPw));
        else await A.signInWithEmailAndPassword(fa, email, oldPw);
        await A.updatePassword(fa.currentUser, newPw); audit('เปลี่ยนรหัสผ่าน', email); track('password', 'เปลี่ยนรหัสผ่าน');
        return true;
      } catch (e) { if (e.code === 'auth/weak-password') throw new Error('รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร'); throw friendly(e); }
    },
    async deleteAccountWithPassword(email, pw) {
      try { await A.signInWithEmailAndPassword(fa, email, pw); } catch (e) { throw friendly(e); }
      await waitProfile(); await auth.deleteAccount(); return true;
    },
    async signInPassword(email, pw) {
      try { await A.signInWithEmailAndPassword(fa, email, pw); audit('เข้าสู่ระบบ', 'รหัสผ่าน'); await waitProfile(); recordLogin('รหัสผ่าน'); track('login', 'รหัสผ่าน'); return {}; }
      catch (e) {
        if (e.code === 'auth/multi-factor-auth-required') { mfaResolver = A.getMultiFactorResolver(fa, e); return { mfaRequired: true }; }
        throw friendly(e);
      }
    },
    async verifyMfa(_uid, code) {
      const hint = mfaResolver.hints.find(h => h.factorId === 'totp');
      const a = A.TotpMultiFactorGenerator.assertionForSignIn(hint.uid, code);
      await mfaResolver.resolveSignIn(a); audit('เข้าสู่ระบบ', 'รหัสผ่าน + MFA'); await waitProfile(); recordLogin('รหัสผ่าน + MFA');
    },
    async signInGoogle() { try { await A.signInWithPopup(fa, new A.GoogleAuthProvider()); audit('เข้าสู่ระบบ', 'Google'); await waitProfile(); recordLogin('Google'); } catch (e) { throw friendly(e); } },
    // Firebase ใช้ "ลิงก์เข้าสู่ระบบทางอีเมล" (passwordless) แทนรหัส 6 หลัก
    async sendEmailCode(email) {
      await A.sendSignInLinkToEmail(fa, email, { url: location.origin + location.pathname + '#/login?link=1', handleCodeInApp: true });
      localStorage.setItem('ps.emailForSignIn', email);
      return { link: true };
    },
    async completeEmailLink() {
      if (!A.isSignInWithEmailLink(fa, location.href)) return false;
      const email = localStorage.getItem('ps.emailForSignIn') || prompt('ยืนยันอีเมลที่ใช้ขอลิงก์');
      await A.signInWithEmailLink(fa, email, location.href);
      localStorage.removeItem('ps.emailForSignIn'); audit('เข้าสู่ระบบ', 'ลิงก์ทางอีเมล'); await waitProfile(); recordLogin('ลิงก์ทางอีเมล');
      return true;
    },
    // Passkey: ต้อง deploy โฟลเดอร์ functions/ ก่อน (ตรวจลายเซ็นที่เซิร์ฟเวอร์แล้วออก custom token)
    async registerPasskey() {
      const opts = (await Fn.httpsCallable(fn, 'passkeyRegisterOptions')()).data;
      const { startRegistration } = await loadScript('vendor/simplewebauthn-browser.umd.min.js', 'SimpleWebAuthnBrowser');
      const att = await startRegistration({ optionsJSON: opts });
      await Fn.httpsCallable(fn, 'passkeyRegisterVerify')(att);
      current = { ...current, hasPasskey: true }; listeners.forEach(f => f(current));
      audit('เพิ่ม Passkey', navigator.platform);
    },
    async signInPasskey() {
      const { options, challengeId } = (await Fn.httpsCallable(fn, 'passkeyLoginOptions')()).data;
      const { startAuthentication } = await loadScript('vendor/simplewebauthn-browser.umd.min.js', 'SimpleWebAuthnBrowser');
      const response = await startAuthentication({ optionsJSON: options });
      const { token } = (await Fn.httpsCallable(fn, 'passkeyLoginVerify')({ response, challengeId })).data;
      await A.signInWithCustomToken(fa, token); audit('เข้าสู่ระบบ', 'Passkey'); await waitProfile(); recordLogin('Passkey');
    },
    async resetPassword(email) { try { await A.sendPasswordResetEmail(fa, email); } catch {} return true; },
    async signOut() { await audit('ออกจากระบบ', ''); await track('logout', ''); await A.signOut(fa); },
    async signOutAll() {
      await F.updateDoc(F.doc(fs, 'users', current.uid), { revokedBefore: F.serverTimestamp() });
      await audit('ออกจากระบบทุกอุปกรณ์', ''); await A.signOut(fa);
    },
    async listSessions() {
      const q = await F.getDocs(F.collection(fs, 'users', current.uid, 'sessions'));
      return q.docs.map(d => ({ sid: d.id, ...d.data(), at: d.data().at?.toMillis?.() || Date.now(), current: d.id === sid }));
    },
    async updateProfile(patch) {
      if ('firstName' in patch || 'lastName' in patch) patch.displayName = [patch.firstName ?? current.firstName, patch.lastName ?? current.lastName].filter(Boolean).join(' ') || current.displayName;
      await F.updateDoc(F.doc(fs, 'users', current.uid), patch);
      if (patch.displayName) await A.updateProfile(fa.currentUser, { displayName: patch.displayName });
      current = { ...current, ...patch }; listeners.forEach(f => f(current));
    },
    async setMfa() { throw new Error('เปิด MFA (TOTP) ได้หลังอัปเกรดเป็น Identity Platform ดูคู่มือข้อ 6'); },
    async deleteAccount() {
      const me = current;
      const q = await F.getDocs(F.query(F.collection(fs, 'photos'), F.where('uploadedBy', '==', me.uid)));
      for (const d of q.docs) await db.deletePhoto(d.id, true);
      await F.deleteDoc(F.doc(fs, 'users', me.uid));
      await audit('ลบบัญชี', me.email);
      await A.deleteUser(fa.currentUser);
    },
  };

  const toRec = d => { const x = d.data(); return { id: d.id, ...x, uploadedAt: x.uploadedAt?.toMillis?.() || x.uploadedAt, updatedAt: x.updatedAt?.toMillis?.() }; };
  const db = {
    async listPhotos() {
      const q = await F.getDocs(F.query(F.collection(fs, 'photos'), F.orderBy('uploadedAt', 'desc'), F.limit(2000)));
      return q.docs.map(toRec);
    },
    async addPhoto(rec, blob, thumb) {
      const ref = F.doc(F.collection(fs, 'photos'));
      const storagePath = `sorted/${rec.folderPath}/${ref.id}_${rec.fileName}`;
      await S.uploadBytes(S.ref(st, storagePath), blob, { contentType: blob.type || 'image/jpeg', customMetadata: { indexCode: rec.indexCode || '', category: rec.category, uploadedBy: current.uid } });
      await S.uploadBytes(S.ref(st, `thumbs/${ref.id}.jpg`), thumb, { contentType: 'image/jpeg', customMetadata: { uploadedBy: current.uid } });
      const r = { ...rec, storagePath, thumbPath: `thumbs/${ref.id}.jpg`, uploadedBy: current.uid, uploaderName: current.displayName, source: rec.source || 'web', uploadedAt: F.serverTimestamp() };
      delete r.metrics;
      await F.setDoc(ref, r); track('upload', `${rec.folderPath}/${rec.fileName}`, { photoId: ref.id, category: rec.category });
      return { ...r, id: ref.id, uploadedAt: Date.now() };
    },
    async updatePhoto(id, patch) {
      const p = { ...patch, updatedAt: F.serverTimestamp() }; delete p.metrics;
      // หมายเหตุ: ไฟล์ใน Storage ไม่ย้ายพาท (Storage ไม่มีคำสั่ง move) ใช้ folderPath ใน Firestore เป็นตัวจริง
      await F.updateDoc(F.doc(fs, 'photos', id), p);
      audit('แก้ไขรูป', `${id} → ${patch.folderPath || ''}`); track('edit', patch.folderPath || '', { photoId: id });
      return { id, ...patch };
    },
    async deletePhoto(id, silent) {
      const snap = await F.getDoc(F.doc(fs, 'photos', id)); const r = snap.data();
      if (r?.storagePath) await S.deleteObject(S.ref(st, r.storagePath)).catch(() => {});
      if (r?.thumbPath) await S.deleteObject(S.ref(st, r.thumbPath)).catch(() => {});
      await F.deleteDoc(F.doc(fs, 'photos', id));
      if (!silent) { audit('ลบรูป', r?.fileName || id); track('delete', r?.fileName || id, { photoId: id }); }
    },
    _urls: new Map(),
    async url(id, thumb, rec) {
      const k = id + (thumb ? ':t' : '');
      if (db._urls.has(k)) return db._urls.get(k);
      const r = rec || (await F.getDoc(F.doc(fs, 'photos', id))).data();
      const u = await S.getDownloadURL(S.ref(st, thumb ? r.thumbPath : r.storagePath)).catch(() => '');
      db._urls.set(k, u); return u;
    },
    async blob(id, thumb, rec) { const u = await db.url(id, thumb, rec); return u ? (await fetch(u)).blob() : null; },
    async listUsers() { const q = await F.getDocs(F.collection(fs, 'users')); return q.docs.map(d => ({ uid: d.id, ...d.data(), createdAt: ms(d.data().createdAt), lastLoginAt: ms(d.data().lastLoginAt) })); },
    async setRole(uidv, role) { await F.updateDoc(F.doc(fs, 'users', uidv), { role }); audit('เปลี่ยนสิทธิ์', `${uidv} → ${role}`); },
    async listAudit() { const q = await F.getDocs(F.query(F.collection(fs, 'auditLog'), F.orderBy('at', 'desc'), F.limit(300))); return q.docs.map(d => ({ id: d.id, ...d.data(), at: d.data().at?.toMillis?.() || Date.now() })); },
    log: audit,
    track,
    async listLogins(u) {
      const base = F.collection(fs, 'loginHistory');
      const q = u ? F.query(base, F.where('uid', '==', u), F.orderBy('at', 'desc'), F.limit(200)) : F.query(base, F.orderBy('at', 'desc'), F.limit(500));
      return (await F.getDocs(q)).docs.map(d => ({ id: d.id, ...d.data(), at: ms(d.data().at) || Date.now() }));
    },
    async listActivity(u) {
      const base = F.collection(fs, 'activity');
      const q = u ? F.query(base, F.where('uid', '==', u), F.orderBy('at', 'desc'), F.limit(300)) : F.query(base, F.orderBy('at', 'desc'), F.limit(800));
      return (await F.getDocs(q)).docs.map(d => ({ id: d.id, ...d.data(), at: ms(d.data().at) || Date.now() }));
    },
    async getUser(u) { const d = await F.getDoc(F.doc(fs, 'users', u)); return d.exists() ? { uid: u, ...d.data(), createdAt: ms(d.data().createdAt), lastLoginAt: ms(d.data().lastLoginAt) } : null; },
    // ลบเอกสารผู้ใช้ (บัญชีใน Firebase Auth ต้องลบใน Console หรือ Admin SDK)
    async adminDeleteUser(u) { await F.deleteDoc(F.doc(fs, 'users', u)); audit('แอดมินลบผู้ใช้', u); },
  };
  return { auth, db };
}
