import { stage, texture, dataTexture, calm, small } from './stage.js';
import { garment } from './cloth.js';
import gsap from 'gsap';

// The fitting room: one garment you can turn by dragging.
export async function room(canvas) {
  const s = stage(canvas, { fov: 28 });
  const { scene, camera, renderer } = s;
  camera.position.z = 8;
  const seg = small() ? 80 : 130;
  const load = async (n, o) => { const [m, h] = await Promise.all([texture(`img/${n}-cut.webp`, renderer), dataTexture(`img/${n}-cut-h.png`)]); return garment(m, h, { seg, ...o }); };
  const [shirt, jacket] = await Promise.all([load('shirt', { h: 3.1, depth: 0.42, gloss: 0.22 }), load('jacket', { h: 2.5, depth: 0.42, gloss: 0.6 })]);
  const all = { shirt, jacket };
  scene.add(shirt, jacket);
  let now = 'shirt'; jacket.visible = false;

  const LIM = 0.8;
  let rot = -0.5, vel = 0, drag = null, idle = 0, sway = 0, push = 0, scale = 1;
  s.layout = () => { const v = s.view(0); scale = Math.min((v.h * 0.84) / 3.1, (v.w * 0.86) / 2.15); };
  s.update = (t, dt) => {
    idle += dt;
    if (!drag) {
      if (!calm && idle > 1.6) { const goal = Math.sin(t * 0.55) * 0.55; vel += (goal - rot) * dt * 1.6; }
      vel *= Math.exp(-dt * 2.6);
      rot += vel * dt;
    }
    if (rot > LIM) { rot = LIM; vel *= -0.3; } if (rot < -LIM) { rot = -LIM; vel *= -0.3; }
    push += (-sway * 55 - push * 4 + vel * 1.4) * dt; sway += push * dt; sway = Math.max(-0.4, Math.min(0.4, sway));
    const g = all[now];
    g.rotation.y = rot;
    g.position.y = calm ? 0 : Math.sin(t * 0.8) * 0.03;
    g.set('t', calm ? 1 : t); g.set('sway', calm ? 0 : sway);
    g.scale.setScalar(scale * (g.userData.s ?? 1));
  };
  canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, r: rot, lx: e.clientX, t: e.timeStamp }; idle = 0; vel = 0; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const d = Math.max(8, e.timeStamp - drag.t) / 1000;
    vel = Math.max(-6, Math.min(6, ((e.clientX - drag.lx) * 0.009) / d));
    drag.lx = e.clientX; drag.t = e.timeStamp;
    rot = Math.max(-LIM, Math.min(LIM, drag.r + (e.clientX - drag.x) * 0.009));
    s.dirty = true;
  });
  const end = () => { drag = null; idle = 0; };
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);

  s.nudge = (d) => { idle = 0; if (calm) rot = Math.max(-LIM, Math.min(LIM, rot + d * 0.4)); else vel += d * 2.6; s.dirty = true; };
  s.show = (k) => {
    if (k === now) return;
    const a = all[now], b = all[k];
    const swap = () => { a.visible = false; b.visible = true; now = k; rot = -0.75; vel = calm ? 0 : 3.4; idle = 0; s.dirty = true; };
    if (calm) return swap();
    gsap.killTweensOf([a.userData, b.userData]);
    gsap.to(a.userData, { s: 0.001, duration: 0.28, ease: 'power2.in', startAt: { s: 1 }, onComplete() { swap(); gsap.fromTo(b.userData, { s: 0.4 }, { s: 1, duration: 0.8, ease: 'back.out(1.6)' }); } });
  };
  s.start();
  return s;
}
