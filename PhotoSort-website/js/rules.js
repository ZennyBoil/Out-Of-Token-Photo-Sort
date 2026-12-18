// ตารางกฎแยกตึก (แอดมินแก้ได้ที่หน้า หลังบ้าน > กฎแยกตึก)
// type: 'prefix'  = ตัวหน้าสุดของอินเด็กโค้ด เช่น CUP-..., O02-...
//       'keyword' = มีคำนี้อยู่ตรงไหนก็ได้ในอินเด็กโค้ด เช่น JETFAN -> ตึก CI เสมอ
// layout: 'auto'   = เลือกเอง (มีพอยต์/ตู้ควบคุม -> point, อุปกรณ์เดี่ยว -> single)
//         'point'  = แยกโฟลเดอร์ตามอินเด็กโค้ด+พอยต์ รวมทุกประเภทในโฟลเดอร์เดียว (แบบ ABB CUB)
//         'single' = แยกตามประเภท Graphic / IVIVA / Work site ภายในตึก (แบบ O02)
// ค่าเดียวกับ sorter/rules.py ของ LINE bot
export const DEFAULT_RULES = [
  { match: 'CUP', type: 'prefix', folder: 'ABB CUB', layout: 'auto', note: 'ตึก CUB ระบบรีเลย์ ABB (ตามไฟล์ ABB CUB.zip)' },
  { match: 'CUB', type: 'prefix', folder: 'ABB CUB', layout: 'auto', note: 'ชื่อเรียกอีกแบบของ CUB' },
  { match: 'JETFAN', type: 'keyword', code: 'CI', folder: 'CI', layout: 'single', note: 'อินเด็กโค้ดเจ็ทแฟน = ตึก CI ภาพเดี่ยว แยกชั้นตามโค้ด' },
  { match: 'JET-FAN', type: 'keyword', code: 'CI', folder: 'CI', layout: 'single', note: 'เจ็ทแฟน (เขียนแบบมีขีด)' },
  { match: 'JTFAN', type: 'keyword', code: 'CI', folder: 'CI', layout: 'single', note: 'เจ็ทแฟน (ตัวย่อ)' },
  { match: 'JF', type: 'keyword', code: 'CI', folder: 'CI', layout: 'single', note: 'เจ็ทแฟน (ต้องเป็นท่อนเต็ม เช่น ...-JF-001)' },
];
// ตึกที่ไม่มีในตาราง เช่น O02 ใช้รหัสจากอินเด็กโค้ดเป็นชื่อโฟลเดอร์ได้เลย
// layout 'auto' = ใช้แบบ point เมื่อมีพอยต์หรือเป็นตู้ควบคุม (CONUNT, RELAY...) ไม่งั้นใช้ single

const KEY = 'ps.rules.v2';
export function getRules() {
  try { const r = JSON.parse(localStorage.getItem(KEY)); if (Array.isArray(r) && r.length) return r; } catch {}
  return DEFAULT_RULES;
}
export function saveRules(rules) { localStorage.setItem(KEY, JSON.stringify(rules)); }
export function resetRules() { localStorage.removeItem(KEY); }
