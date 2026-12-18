// สถานะกลางของแอป
export const S = {
  backend: null,      // { auth, db }
  user: null,
  photos: null,       // แคชรายการรูป (null = ยังไม่โหลด)
  async loadPhotos(force = false) {
    if (!S.photos || force) S.photos = await S.backend.db.listPhotos();
    return S.photos;
  },
  invalidate() { S.photos = null; },
};

export function applyTheme(pref) {
  const p = pref || localStorage.getItem('ps.theme') || 'dark';
  const dark = p === 'dark' || (p === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
}
