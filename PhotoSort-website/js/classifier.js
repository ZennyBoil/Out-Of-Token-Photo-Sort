// ตัวจำแนกรูป: อ่านอินเด็กโค้ด + แยกประเภทภาพ (IVIVA / Graphic / Onsite) + สร้างพาทโฟลเดอร์
// ลำดับการทำงาน:
//   1) ถ้าตั้งค่า API ของ LINE bot ไว้ -> ส่งรูปไปให้ AI (Claude vision) ที่ POST /api/classify
//   2) ถ้าไม่มี/เรียกไม่ได้ -> ใช้ตัวแยกสำรองในเบราว์เซอร์ (วัดค่าภาพ) ซึ่งทดสอบกับรูปจริง 874 รูป ถูก ~98%
import { CONFIG } from './config.js';
import { getRules } from './rules.js';

export const CATEGORIES = ['IVIVA', 'Graphic', 'Onsite'];

// ---------- อินเด็กโค้ด ----------
// ตัวอย่าง: O02-026-CR33-EE-LTGF-0LFLED-001, CUP-002-0007-EE-CENL-CONUNT-002, CUP-00M-0006, CUP-0B3-0005
const CODE_RE = /\b([A-Z][A-Z0-9]{1,5})-([0-9A-Z]{3})-([A-Z0-9]{2,6})((?:-[A-Z0-9]{1,10})*)/i;
const POINT_RE = /\b(Relay\s*[A-Z]?\s*\d+|Point\s*[A-Z0-9-]+|CH\s*\d+|P\s?\d{1,3})\b/i;

export function parseFloor(raw) {
  if (!raw) return null;
  const s = raw.toUpperCase().replace(/^0+(?=.)/, '');
  // 026 -> 26, 00M -> M, 0B3 -> B3, 001 -> 1
  return s.replace(/^0+(?=\d)/, '') || '0';
}

export function normalizePoint(p) {
  if (!p) return '';
  const m = p.trim().match(/^relay\s*([A-Z]?)\s*(\d+)$/i);
  if (m) return `Relay ${m[1].toUpperCase()}${m[2]}`;
  return p.trim().replace(/\s+/g, ' ');
}

export function parseIndexCode(text) {
  if (!text) return null;
  const t = String(text).replace(/_/g, ' ').replace(/([0-9])(relay|point)/gi, '$1 $2');
  const m = t.match(CODE_RE);
  if (!m) return null;
  const code = (m[1] + '-' + m[2] + '-' + m[3] + (m[4] || '')).toUpperCase().replace(/[-.]+$/, '');
  const rest = t.slice(m.index + m[0].length);
  const pm = rest.match(POINT_RE);
  return {
    indexCode: code,
    buildingCode: m[1].toUpperCase(),
    floor: parseFloor(m[2]),
    zone: m[3].toUpperCase(),
    point: pm ? normalizePoint(pm[1]) : '',
  };
}

// ---------- ตึก + รูปแบบโฟลเดอร์ (ตรงกับ linebot/app/sorter/rules.py) ----------
// รูปแบบ point (แบบ ABB) เมื่อมีพอยต์ หรืออินเด็กโค้ดเป็นตู้ควบคุม (CONUNT, RELAY, ...)
// กฎ "คำในโค้ด" (เช่น JETFAN -> CI ภาพเดี่ยว) บังคับทั้งตึกและรูปแบบ
export const POINT_DEVICE_TOKENS = ['CONUNT', 'CONTUNT', 'RELAY', 'RLY', 'DDC', 'CTRL', 'CONTROL', 'PANEL', 'MCC'];
export const UNSORTED_FOLDER = '_รอระบุอินเด็กโค้ด';

export function resolveBuilding(parsed, rawText = '') {
  const rules = getRules();
  if (!parsed) return { building: 'UNSORTED', buildingFolder: UNSORTED_FOLDER, layout: 'single' };
  const segs = parsed.indexCode.split('-');
  let layout = parsed.point || segs.slice(3).some(t => POINT_DEVICE_TOKENS.includes(t)) ? 'point' : 'single';
  let building = parsed.buildingCode, buildingFolder = parsed.buildingCode;
  const pre = rules.find(r => r.type === 'prefix' && r.match.toUpperCase() === parsed.buildingCode);
  if (pre) { buildingFolder = pre.folder; if (pre.layout && pre.layout !== 'auto') layout = pre.layout; }
  // คำในโค้ด: ต้องตรงทั้งท่อน (กัน JF ไปชนคำอื่น) หรือมีคำยาวๆ อยู่ในข้อความ
  const hay = `${rawText}`.toUpperCase();
  for (const r of rules.filter(r => r.type === 'keyword')) {
    const k = r.match.toUpperCase();
    if (segs.includes(k) || (k.length >= 5 && hay.includes(k))) { building = r.code || r.folder; buildingFolder = r.folder; layout = r.layout || 'single'; break; }
  }
  return { building, buildingFolder, layout };
}

