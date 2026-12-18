// นโยบายรหัสผ่าน: ผู้ใช้ตั้งได้ตามใจชอบ
//  - บังคับแค่ 6–128 ตัวอักษร (6 คือขั้นต่ำของ Firebase Auth)
//  - คำแนะนำอื่นๆ (ยาว 12+ ตัว, ไม่ใช้คำเดาง่าย, เคยรั่วหรือไม่) แสดงเป็นคำเตือนเท่านั้น ไม่บล็อก
//  - ตรวจกับฐานข้อมูลรหัสที่เคยรั่ว (Have I Been Pwned) แบบ k-anonymity: ส่งแค่ 5 ตัวแรกของแฮช SHA-1
export const PW_MIN = 6, PW_GOOD = 12, PW_MAX = 128;

const COMMON = ['password', '123456', 'qwerty', '111111', 'abc123', 'iloveyou', 'admin', 'welcome', 'letmein', 'photosort'];

export function checkLocal(pw, { email = '' } = {}) {
  const issues = [], tips = [];
  if (pw.length < PW_MIN) issues.push(`ต้องมีอย่างน้อย ${PW_MIN} ตัวอักษร (ตอนนี้ ${pw.length})`);
  if (pw.length > PW_MAX) issues.push(`ยาวได้ไม่เกิน ${PW_MAX} ตัวอักษร`);
  const low = pw.toLowerCase();
  if (pw.length >= PW_MIN && pw.length < PW_GOOD) tips.push(`ยาว ${PW_GOOD}+ ตัวจะปลอดภัยกว่า`);
  if (COMMON.some(c => low.includes(c)) && pw.length < 20) tips.push('มีคำที่เดาง่าย');
  const local = email.split('@')[0]?.toLowerCase();
  if (local && local.length > 3 && low.includes(local)) tips.push('มีชื่ออีเมลอยู่ในรหัส');
  if (pw && /^(.)\1+$/.test(pw)) tips.push('เป็นตัวเดียวซ้ำๆ');
  let score = pw.length >= 16 ? 4 : pw.length >= 12 ? 3 : pw.length >= 9 ? 2 : pw.length >= PW_MIN ? 1 : 0;
  if (new Set(pw).size > 8 && score < 4 && score > 0) score++;
  if (tips.length > 1) score = Math.max(1, score - 1);
  if (issues.length) score = 0;
  return { ok: issues.length === 0, issues, tips, score, label: ['สั้นเกินไป', 'พอใช้', 'ดี', 'ดีมาก', 'แข็งแรงมาก'][score] };
}

export async function isBreached(pw) {
  try {
    const buf = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(pw));
    const hex = [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
    const res = await fetch(`https://api.pwnedpasswords.com/range/${hex.slice(0, 5)}`, { headers: { 'Add-Padding': 'true' } });
    if (!res.ok) return null;
    const txt = await res.text();
    const line = txt.split('\n').find(l => l.startsWith(hex.slice(5)));
    const n = line ? parseInt(line.split(':')[1]) : 0;
    return n > 0 ? n : 0;
  } catch { return null; } // ออฟไลน์ -> ข้าม (ไม่บล็อกผู้ใช้)
}
