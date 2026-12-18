// ===== ฉากอาคาร 3 มิติ (three.js) =====
// ใช้ 2 แบบ:
//   mode 'hero'     หน้าแรก: แคมปัสหมุนช้าๆ ชั้นไล่สว่าง รูปบินเข้าชั้น
//   mode 'explorer' หน้าอาคาร/แดชบอร์ด: ชี้ชั้นเพื่อดูจำนวนรูป คลิกเพื่อเปิดรูปของชั้นนั้น
// ไม่ต้อง build: three.js อยู่ใน vendor/three และโหลดผ่าน importmap ใน index.html
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export const CAT_HEX = { IVIVA: 0x8b5cf6, Graphic: 0x14b8a6, Onsite: 0xf59e0b };
const BRAND = 0x5b7cff;

// รูปทรงตั้งต้นของอาคารที่รู้จัก (ตึกอื่นที่พบในรูปจะสร้างเป็นตึกทั่วไปให้อัตโนมัติ)
const PRESETS = {
  'O02': { label: 'O02 Tower', floors: range(1, 30), w: 9, d: 9, h: 1.05, x: 0, z: 0, crown: true },
  'ABB CUB': { label: 'ABB CUB', floors: range(1, 4), w: 20, d: 11, h: 1.7, x: -21, z: 6, roofUnits: true },
  'CI': { label: 'CI · Jet fan', floors: ['B2', 'B1', '1'], w: 14, d: 14, h: 1.5, x: 19, z: 9, jetfans: true },
};
function range(a, b) { const o = []; for (let i = a; i <= b; i++) o.push(String(i)); return o; }
export function floorKey(f) {
  const s = String(f ?? '').toUpperCase();
  if (/^B\d+$/.test(s)) return -parseInt(s.slice(1));
  if (s === 'M') return 1.5;
  if (s === 'G') return 0.5;
  const n = parseFloat(s); return isNaN(n) ? 0 : n;
}

// สุ่มแบบกำหนด seed เพื่อให้หน้าต่างเหมือนเดิมทุกครั้ง
function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

function windowTexture(seed, lit = 0.55) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 64;
  const g = c.getContext('2d'); const r = rng(seed);
  g.fillStyle = '#0a1020'; g.fillRect(0, 0, 512, 64);
  const cols = 8, cw = 512 / cols;
  for (let i = 0; i < cols; i++) {
    const on = r() < lit;
    const warm = r() < 0.72;
    g.fillStyle = on ? (warm ? '#ffd8a3' : '#cfe8ff') : '#16213a';
    g.fillRect(i * cw + 5, 8, cw - 10, 48);
    if (on) { g.fillStyle = 'rgba(255,255,255,.28)'; g.fillRect(i * cw + 5, 8, cw - 10, 7); }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4;
  return t;
}
function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'); const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.35, 'rgba(255,255,255,.35)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function webglAvailable() {
  try { const c = document.createElement('canvas'); return !!(window.WebGL2RenderingContext && c.getContext('webgl2')) || !!c.getContext('webgl'); } catch { return false; }
}

/**
 * @param {HTMLElement} el
 * @param {{mode?:'hero'|'explorer', data?:object, onFloorClick?:Function, onHover?:Function, background?:boolean}} opts
 * data = { [buildingFolder]: { [floor]: { count, cats:{IVIVA,Graphic,Onsite} } } }
 */
