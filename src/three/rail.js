import { Group, Mesh, PlaneGeometry, CylinderGeometry, MeshStandardMaterial, MeshBasicMaterial, DirectionalLight, HemisphereLight, Raycaster, Vector2, CanvasTexture } from 'three';
import { stage, texture, dataTexture, calm, small } from './stage.js';
import { clothMaterial, garment, hanger } from './cloth.js';

const GAP = 2.05, TOP = 1.62;

function shadowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, 'rgba(20,20,26,.42)'); g.addColorStop(1, 'rgba(20,20,26,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  return new CanvasTexture(c);
}

// items: [{ src, id }] or [{ cut, height, id }]
export async function rail(canvas, items, { onPick, onFocus }) {
  const s = stage(canvas, { fov: 30, env: true });
  const { scene, camera, renderer } = s;
  scene.add(new HemisphereLight('#fff', '#b9bcc4', 1.2));
  const sun = new DirectionalLight('#fff', 2); sun.position.set(-3, 5, 6); scene.add(sun);

  const line = new Group(); scene.add(line);
  const steel = new MeshStandardMaterial({ color: '#16171b', metalness: 0.8, roughness: 0.25 });
  const len = items.length * GAP + 30;
  const bar = new Mesh(new CylinderGeometry(0.035, 0.035, len, 20), steel);
  bar.rotation.z = Math.PI / 2; bar.position.set(((items.length - 1) * GAP) / 2, TOP, 0); line.add(bar);
  const ends = [-1.6, (items.length - 1) * GAP + 1.6];
  for (const x of ends) { const p = new Mesh(new CylinderGeometry(0.03, 0.03, 4.2, 16), steel); p.position.set(x, TOP - 2.1, -0.12); line.add(p); }

  const blob = new MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false });
  const seg = small() ? 22 : 34;
  const loaded = await Promise.all(items.map(async (it) => {
    if (it.cut) return Promise.all([texture(it.cut, renderer), dataTexture(it.height)]);
    return texture(it.src, renderer);
  }));

  const hung = items.map((it, i) => {
    const g = new Group(); g.position.set(i * GAP, TOP + 0.02, 0); g.userData.i = i;
    let set, hit;
    if (it.cut) {
      const [map, hm] = loaded[i];
      const own = it.cut.includes('shirt'); // this photo already contains its hanger
      const c = garment(map, hm, { h: own ? 2.75 : 1.95, depth: 0.3, gloss: own ? 0.18 : 0.5, seg: small() ? 50 : 80 });
      c.position.set(0, own ? -1.33 : -1.24, 0);
      if (!own) g.add(hanger(1.05, '#1b1c20'));
      g.add(c); set = (k, v) => c.set(k, v); hit = c.children;
    } else {
      const map = loaded[i];
      const m = clothMaterial(map); m.uniforms.ratio.value = map.image.width / map.image.height;
      const p = new Mesh(new PlaneGeometry(1.5, 2, seg, seg), m);
      p.position.y = -1.42;
      g.add(p, hanger(1.36, i % 2 ? '#1b1c20' : '#8a4a22'));
      set = (k, v) => { if (m.uniforms[k]) m.uniforms[k].value = v; }; hit = [p];
    }
    const sh = new Mesh(new PlaneGeometry(2.1, 0.7), blob);
    sh.rotation.x = -Math.PI / 2; sh.position.set(i * GAP, TOP - 3.02, 0); line.add(sh);
    hit.forEach((h) => { h.userData.i = i; });
    line.add(g);
    return { g, set, hit, turn: 0 };
  });

  let target = 0, pos = 0, sway = 0, push = 0, focus = -1, hover = -1, wide = true;
  s.layout = () => {
    wide = s.w / s.h > 1;
    camera.position.set(0, 0.2, wide ? 7.6 : 8.6);
    camera.lookAt(0, wide ? 0 : 0.25, 0);
  };
  s.update = (t, dt) => {
    const old = pos;
    pos += (target - pos) * (calm ? 1 : 1 - Math.exp(-dt * 7));
    const vel = (pos - old) / Math.max(dt, 0.001);
    // damped spring, so the clothes keep swinging after the rail stops
    push += (-sway * 60 - push * 5 + vel * 9) * dt; sway += push * dt;
    sway = Math.max(-0.75, Math.min(0.75, sway));
    line.position.x = -pos * GAP;
    const f = Math.max(0, Math.min(items.length - 1, Math.round(pos)));
    if (f !== focus) { focus = f; onFocus(items[f], f); }
    hung.forEach((h, i) => {
      const d = i - pos, near = Math.max(0, 1 - Math.abs(d));
      h.g.visible = Math.abs(d) < (wide ? 5 : 2.6);
      if (!h.g.visible) return;
      const want = (1 - near) * (d < 0 ? 0.75 : -0.75) + (i === hover ? 0.22 : 0);
      h.turn += (want - h.turn) * (calm ? 1 : 1 - Math.exp(-dt * 8));
      h.g.rotation.set(0, h.turn, calm ? 0 : sway * 0.22);
      h.g.position.z = near * 0.75;
      h.set('t', calm ? 1 : t); h.set('sway', -sway);
      h.set('glow', i === hover ? 1 : 0);
    });
  };

  const ray = new Raycaster(), v = new Vector2();
  const at = (e) => {
    const b = canvas.getBoundingClientRect();
    v.set(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2);
    ray.setFromCamera(v, camera);
    const hitList = ray.intersectObjects(hung.filter((h) => h.g.visible).flatMap((h) => h.hit), false);
    return hitList[0]?.object.userData.i ?? -1;
  };
  canvas.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { hover = at(e); canvas.style.cursor = hover >= 0 ? 'pointer' : ''; } });
  canvas.addEventListener('pointerleave', () => { hover = -1; });
  canvas.addEventListener('click', (e) => { const i = at(e); if (i >= 0) onPick(items[i]); });

  s.progress = (p) => { target = p * (items.length - 1); s.dirty = true; };
  s.start();
  return s;
}
