// Cloud Functions: Passkey (WebAuthn) สำหรับ Firebase
// Firebase Auth ยังไม่มี Passkey ในตัว จึงตรวจลายเซ็นที่นี่ แล้วออก "custom token" ให้เว็บใช้ล็อกอิน
// deploy: firebase deploy --only functions   (ต้องใช้แพ็กเกจ Blaze แต่มีโควต้าฟรีเหลือเฟือ)
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import {
  generateRegistrationOptions, verifyRegistrationResponse,
  generateAuthenticationOptions, verifyAuthenticationResponse,
} from '@simplewebauthn/server';

initializeApp();
const db = getFirestore();
const opts = { region: 'asia-southeast1' };
// โดเมนที่อนุญาต (คั่นด้วย ,) เช่น https://photosort.web.app,http://localhost:5000
const ALLOWED = (process.env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);

function originOf(req) {
  const origin = req.rawRequest.headers.origin || '';
  if (ALLOWED.length && !ALLOWED.includes(origin)) throw new HttpsError('permission-denied', 'origin not allowed');
  return { origin, rpID: new URL(origin).hostname };
}
const b64u = buf => Buffer.from(buf).toString('base64url');

// 1) ผู้ใช้ที่ล็อกอินอยู่ ขอเพิ่ม Passkey
export const passkeyRegisterOptions = onCall(opts, async req => {
  if (!req.auth) throw new HttpsError('unauthenticated', 'login first');
  const { rpID } = originOf(req);
  const existing = await db.collection('passkeys').where('uid', '==', req.auth.uid).get();
  const options = await generateRegistrationOptions({
    rpName: 'PhotoSort', rpID,
    userName: req.auth.token.email || req.auth.uid,
    userID: new TextEncoder().encode(req.auth.uid),
    attestationType: 'none',
    excludeCredentials: existing.docs.map(d => ({ id: d.id, transports: d.data().transports })),
    authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
  });
  await db.doc(`passkeyChallenges/reg_${req.auth.uid}`).set({ challenge: options.challenge, at: FieldValue.serverTimestamp() });
  return options;
});

export const passkeyRegisterVerify = onCall(opts, async req => {
  if (!req.auth) throw new HttpsError('unauthenticated', 'login first');
  const { origin, rpID } = originOf(req);
  const ch = await db.doc(`passkeyChallenges/reg_${req.auth.uid}`).get();
  if (!ch.exists) throw new HttpsError('failed-precondition', 'no challenge');
  const v = await verifyRegistrationResponse({ response: req.data, expectedChallenge: ch.data().challenge, expectedOrigin: origin, expectedRPID: rpID, requireUserVerification: true });
  await ch.ref.delete();
  if (!v.verified) throw new HttpsError('permission-denied', 'verification failed');
  const c = v.registrationInfo.credential;
  await db.doc(`passkeys/${c.id}`).set({ uid: req.auth.uid, publicKey: b64u(c.publicKey), counter: c.counter, transports: c.transports || [], createdAt: FieldValue.serverTimestamp() });
  await db.doc(`users/${req.auth.uid}`).set({ hasPasskey: true }, { merge: true });
  return { ok: true };
});

// 2) ล็อกอินด้วย Passkey (ยังไม่ล็อกอิน)
export const passkeyLoginOptions = onCall(opts, async req => {
  const { rpID } = originOf(req);
  const options = await generateAuthenticationOptions({ rpID, userVerification: 'required' });
  const ref = await db.collection('passkeyChallenges').add({ challenge: options.challenge, at: FieldValue.serverTimestamp() });
  return { options, challengeId: ref.id };
});

export const passkeyLoginVerify = onCall(opts, async req => {
  const { origin, rpID } = originOf(req);
  const { response, challengeId } = req.data || {};
  const ch = await db.doc(`passkeyChallenges/${challengeId}`).get();
  if (!ch.exists) throw new HttpsError('failed-precondition', 'no challenge');
  await ch.ref.delete(); // ใช้ได้ครั้งเดียว กัน replay
  if (Date.now() - ch.data().at.toMillis() > 5 * 60 * 1000) throw new HttpsError('deadline-exceeded', 'challenge expired');
  const pk = await db.doc(`passkeys/${response.id}`).get();
  if (!pk.exists) throw new HttpsError('not-found', 'unknown passkey');
  const p = pk.data();
  const v = await verifyAuthenticationResponse({
    response, expectedChallenge: ch.data().challenge, expectedOrigin: origin, expectedRPID: rpID, requireUserVerification: true,
    credential: { id: pk.id, publicKey: Buffer.from(p.publicKey, 'base64url'), counter: p.counter, transports: p.transports },
  });
  if (!v.verified) throw new HttpsError('permission-denied', 'verification failed');
  await pk.ref.update({ counter: v.authenticationInfo.newCounter, lastUsed: FieldValue.serverTimestamp() });
  return { token: await getAuth().createCustomToken(p.uid) };
});