export function createBuildingScene(el, opts = {}) {
  const mode = opts.mode || 'hero';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!webglAvailable()) { el.classList.add('b3d-fallback'); return stub(); }

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  el.append(renderer.domElement);
  renderer.domElement.setAttribute('aria-hidden', 'true');

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x060914, mode === 'hero' ? 0.0085 : 0.007);
  const camera = new THREE.PerspectiveCamera(mode === 'hero' ? 38 : 42, 1, 0.1, 600);
  camera.position.set(52, 34, 62);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.dampingFactor = 0.06;
  controls.enablePan = false;
  controls.enableZoom = mode === 'explorer';
  controls.minDistance = 22; controls.maxDistance = 140;
  controls.maxPolarAngle = Math.PI * 0.47; controls.minPolarAngle = Math.PI * 0.12;
  controls.autoRotate = !reduce; controls.autoRotateSpeed = mode === 'hero' ? 0.55 : 0.35;
  controls.target.set(0, 12, 0);

  // ---------- แสง ----------
  scene.add(new THREE.HemisphereLight(0x9fb4ff, 0x0a0d18, 0.9));
  const sun = new THREE.DirectionalLight(0xbfd0ff, 1.4); sun.position.set(-30, 60, 40); scene.add(sun);
  const rim = new THREE.DirectionalLight(0x8b5cf6, 1.1); rim.position.set(40, 20, -50); scene.add(rim);
  const warmFill = new THREE.PointLight(0xffb366, 40, 80, 1.6); warmFill.position.set(-10, 4, 20); scene.add(warmFill);

  // ---------- พื้น ----------
  const groundMat = new THREE.MeshStandardMaterial({ color: 0x070b16, roughness: 0.55, metalness: 0.4 });
  const ground = new THREE.Mesh(new THREE.CircleGeometry(160, 64), groundMat);
  ground.rotation.x = -Math.PI / 2; scene.add(ground);
  const grid = new THREE.GridHelper(220, 88, 0x2a3a7a, 0x141c3a);
  grid.material.transparent = true; grid.material.opacity = 0.55; grid.position.y = 0.01; scene.add(grid);
  const glowTex = glowTexture();
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(110, 110), new THREE.MeshBasicMaterial({ map: glowTex, color: 0x3046c8, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
  pool.rotation.x = -Math.PI / 2; pool.position.y = 0.02; scene.add(pool);

  // ถนนเรืองแสงรอบแคมปัส
  const roadMat = new THREE.LineBasicMaterial({ color: 0x5b7cff, transparent: true, opacity: 0.5 });
  const road = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([[-36, -12], [34, -12], [34, 24], [-36, 24]].map(([x, z]) => new THREE.Vector3(x, 0.05, z))), roadMat);
  scene.add(road);

  // ฝุ่นละอองลอย
  const dustGeo = new THREE.BufferGeometry(); const N = 500; const dp = new Float32Array(N * 3); const r0 = rng(7);
  for (let i = 0; i < N; i++) { dp[i * 3] = (r0() - 0.5) * 160; dp[i * 3 + 1] = r0() * 70; dp[i * 3 + 2] = (r0() - 0.5) * 160; }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ size: 0.18, color: 0x9fb4ff, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(dust);

  // ตึกฉากหลัง (ไม่โต้ตอบ)
  const bgGroup = new THREE.Group(); scene.add(bgGroup);
  const r1 = rng(42);
  for (let i = 0; i < 26; i++) {
    const a = r1() * Math.PI * 2, dist = 105 + r1() * 70;
    const w = 5 + r1() * 8, h = 8 + r1() * 38;
    const t = windowTexture(100 + i, 0.25); t.repeat.set(Math.max(1, Math.round(w / 5)), Math.round(h / 1.2));
    const m = new THREE.MeshStandardMaterial({ color: 0x1a2238, map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.35, roughness: 0.6, metalness: 0.3 });
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, w * (0.7 + r1() * 0.6)), m);
    b.position.set(Math.cos(a) * dist, h / 2, Math.sin(a) * dist); b.rotation.y = r1() * Math.PI;
    bgGroup.add(b);
  }

  // ---------- อาคารหลัก ----------
  const buildings = []; // {id, spec, group, floors:[{key,label,group,glass,glow,edge,baseY,i,count,cats,pulse,pulseColor}]}
  const pickables = [];
  const slabMat = new THREE.MeshStandardMaterial({ color: 0x2b3550, roughness: 0.7, metalness: 0.2 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x1b2236, roughness: 0.8, metalness: 0.3 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0x0e1428, emissive: BRAND, emissiveIntensity: 1.6 });

  function makeBuilding(id, spec, idx) {
    const group = new THREE.Group(); group.position.set(spec.x, 0, spec.z); scene.add(group);
    const b = { id, spec, group, floors: [], top: 0 };
    const H = spec.h, glassH = H * 0.8, slabH = H - glassH;
    spec.floors.forEach((label, i) => {
      const fg = new THREE.Group();
      const tf = windowTexture(idx * 97 + i * 13 + 1, 0.5); tf.repeat.set(Math.max(1, Math.round(spec.w / 4.5)), 1);
      const ts = tf.clone(); ts.needsUpdate = true; ts.repeat.set(Math.max(1, Math.round(spec.d / 4.5)), 1); ts.offset.x = 0.37;
      const mk = t => new THREE.MeshStandardMaterial({ color: 0x9db0d8, map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.85, roughness: 0.25, metalness: 0.6 });
      const mf = mk(tf), ms = mk(ts);
      const glass = new THREE.Mesh(new THREE.BoxGeometry(spec.w, glassH, spec.d), [ms, ms, roofMat, roofMat, mf, mf]);
      glass.position.y = slabH + glassH / 2;
      const slab = new THREE.Mesh(new THREE.BoxGeometry(spec.w + 0.35, slabH, spec.d + 0.35), slabMat);
      slab.position.y = slabH / 2;
      const glow = new THREE.Mesh(new THREE.BoxGeometry(spec.w + 0.6, glassH + 0.12, spec.d + 0.6), new THREE.MeshBasicMaterial({ color: BRAND, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
      glow.position.y = glass.position.y;
      const edge = new THREE.LineSegments(new THREE.EdgesGeometry(glow.geometry), new THREE.LineBasicMaterial({ color: BRAND, transparent: true, opacity: 0 }));
      edge.position.y = glass.position.y;
      fg.add(slab, glass, glow, edge);
      const baseY = i * H; fg.position.y = baseY;
      group.add(fg);
      const f = { key: label, label, group: fg, glass, glow, edge, baseY, i, count: 0, cats: {}, pulse: 0, pulseColor: new THREE.Color(BRAND), mats: [mf, ms] };
      glass.userData.floor = f; glass.userData.building = b;
      pickables.push(glass);
      b.floors.push(f);
    });
    b.top = spec.floors.length * H;
    // หลังคา
    const roof = new THREE.Mesh(new THREE.BoxGeometry(spec.w + 0.5, 0.35, spec.d + 0.5), roofMat);
    roof.position.y = b.top + 0.17; group.add(roof); b.roof = roof;
    if (spec.crown) {
      const crown = new THREE.Mesh(new THREE.BoxGeometry(spec.w * 0.55, 3.2, spec.d * 0.55), roofMat); crown.position.y = b.top + 1.9; group.add(crown);
      const ring = new THREE.Mesh(new THREE.BoxGeometry(spec.w * 0.58, 0.18, spec.d * 0.58), accentMat); ring.position.y = b.top + 3.3; group.add(ring);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 6, 8), roofMat); mast.position.y = b.top + 6.5; group.add(mast);
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.25, 16, 16), new THREE.MeshBasicMaterial({ color: 0xff4d6d })); beacon.position.y = b.top + 9.6; group.add(beacon); b.beacon = beacon;
      b.extras = [crown, ring, mast, beacon];
    }
    if (spec.roofUnits) {
      b.extras = [];
      for (let k = 0; k < 6; k++) { const u = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.1, 2.2), slabMat); u.position.set(-7 + k * 2.8, b.top + 0.9, -2); group.add(u); b.extras.push(u);
        const fan = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.1, 20), accentMat); fan.position.set(u.position.x, b.top + 1.5, -2); group.add(fan); b.extras.push(fan); }
    }
    if (spec.jetfans) {
      b.extras = []; b.fans = [];
      for (let k = 0; k < 4; k++) {
        const jf = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 3.2, 20, 1, true), new THREE.MeshStandardMaterial({ color: 0x8892aa, metalness: 0.8, roughness: 0.3, side: THREE.DoubleSide }));
        jf.rotation.z = Math.PI / 2; jf.position.set(-4.5 + k * 3, b.top + 1, 2.5 - (k % 2) * 5); group.add(jf); b.extras.push(jf);
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1, 0.16), accentMat); blade.position.copy(jf.position); group.add(blade); b.extras.push(blade); b.fans.push(blade);
      }
    }
    // วงสแกนเรืองแสง
    const scanGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(spec.w + 1.6, 0.02, spec.d + 1.6));
    const scan = new THREE.LineSegments(scanGeo, new THREE.LineBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.9 }));
    group.add(scan); b.scan = scan;
    // ป้ายชื่อ HTML
    const lab = document.createElement('div'); lab.className = 'b3d-label'; lab.innerHTML = `<b>${spec.label}</b><span></span>`;
    el.append(lab); b.labelEl = lab;
    buildings.push(b);
    return b;
  }

  function specsFromData(data) {
    const ids = new Set(Object.keys(PRESETS));
    if (data) Object.keys(data).forEach(k => k && !k.startsWith('_') && ids.add(k));
    const out = []; let extra = 0;
    for (const id of ids) {
      const base = PRESETS[id] ? { ...PRESETS[id], floors: [...PRESETS[id].floors] } : null;
      const have = data?.[id] ? Object.keys(data[id]).filter(Boolean) : [];
      let spec = base;
      if (!spec) {
        const ang = 2.3 + extra * 0.9, dist = 30 + extra * 4; extra++;
        const maxF = Math.max(5, ...have.map(floorKey).filter(n => n > 0).map(Math.ceil));
        spec = { label: id, floors: range(1, Math.min(maxF, 40)), w: 8, d: 8, h: 1.05, x: Math.cos(ang) * dist, z: -Math.abs(Math.sin(ang) * dist) - 8 };
      }
      have.forEach(f => { if (!spec.floors.includes(f)) spec.floors.push(f); });
      spec.floors.sort((a, b) => floorKey(a) - floorKey(b));
      out.push([id, spec]);
    }
    return out;
  }

  function clearBuildings() {
    for (const b of buildings) { scene.remove(b.group); b.labelEl.remove(); b.group.traverse(o => { o.geometry?.dispose(); }); }
    buildings.length = 0; pickables.length = 0;
  }

  let data = opts.data || null;
  function build() {
    clearBuildings();
    specsFromData(data).forEach(([id, spec], i) => makeBuilding(id, spec, i));
    applyData();
  }
  function applyData() {
    let max = 1;
    for (const b of buildings) for (const f of b.floors) {
      const d = data?.[b.id]?.[f.key];
      f.count = d?.count || 0; f.cats = d?.cats || {};
      max = Math.max(max, f.count);
      const dom = Object.entries(f.cats).sort((a, c) => c[1] - a[1])[0]?.[0];
      f.color = new THREE.Color(dom ? CAT_HEX[dom] : BRAND);
      b.total = (b.total || 0);
    }
    for (const b of buildings) {
      b.total = b.floors.reduce((s, f) => s + f.count, 0);
      for (const f of b.floors) f.heat = f.count ? 0.25 + 0.75 * (f.count / max) : 0;
      b.labelEl.querySelector('span').textContent = data ? `${b.total.toLocaleString()} รูป` : `${b.floors.length} ชั้น`;
    }
  }
  build();

  // ---------- รูปบินเข้าชั้น (หน้าแรก) ----------
  const flyers = [];
  let flyMesh = null;
  if (mode === 'hero') {
    const COUNT = reduce ? 0 : 36;
    flyMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.1, 0.8), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false }), COUNT);
    const cats = ['IVIVA', 'Graphic', 'Onsite'];
    for (let i = 0; i < COUNT; i++) { const f = { t: Math.random(), speed: 0.18 + Math.random() * 0.2, cat: cats[i % 3] }; respawn(f, true); flyers.push(f); flyMesh.setColorAt(i, new THREE.Color(CAT_HEX[f.cat])); }
    if (COUNT) { flyMesh.instanceColor.needsUpdate = true; scene.add(flyMesh); }
  }
  function respawn(f, initial) {
    const b = buildings[Math.floor(Math.random() * buildings.length)];
    const fl = b.floors[Math.floor(Math.random() * b.floors.length)];
    f.b = b; f.fl = fl;
    const a = Math.random() * Math.PI * 2, R = 45 + Math.random() * 25;
    f.p0 = new THREE.Vector3(Math.cos(a) * R, 28 + Math.random() * 30, Math.sin(a) * R);
    f.p2 = new THREE.Vector3();
    f.p1 = new THREE.Vector3(f.p0.x * 0.4, f.p0.y + 10, f.p0.z * 0.4);
    if (!initial) f.t = 0;
  }
  const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3(), tmpP = new THREE.Vector3();

  // ---------- ชี้/คลิก ----------
  const ray = new THREE.Raycaster(); const ptr = new THREE.Vector2(); let hover = null; let downAt = null;
  function pick(ev) {
    const r = renderer.domElement.getBoundingClientRect();
    ptr.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ptr, camera);
    const hit = ray.intersectObjects(pickables, false)[0];
    return hit ? hit.object.userData : null;
  }
  function onMove(ev) {
    if (ev.pointerType === 'touch') return;
    const h = pick(ev);
    const f = h?.floor || null;
    if (f !== hover?.floor) {
      hover = h;
      renderer.domElement.style.cursor = h ? 'pointer' : '';
      opts.onHover?.(h ? { building: h.building.id, label: h.building.spec.label, floor: h.floor.key, count: h.floor.count, cats: h.floor.cats, x: ev.clientX, y: ev.clientY } : null);
    } else if (h) opts.onHover?.({ building: h.building.id, label: h.building.spec.label, floor: h.floor.key, count: h.floor.count, cats: h.floor.cats, x: ev.clientX, y: ev.clientY });
  }
  function onDown(ev) { downAt = [ev.clientX, ev.clientY]; userActive(); }
  function onUp(ev) {
    if (!downAt || Math.hypot(ev.clientX - downAt[0], ev.clientY - downAt[1]) > 6) return; downAt = null;
    const h = pick(ev); if (h) { h.floor.pulse = 1.2; h.floor.pulseColor.copy(h.floor.color || new THREE.Color(BRAND)); opts.onFloorClick?.({ building: h.building.id, floor: h.floor.key, count: h.floor.count }); }
  }
  function onLeave() { if (hover) { hover = null; opts.onHover?.(null); renderer.domElement.style.cursor = ''; } }
  renderer.domElement.addEventListener('pointermove', onMove);
  renderer.domElement.addEventListener('pointerdown', onDown);
  renderer.domElement.addEventListener('pointerup', onUp);
  renderer.domElement.addEventListener('pointerleave', onLeave);
  let idleTimer; function userActive() { controls.autoRotate = false; clearTimeout(idleTimer); if (!reduce) idleTimer = setTimeout(() => (controls.autoRotate = true), 6000); }

  // เมาส์เอียงกล้องเล็กน้อย (หน้าแรก)
  const par = { x: 0, y: 0 };
  function onParallax(ev) { par.x = (ev.clientX / innerWidth - 0.5); par.y = (ev.clientY / innerHeight - 0.5); }
  if (mode === 'hero') addEventListener('pointermove', onParallax, { passive: true });

  // ---------- ระเบิดชั้น / โฟกัส ----------
  let explode = 0, explodeTarget = 0, prevExplode = 0, focusLift = 14;
  let camAnim = null;
  function focusBuilding(id) {
    const b = buildings.find(x => x.id === id);
    const tgt = b ? new THREE.Vector3(b.spec.x, Math.min(b.top * 0.55, 22), b.spec.z) : new THREE.Vector3(0, 12, 0);
    const dist = b ? Math.max(26, b.top * 1.6 + Math.max(b.spec.w, b.spec.d) * 1.3) : 85;
    const dir = camera.position.clone().sub(controls.target).normalize();
    camAnim = { t: 0, fromT: controls.target.clone(), toT: tgt, fromP: camera.position.clone(), toP: tgt.clone().add(dir.multiplyScalar(dist)) };
    buildings.forEach(x => (x.dim = b && x !== b));
    focusLift = b ? Math.max(4, (b.floors.length - 1) * b.spec.h * 0.45) : 14;
  }

  // ---------- ลูปวาด ----------
  const clock = new THREE.Clock(); let raf = 0; let running = false; let introT = reduce ? 10 : 0;
  function resize() {
    const w = el.clientWidth || 1, h = el.clientHeight || 1;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    // หน้าแรกจอกว้าง: เลื่อนภาพอาคารไปทางขวาให้ข้อความอยู่ซ้าย
    if (mode === 'hero' && w > 1000 && opts.shift !== false) camera.setViewOffset(w, h, -w * 0.15, -h * 0.02, w, h); else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    if (mode === 'hero') camera.position.setLength(w < 700 ? 125 : 102);
  }
  resize();
  if (mode === 'hero') { camera.position.set(58, 36, 60).setLength(el.clientWidth < 700 ? 125 : 102); }
  else { camera.position.set(46, 30, 54); }

  const vec = new THREE.Vector3();
  function frame() {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.05); const t = clock.elapsedTime;
    introT += dt;
    explode += (explodeTarget - explode) * Math.min(1, dt * 4);
    // หน้าอาคาร: ตอนแยก/รวมชั้น ยกกล้องและถอยออกตามความสูงที่เพิ่มขึ้น (ไม่ฝืนการซูมของผู้ใช้)
    const dE = explode - prevExplode; prevExplode = explode;
    if (mode === 'explorer' && dE && !camAnim) {
      controls.target.y += dE * focusLift; camera.position.y += dE * focusLift;
      const off = camera.position.clone().sub(controls.target).multiplyScalar(1 + dE * 0.45);
      camera.position.copy(controls.target).add(off);
    }

    if (camAnim) {
      camAnim.t = Math.min(1, camAnim.t + dt / 1.2); const e = 1 - Math.pow(1 - camAnim.t, 3);
      controls.target.lerpVectors(camAnim.fromT, camAnim.toT, e); camera.position.lerpVectors(camAnim.fromP, camAnim.toP, e);
      if (camAnim.t >= 1) camAnim = null;
    }

    for (const b of buildings) {
      const H = b.spec.h; const n = b.floors.length;
      const gap = H * 0.9 * explode;
      for (const f of b.floors) {
        // แอนิเมชันเปิดตัว: ชั้นงอกขึ้นทีละชั้น
        const d = f.i * 0.045 + (b.spec.x ? 0.35 : 0);
        const k = Math.min(1, Math.max(0, (introT - d) / 0.5)); const ek = 1 - Math.pow(1 - k, 3);
        f.group.scale.y = Math.max(0.001, ek);
        f.group.position.y = (f.baseY + f.i * gap) * ek;
        f.group.position.x = explode * Math.sin(f.i * 0.7) * 0.25;
        // ความสว่างของชั้น
        let o = 0;
        if (mode === 'hero') {
          const wave = Math.pow(Math.max(0, Math.sin(t * 0.9 - f.i * 0.28 + b.spec.x * 0.1)), 14);
          o = wave * 0.55; f.glow.material.color.setHex(BRAND);
        } else {
          o = (f.heat || 0) * 0.42; if (f.color) f.glow.material.color.copy(f.color);
        }
        if (f.pulse > 0) { o += f.pulse * 0.6; f.glow.material.color.lerp(f.pulseColor, Math.min(1, f.pulse)); f.pulse = Math.max(0, f.pulse - dt * 1.6); }
        const isHover = hover?.floor === f;
        if (isHover) o += 0.45;
        if (b.dim) o *= 0.35;
        f.glow.material.opacity = Math.min(0.9, o);
        f.edge.material.opacity = Math.min(1, (isHover ? 1 : 0) + o * 1.2 + (mode === 'explorer' && f.count ? 0.25 : 0));
        f.edge.material.color.copy(f.glow.material.color);
        const ei = b.dim ? 0.25 : 0.85 + (isHover ? 0.6 : 0);
        f.mats[0].emissiveIntensity = f.mats[1].emissiveIntensity = ei;
      }
      const topY = (b.top + (n - 1) * gap) * Math.min(1, introT / (n * 0.045 + 0.9));
      b.roof.position.y = topY + 0.17;
      (b.extras || []).forEach(x => { x.userData.y0 ??= x.position.y - b.top; x.position.y = topY + x.userData.y0; x.visible = introT > n * 0.045 + 0.3; });
      if (b.beacon) b.beacon.material.color.setHSL(0.97, 1, 0.45 + 0.25 * Math.sin(t * 4));
      (b.fans || []).forEach((fan, k) => (fan.rotation.x = t * (8 + k)));
      // วงสแกนเลื่อนขึ้นลง
      const sp = (Math.sin(t * 0.6 + b.spec.x) * 0.5 + 0.5);
      b.scan.position.y = sp * topY; b.scan.material.opacity = (b.dim ? 0.2 : 0.75) * (0.6 + 0.4 * Math.sin(t * 3));
      b.scan.visible = mode === 'hero' || !!hover || b.total > 0;
      // ป้ายชื่อ
      vec.set(b.spec.x, topY + (b.spec.crown ? 11 : 3.2), b.spec.z).project(camera);
      const lx = (vec.x * 0.5 + 0.5) * el.clientWidth, ly = (-vec.y * 0.5 + 0.5) * el.clientHeight;
      b.labelEl.style.transform = `translate(-50%,-100%) translate(${lx}px,${ly}px)`;
      b.labelEl.style.opacity = vec.z < 1 && introT > 1.2 ? (b.dim ? 0.35 : 1) : 0;
    }

    // รูปบิน
    if (flyMesh) {
      for (let i = 0; i < flyers.length; i++) {
        const f = flyers[i]; f.t += dt * f.speed;
        f.p2.set(f.b.spec.x, f.fl.group.position.y + f.b.spec.h * 0.5, f.b.spec.z + f.b.spec.d / 2 + 0.4);
        if (f.t >= 1) { f.fl.pulse = 1; f.fl.pulseColor.setHex(CAT_HEX[f.cat]); respawn(f); }
        const u = f.t, a = (1 - u) * (1 - u), bb = 2 * (1 - u) * u, c = u * u;
        tmpP.set(a * f.p0.x + bb * f.p1.x + c * f.p2.x, a * f.p0.y + bb * f.p1.y + c * f.p2.y, a * f.p0.z + bb * f.p1.z + c * f.p2.z);
        tmpQ.copy(camera.quaternion);
        const s = introT < 1.5 ? 0.001 : Math.sin(Math.min(1, u) * Math.PI) * 0.9 + 0.1;
        tmpS.set(s, s, s);
        tmpM.compose(tmpP, tmpQ, tmpS); flyMesh.setMatrixAt(i, tmpM);
      }
      flyMesh.instanceMatrix.needsUpdate = true;
    }

    dust.rotation.y = t * 0.01;
    if (mode === 'hero' && !camAnim) controls.target.y += ((12 + explode * 17) - controls.target.y) * 0.05;
    if (mode === 'hero' && !reduce) { camera.position.y += ((38 + explode * 14 + par.y * -14) - camera.position.y) * 0.02; }
    controls.update();
    renderer.render(scene, camera);
  }
  function start() { if (running) return; running = true; clock.getDelta(); frame(); }
  function stop() { running = false; cancelAnimationFrame(raf); }

  const ro = new ResizeObserver(resize); ro.observe(el);
  const io = new IntersectionObserver(([e]) => (e.isIntersecting && !document.hidden ? start() : stop()), { threshold: 0.01 }); io.observe(el);
  const onVis = () => (document.hidden ? stop() : start()); document.addEventListener('visibilitychange', onVis);
  start();

  return {
    setData(d) { data = d; build(); },
    setExploded(on) { explodeTarget = on ? 1 : 0; },
    toggleExploded() { explodeTarget = explodeTarget ? 0 : 1; return !!explodeTarget; },
    setAutoRotate(on) { controls.autoRotate = on && !reduce; },
    focusBuilding,
    buildings: () => buildings.map(b => ({ id: b.id, label: b.spec.label, floors: b.floors.map(f => ({ key: f.key, count: f.count, cats: f.cats })), total: b.total })),
    pulseFloor(id, floor) { const b = buildings.find(x => x.id === id); const f = b?.floors.find(x => x.key === floor); if (f) { f.pulse = 1.4; f.pulseColor.copy(f.color || new THREE.Color(BRAND)); } },
    destroy() {
      stop(); ro.disconnect(); io.disconnect(); document.removeEventListener('visibilitychange', onVis);
      removeEventListener('pointermove', onParallax);
      controls.dispose(); clearBuildings();
      scene.traverse(o => { o.geometry?.dispose(); [].concat(o.material || []).forEach(m => { m.map?.dispose(); m.dispose(); }); });
      renderer.dispose(); renderer.domElement.remove();
    },
  };
}

function stub() { const n = () => {}; return { setData: n, setExploded: n, toggleExploded: () => false, setAutoRotate: n, focusBuilding: n, buildings: () => [], pulseFloor: n, destroy: n, fallback: true }; }

// รวมรูปเป็นข้อมูลชั้นของแต่ละตึก
export function photosToBuildingData(photos) {
  const out = {};
  for (const p of photos) {
    const b = p.buildingFolder; if (!b || b.startsWith('_')) continue;
    const f = String(p.floor || '').toUpperCase() || '1';
    out[b] ??= {}; out[b][f] ??= { count: 0, cats: {} };
    out[b][f].count++; out[b][f].cats[p.category] = (out[b][f].cats[p.category] || 0) + 1;
  }
  return out;
}
