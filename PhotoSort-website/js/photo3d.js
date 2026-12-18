import * as T from 'three';

// Trace the visible facades in 300 x 226 photo coordinates. The brighter
// edges are nearer to the viewer. Soften the skyline to avoid mesh folds.
function facadeDepth() {
  const map = document.createElement('canvas');
  map.width = 300;
  map.height = 226;
  const ctx = map.getContext('2d');
  function surface(points, near, far, peak) {
    const gradient = ctx.createLinearGradient(0, 0, 300, 0);
    for (const [stop, v] of [[0, far], [peak / 300, near], [1, far]]) {
      gradient.addColorStop(stop, 'rgb(' + v + ',' + v + ',' + v + ')');
    }
    ctx.fillStyle = gradient;
    ctx.beginPath();
    for (const [x,y] of points) ctx.lineTo(x,y);
    ctx.fill();
  }
  surface([[0,165],[140,108],[170,110],[300,155],[300,226],[0,226]],90,65,145);
  surface([[229,48],[252,31],[273,43],[300,151],[230,163]],119,30,263);
  surface([[163,23],[192,5],[207,21],[251,167],[166,173]],158,36,199);
  surface([[23,179],[52,56],[85,38],[128,71],[146,165]],133,40,85);
  surface([[76,171],[91,94],[120,80],[134,86],[145,174]],182,85,118);
  surface([[0,169],[80,151],[145,133],[230,170],[300,143],[300,226],[0,226]],213,165,145);
  surface([[0,198],[300,182],[300,226],[0,226]],255,245,145);
  ctx.filter = 'blur(3px)';
  ctx.globalCompositeOperation = 'copy';
  ctx.drawImage(map, 0, 0);
  return ctx.getImageData(0,0,300,226).data;
}

export function mountPhoto(photo) {
  const hero = photo.closest('.lp-hero');
  const renderer = new T.WebGLRenderer({ antialias: true });
  const canvas = renderer.domElement;
  canvas.className = 'lp-photo';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.pointerEvents = 'none';
  const texture = new T.Texture(photo);
  texture.colorSpace = T.SRGBColorSpace;
  texture.needsUpdate = true;
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(50, 1, 0.1, 10);
  camera.position.z = 1;
  const geometry = new T.PlaneGeometry(2, 2, 299, 225);
  const material = new T.MeshBasicMaterial({ map: texture });
  const mesh = new T.Mesh(geometry, material);
  mesh.frustumCulled = false;
  scene.add(mesh);
  const depths = facadeDepth();
  const { position, uv } = geometry.attributes;
  function resize() {
    const w = photo.clientWidth, h = photo.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    renderer.setSize(w, h, false);
    camera.position.set(0, 0, 1);
    camera.clearViewOffset();
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const scale = Math.max(w / photo.naturalWidth, h / photo.naturalHeight);
    const width = photo.naturalWidth * scale;
    const height = photo.naturalHeight * scale;
    const unit = 2 * Math.tan(camera.fov * Math.PI / 360) / h;
    // Back-project each pixel at its estimated distance so the resting
    // perspective matches the original object-fit: cover composition.
    for (let i = 0; i < position.count; i++) {
      const z = depths[4*i] / 510;
      const x = uv.getX(i)*width - (width-w)*0.68 - w/2;
      const y = h/2 - (1-uv.getY(i))*height;
      const k = unit * (1-z) * 1.026;
      position.setXYZ(i, x*k, y*k, z);
    }
    position.needsUpdate = true;
    renderer.render(scene, camera);
  }
  function move(event) {
    const box = hero.getBoundingClientRect();
    const x = (event.clientX-box.left)/box.width - 0.5;
    const y = (event.clientY-box.top)/box.height - 0.5;
    camera.position.set(x*0.02*camera.aspect, -y*0.018, 1);
    // Shift the frustum to keep the distant skyline stationary.
    const span = 2 * Math.tan(camera.fov * Math.PI / 360);
    camera.setViewOffset(box.width, box.height, -camera.position.x * box.height / span,
      camera.position.y * box.height / span, box.width, box.height);
    renderer.render(scene, camera);
  }
  function reset() {
    camera.position.set(0,0,1);
    camera.clearViewOffset();
    renderer.render(scene, camera);
  }
  resize();
  photo.after(canvas);
  const observer = new ResizeObserver(resize);
  observer.observe(photo);
  hero.addEventListener('pointermove', move);
  hero.addEventListener('pointerleave', reset);
  canvas.addEventListener('webglcontextlost', () => canvas.remove());
  return () => {
    observer.disconnect();
    hero.removeEventListener('pointermove', move);
    hero.removeEventListener('pointerleave', reset);
    canvas.remove();
    geometry.dispose();
    texture.dispose();
    material.dispose();
    renderer.dispose();
  };
}

