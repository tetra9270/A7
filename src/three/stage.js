// Shared set-up for each 3D canvas: size, quality, and "draw only while visible".
import { WebGLRenderer, PerspectiveCamera, Scene, PMREMGenerator, SRGBColorSpace, NoToneMapping, TextureLoader } from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const small = () => innerWidth < 760;

const stages = new Set();
let last = 0;
export function tick(now) {
  const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
  last = now;
  for (const s of stages) if (s.on || s.dirty) s.draw(now / 1000, dt);
}

const loader = new TextureLoader();
export const texture = (src, r) => new Promise((ok, no) => {
  loader.setCrossOrigin('anonymous');
  loader.load(src, (t) => { t.colorSpace = SRGBColorSpace; t.anisotropy = r ? Math.min(8, r.capabilities.getMaxAnisotropy()) : 4; ok(t); }, undefined, no);
});
export const dataTexture = (src) => new Promise((ok, no) => loader.load(src, ok, undefined, no));

export function stage(canvas, { fov = 30, env = false, dpr = 1.75 } = {}) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.toneMapping = NoToneMapping;
  const scene = new Scene();
  const camera = new PerspectiveCamera(fov, 1, 0.1, 100);
  if (env) {
    const p = new PMREMGenerator(renderer);
    scene.environment = p.fromScene(new RoomEnvironment(), 0.04).texture;
    p.dispose();
  }
  const s = { renderer, scene, camera, on: false, dirty: true, w: 1, h: 1, update() {}, layout() {}, ratio: Math.min(devicePixelRatio || 1, small() ? 1.6 : dpr) };

  // If a device cannot keep up, lower the resolution step by step instead of dropping frames.
  let slow = 0, frames = 0;
  s.draw = (t, dt) => {
    s.dirty = false;
    s.update(t, dt);
    renderer.render(scene, camera);
    frames++;
    if (frames > 40) {
      slow = dt > 0.024 ? slow + 1 : Math.max(0, slow - 0.5);
      if (slow > 30 && s.ratio > 0.8) { s.ratio = Math.max(0.8, renderer.getPixelRatio() * 0.8); slow = 0; frames = 0; size(); }
    }
  };
  const size = () => {
    const b = canvas.parentElement;
    s.w = b.clientWidth || 1; s.h = b.clientHeight || 1;
    // cap the total pixels, so large screens stay as smooth as small ones
    renderer.setPixelRatio(Math.min(s.ratio, Math.sqrt(1.15e6 / (s.w * s.h))));
    renderer.setSize(s.w, s.h, false);
    camera.aspect = s.w / s.h;
    camera.updateProjectionMatrix();
    s.layout();
    s.dirty = true;
  };
  s.size = size;
  // World size of the visible area at a given z
  s.view = (z = 0) => { const h = 2 * Math.tan((camera.fov * Math.PI) / 360) * (camera.position.z - z); return { h, w: h * camera.aspect }; };
  s.start = () => {
    size();
    new ResizeObserver(size).observe(canvas.parentElement);
    new IntersectionObserver(([e]) => { s.on = e.isIntersecting; }, { rootMargin: '80px' }).observe(canvas.parentElement);
    stages.add(s);
    canvas.parentElement.classList.add('gl-on');
  };
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); s.on = false; canvas.parentElement.classList.remove('gl-on'); });
  canvas.addEventListener('webglcontextrestored', () => { canvas.parentElement.classList.add('gl-on'); s.dirty = true; });
  return s;
}
