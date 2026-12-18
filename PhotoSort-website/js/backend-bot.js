// ===== ใช้คลังรูปเดียวกับ LINE bot (FastAPI ผ่าน ngrok) =====
// รูปที่ส่งเข้ามาทาง LINE และทางเว็บอยู่ที่เดียวกัน: storage/sorted/ + storage/photos.db ของ bot
// ส่วนล็อกอิน/ผู้ใช้ยังใช้ของเว็บ (Firebase Auth หรือโหมดเดโม)
import { CONFIG } from './config.js';

const base = () => CONFIG.botApi.baseUrl.replace(/\/$/, '');
const H = () => ({ 'X-API-Key': CONFIG.botApi.apiKey || '', 'ngrok-skip-browser-warning': '1' });
async function api(path, opt = {}) {
  const r = await fetch(base() + path, { ...opt, headers: { ...H(), ...(opt.headers || {}) } });
  if (!r.ok) throw new Error(`LINE bot ตอบกลับ ${r.status}`);
  return r;
}
const toRec = r => {
  const rel = r.rel_path || '';
  const i = rel.lastIndexOf('/');
  return {
    id: String(r.id), indexCode: r.index_code || '', point: r.point || '', building: r.building || '', buildingFolder: r.building_folder || rel.split('/')[0],
    floor: r.floor || '', zone: r.zone || '', layout: r.layout, category: r.category, confidence: r.confidence ?? 1, engine: r.engine,
    reason: r.description || '', folderPath: rel.slice(0, i), fileName: rel.slice(i + 1), uploadedAt: Date.parse(r.created_at) || Date.now(),
    uploaderName: r.user_name, uploadedBy: r.user_id, source: r.source === 'line' ? 'line' : (r.source || 'web'), status: r.status, storagePath: 'sorted/' + rel,
  };
};

export function withBotStorage(baseDb, auth) {
  const urls = new Map();
  const db = {
    ...baseDb,
    mode: 'bot',
    async listPhotos() {
      const out = [];
      for (let off = 0; off < 20000; off += 500) {
        const rows = await (await api(`/api/records?limit=500&offset=${off}`)).json();
        out.push(...rows.map(toRec));
        if (rows.length < 500) break;
      }
      return out;
    },
    async addPhoto(rec, blob) {
      const me = auth.current();
      const fd = new FormData();
      fd.append('files', blob, rec.originalName || rec.fileName);
      fd.append('hint_code', `${rec.indexCode || ''} ${rec.point || ''}`.trim());
      fd.append('user_name', me?.displayName || 'web');
      fd.append('user_id', me?.uid || 'web');
      const res = await (await api('/api/upload', { method: 'POST', body: fd })).json();
      const item = res.items?.[0];
      // ถ้าผู้ใช้แก้ประเภท/โค้ดเองบนเว็บ ให้ bot ย้ายไฟล์ตาม
      if (item?.id && (item.category !== rec.category || (rec.indexCode && item.indexCode !== rec.indexCode))) {
        await db.updatePhoto(String(item.id), { category: rec.category, indexCode: rec.indexCode, point: rec.point });
      }
      return item;
    },
    async updatePhoto(id, patch) {
      const body = { category: patch.category, indexCode: patch.indexCode, point: patch.point, actor: auth.current()?.email || 'web' };
      return (await api(`/api/photos/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json();
    },
    async deletePhoto(id) { await api(`/api/photos/${id}?actor=${encodeURIComponent(auth.current()?.email || 'web')}`, { method: 'DELETE' }); },
    async blob(id, thumb) { return (await api(`/api/media/${id}${thumb ? '?thumb=1' : ''}`)).blob(); },
    async url(id, thumb) {
      const k = id + (thumb ? ':t' : '');
      if (!urls.has(k)) urls.set(k, db.blob(id, thumb).then(b => URL.createObjectURL(b)).catch(() => ''));
      return urls.get(k);
    },
    // ZIP ทำที่ฝั่ง bot (เร็วกว่าดึงทีละรูป)
    async zip(path) { return (await api(`/api/zip?path=${encodeURIComponent(path)}`)).blob(); },
    async listAudit() {
      const [mine, bot] = await Promise.all([baseDb.listAudit().catch(() => []), api('/api/audit?limit=200').then(r => r.json()).catch(() => [])]);
      return [...mine, ...bot.map(a => ({ id: 'b' + a.id, at: Date.parse(a.ts), action: a.action, detail: a.detail || (a.photo_id ? `#${a.photo_id}` : ''), by: a.actor }))].sort((a, b) => b.at - a.at);
    },
  };
  return db;
}