const yymmdd = (d = new Date()) => `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
const CATEGORY_FOLDER = { Graphic: 'Graphic', IVIVA: 'IVIVA', Onsite: 'Work site' };

// สร้างพาท/ชื่อไฟล์ให้ตรงกับไฟล์ตัวอย่าง และตรงกับ LINE bot (storage.py)
//  แบบ point (เหมือน ABB CUB):  ABB CUB/CUP-002-0007-EE-CENL-CONUNT-002 Relay D14/LINE_ALBUM_<code> <point>_<yymmdd>_<n>.jpg
//  แบบ single (เหมือน O02):      O02/Graphic/LINE_ALBUM_Graphic <code>_..., O02/Work site/LINE_ALBUM_<code>_...,
//                               O02/IVIVA/Floor 26/CR33/IVIVA <code>_...
export function buildPath(info, category, seq = 1, ext = 'jpg') {
  const date = yymmdd();
  if (!info.indexCode) return { folderPath: `${UNSORTED_FOLDER}/${CATEGORY_FOLDER[category]}`, fileName: `UNSORTED_${category}_${date}_${seq}.${ext}` };
  const b = info.buildingFolder;
  if (info.layout === 'point') {
    const leaf = `${info.indexCode}${info.point ? ' ' + info.point : ''}`;
    return { folderPath: `${b}/${leaf}`, fileName: `LINE_ALBUM_${leaf}_${date}_${seq}.${ext}` };
  }
  if (category === 'IVIVA') return { folderPath: `${b}/IVIVA/Floor ${info.floor}/${info.zone}`, fileName: `IVIVA ${info.indexCode}_${date}_${seq}.${ext}` };
  const prefix = category === 'Graphic' ? `LINE_ALBUM_Graphic ${info.indexCode}` : `LINE_ALBUM_${info.indexCode}`;
  return { folderPath: `${b}/${CATEGORY_FOLDER[category]}`, fileName: `${prefix}_${date}_${seq}.${ext}` };
}

// ---------- แยกประเภทภาพด้วยการวัดค่าพิกเซล (สำรอง) ----------
// ค่าที่วัด (ย่อภาพเหลือ 128px):
//  flat  = สัดส่วนพิกเซลที่ติดกันแล้วสีเท่ากันเป๊ะ -> ภาพแคปหน้าจอ (IVIVA) สูงมาก ~0.84
//  dark  = สัดส่วนพื้นที่มืด (ความสว่าง < 60) -> หน้า IVIVA พื้นดำ / ขอบจอมอนิเตอร์
//  edge  = ความถี่ของเส้นขอบ -> ภาพถ่ายหน้าจอกราฟิก (แผนผังไฟ) มีเส้นเยอะ
//  sat   = ความอิ่มสีเฉลี่ย
export async function measureImage(blob) {
  const bmp = await createImageBitmap(blob);
  const { width: W, height: H } = bmp;
  const s = 128 / Math.max(W, H);
  const w = Math.max(1, Math.round(W * s)), h = Math.max(1, Math.round(H * s));
  const c = new OffscreenCanvas(w, h);
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bmp, 0, 0, w, h);
  const d = ctx.getImageData(0, 0, w, h).data;
  const L = new Float32Array(w * h);
  let dark = 0, sat = 0;
  for (let i = 0, p = 0; i < d.length; i += 4, p++) {
    const r = d[i], g = d[i + 1], b = d[i + 2];
    const l = 0.299 * r + 0.587 * g + 0.114 * b; L[p] = l;
    if (l < 60) dark++;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    sat += (mx - mn) / (mx + 1e-6);
  }
  let edge = 0, flat = 0, n = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w - 1; x++) {
    const df = Math.abs(L[y * w + x + 1] - L[y * w + x]); n++;
    if (df > 25) edge++;
    if (df < 1) flat++;
  }
  bmp.close?.();
  return { width: W, height: H, dark: dark / (w * h), sat: sat / (w * h), edge: edge / n, flat: flat / n };
}

export function categorize(f, isPng = false) {
  if (f.flat > 0.6 || (f.dark > 0.45 && f.sat < 0.12 && f.edge < 0.03))
    return { category: 'IVIVA', confidence: f.flat > 0.75 ? 0.97 : 0.8, reason: `ภาพแคปหน้าจอระบบ IVIVA (พื้นเรียบ ${Math.round(f.flat * 100)}%, พื้นมืด ${Math.round(f.dark * 100)}%)${isPng ? ', ไฟล์ PNG' : ''}` };
  if (f.edge > 0.045 || (f.edge > 0.03 && f.dark > 0.15 && f.sat < 0.25))
    return { category: 'Graphic', confidence: f.edge > 0.07 ? 0.93 : 0.75, reason: `ภาพถ่ายหน้าจอแผนผังกราฟิก (เส้นรายละเอียด ${Math.round(f.edge * 1000) / 10}%, ขอบจอมืด ${Math.round(f.dark * 100)}%)` };
  return { category: 'Onsite', confidence: f.edge < 0.025 && f.dark < 0.05 ? 0.92 : 0.72, reason: `ภาพถ่ายหน้างานจริง เช่น ฝ้า/โคมไฟ (เส้นรายละเอียดน้อย ${Math.round(f.edge * 1000) / 10}%)` };
}

// ---------- เรียก AI ของ LINE bot (ถ้ามี) ----------
async function classifyRemote(file, hint, point) {
  if (!CONFIG.botApi?.baseUrl) return null;
  const fd = new FormData();
  fd.append('file', file);
  if (hint) fd.append('hint_code', hint);
  if (point) fd.append('point', point);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 25000);
  try {
    const res = await fetch(CONFIG.botApi.baseUrl.replace(/\/$/, '') + '/api/classify', {
      method: 'POST', body: fd, signal: ctrl.signal,
      headers: { 'X-API-Key': CONFIG.botApi.apiKey || '', 'ngrok-skip-browser-warning': '1' },
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const j = await res.json();
    return { ...j, engine: 'ai' };
  } catch (e) {
    console.warn('[classify] remote failed, using local fallback', e);
    return null;
  } finally { clearTimeout(timer); }
}

// ---------- รวมทั้งหมด ----------
// hint = อินเด็กโค้ดที่ผู้ใช้พิมพ์ (ถ้าไม่พิมพ์จะอ่านจากชื่อไฟล์)
export async function classifyFile(file, { hint = '', point = '', seq = 1, previous = null } = {}) {
  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase();
  const metrics = await measureImage(file);
  const remote = await classifyRemote(file, hint, point);
  if (remote && remote.category) {
    const info = { indexCode: remote.indexCode || '', point: remote.point || '', floor: remote.floor || '', zone: remote.zone || '', buildingFolder: remote.buildingFolder, building: remote.building, layout: remote.layout };
    const p = buildPath(info, remote.category, seq, ext === 'png' ? 'png' : 'jpg');
    return { ...remote, ...info, folderPath: remote.folderPath || p.folderPath, fileName: p.fileName, reason: remote.reason || 'AI', width: metrics.width, height: metrics.height, metrics };
  }
  const src = hint || file.name;
  // ลำดับ: โค้ดที่พิมพ์ -> โค้ดในชื่อไฟล์ -> โค้ดของรูปก่อนหน้าในชุดเดียวกัน (เหมือน LINE bot)
  let parsed = parseIndexCode(src) || parseIndexCode(file.name);
  let fromPrev = false;
  if (!parsed && previous?.indexCode) { parsed = parseIndexCode(`${previous.indexCode} ${previous.point || ''}`); fromPrev = true; }
  if (parsed && point) parsed.point = normalizePoint(point);
  const b = resolveBuilding(parsed, `${parsed?.indexCode || ''} ${hint}`);
  const info = { ...(parsed || {}), ...b };
  const cat = categorize(metrics, ext === 'png');
  const { folderPath, fileName } = buildPath(info, cat.category, seq, ext === 'png' ? 'png' : 'jpg');
  return {
    indexCode: info.indexCode || '', building: info.building, buildingFolder: info.buildingFolder,
    floor: info.floor || '', zone: info.zone || '', point: info.point || '', layout: info.layout,
    category: cat.category, confidence: !parsed ? Math.min(cat.confidence, 0.5) : (fromPrev && !hint) ? Math.min(cat.confidence, 0.6) : cat.confidence,
    reason: !parsed ? cat.reason + ' · ไม่พบอินเด็กโค้ด กรุณาระบุ' : fromPrev ? cat.reason + ' · ใช้อินเด็กโค้ดของรูปก่อนหน้า' : cat.reason,
    folderPath, fileName, width: metrics.width, height: metrics.height, metrics, engine: 'local',
  };
}

// คำนวณพาทใหม่เมื่อผู้ใช้แก้ประเภท/อินเด็กโค้ดเอง
export function recompute(rec, patch) {
  const next = { ...rec, ...patch };
  const parsed = parseIndexCode(`${next.indexCode} ${next.point || ''}`);
  if (parsed && patch.point !== undefined) parsed.point = normalizePoint(patch.point);
  const b = resolveBuilding(parsed, next.indexCode);
  const info = { ...(parsed || {}), ...b };
  const ext = (rec.fileName || '').toLowerCase().endsWith('.png') ? 'png' : 'jpg';
  const seq = Number((rec.fileName || '').match(/_(\d+)\.\w+$/)?.[1] || 1);
  const p = buildPath(info, next.category, seq, ext);
  return { ...next, ...p, indexCode: info.indexCode || next.indexCode, building: info.building, buildingFolder: info.buildingFolder, floor: info.floor || '', zone: info.zone || '', point: info.point || '', layout: info.layout, confidence: 1, engine: 'manual' };
}
