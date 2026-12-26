import { Group, Mesh, PlaneGeometry, MeshBasicMaterial, MeshStandardMaterial, ExtrudeGeometry, DirectionalLight, Shape, Path, InstancedMesh, Object3D, Color, Vector2 } from 'three';
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js';
import gsap from 'gsap';
import PATHS from '../logo-paths.json';
import { stage, texture, calm, small } from './stage.js';
import { silk } from './cloth.js';

const CX = 1055, CY = 298, U = 1 / 250; // centre and scale of the A7 mark in the logo file

function extrude(name, depth, bevel) {
  const { paths } = new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${PATHS[name]}"/></svg>`);
  const g = new ExtrudeGeometry(paths[0].toShapes(), { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.6, bevelSegments: 4, curveSegments: 14 });
  g.translate(-CX, -CY, -depth / 2);
  g.scale(U, -U, U);
  // the flip above turns faces inside out, so swap their winding back
  const p = g.attributes.position.array, uv = g.attributes.uv.array;
  for (let i = 0, j = 0; i < p.length; i += 9, j += 6) {
    for (let k = 0; k < 3; k++) [p[i + 3 + k], p[i + 6 + k]] = [p[i + 6 + k], p[i + 3 + k]];
    for (let k = 0; k < 2; k++) [uv[j + 2 + k], uv[j + 4 + k]] = [uv[j + 4 + k], uv[j + 2 + k]];
  }
  g.computeVertexNormals();
  return g;
}

function buttonGeometry() {
  const s = new Shape().absarc(0, 0, 1, 0, Math.PI * 2);
  for (const [x, y] of [[0.26, 0.26], [-0.26, 0.26], [0.26, -0.26], [-0.26, -0.26]]) s.holes.push(new Path().absarc(x, y, 0.14, 0, Math.PI * 2, true));
  const g = new ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.1, bevelSegments: 4, curveSegments: 26 });
  g.center();
  return g;
}

export async function hero(canvas) {
  const s = stage(canvas, { fov: 28, env: true });
  const { scene, camera, renderer } = s;
  camera.position.z = 11;
  scene.environmentIntensity = 0.85;
  const man = await texture('img/model-1.webp', renderer);

  const cloth = silk('#c30d22');
  const back = new Mesh(new PlaneGeometry(1, 1), cloth);
  back.position.z = -2.6;
  scene.add(back);

  const sun = new DirectionalLight('#fff', 2.4); sun.position.set(-4, 6, 7); scene.add(sun);

  const rig = new Group(); scene.add(rig);
  const white = new MeshStandardMaterial({ color: '#ffffff', roughness: 0.22, metalness: 0.05 });
  const gold = new MeshStandardMaterial({ color: '#d6a950', roughness: 0.2, metalness: 1 });
  const mark = new Group(); mark.position.z = -0.9; rig.add(mark);
  const parts = ['aTop', 'aLeft', 'aRight', 'sevenTop', 'sevenLeg'].map((k) => { const m = new Mesh(extrude(k, 70, 9), white); mark.add(m); return m; });
  const swoosh = new Mesh(extrude('swoosh', 16, 6), gold);
  swoosh.position.z = 0.95; rig.add(swoosh);

  const body = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: man, transparent: true }));
  body.renderOrder = 2; scene.add(body);

  const COUNT = 16;
  const btn = new InstancedMesh(buttonGeometry(), new MeshStandardMaterial({ roughness: 0.25, metalness: 0.1 }), COUNT);
  const tones = ['#0c0c0e', '#ffffff', '#d6a950', '#0c0c0e'];
  const seeds = [...Array(COUNT)].map((_, i) => {
    btn.setColorAt(i, new Color(tones[i % 4]));
    const a = i * 2.399;
    return { x: Math.cos(a) * (0.55 + (i % 5) * 0.13), y: ((i * 0.618) % 1) * 2 - 1, z: -0.6 + (i % 4) * 0.75, r: 0.07 + (i % 3) * 0.035, p: i * 1.7 };
  });
  btn.frustumCulled = false;
  scene.add(btn);

  const st = { reveal: 0, up: 1, sweep: 0, scatter: 0, scroll: 0 };
  let base = { x: 0, y: 0, s: 1, mh: 1, my: 0 };
  s.layout = () => {
    const wide = s.w / s.h > 1.05;
    const v = s.view(0), b = s.view(-2.6);
    back.scale.set(1, 1, 1);
    back.geometry.dispose();
    const cells = small() ? 11000 : 15000, a = (b.w * 1.35) / (b.h * 1.45); // square cells keep the folds smooth on any screen shape
    back.geometry = new PlaneGeometry(b.w * 1.35, b.h * 1.45, Math.round(Math.sqrt(cells * a)), Math.round(Math.sqrt(cells / a)));
    base = wide
      ? { x: v.w * 0.19, y: v.h * 0.1, s: Math.min(v.w * 0.16, v.h * 0.32), mh: v.h * 0.86 }
      : { x: 0, y: -v.h * 0.05, s: Math.min(v.w * 0.27, v.h * 0.17), mh: Math.min(v.h * 0.6, v.w * 1.45) };
    if (!wide) { // keep the head and the letters below the headline, whatever the phone's height
      const box = canvas.closest('.hero').querySelector('.hero-text'), p = box.querySelector('p');
      const free = v.h * (1 - (box.offsetTop + p.offsetTop + p.offsetHeight + 10) / s.h);
      base.mh = Math.min(base.mh, free);
      base.y = Math.min(base.y, free - v.h / 2 - base.s * 1.24);
    }
    body.scale.set((base.mh * 786) / 1300, base.mh, 1);
    base.my = -v.h / 2 + base.mh / 2 - 0.03;
    base.v = v;
  };

  const mouse = new Vector2(), eased = new Vector2();
  if (matchMedia('(hover: hover)').matches) addEventListener('pointermove', (e) => mouse.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2), { passive: true });

  const o = new Object3D();
  s.update = (t, dt) => {
    if (!calm) eased.lerp(mouse, 1 - Math.exp(-dt * 4));
    const k = st.scroll, time = calm ? 3 : t;
    cloth.uniforms.t.value = time;
    cloth.uniforms.open.value = st.reveal;
    const b = s.view(-2.6);
    cloth.uniforms.m.value.set((eased.x * b.w) / 2, (eased.y * b.h) / 2, 0.55 * st.reveal);
    rig.scale.setScalar(base.s);
    rig.position.set(base.x + eased.x * 0.1, base.y + k * 0.9, 0);
    rig.rotation.set(-eased.y * 0.1, eased.x * 0.2 + Math.sin(time * 0.5) * 0.07 - k * 0.9, 0);
    swoosh.position.y = Math.sin(time * 0.9) * 0.03;
    body.position.set(base.x - eased.x * 0.06 + 0.05, base.my - st.up * base.mh * 1.05 - k * 0.25, 0.2 * base.s);
    for (let i = 0; i < COUNT; i++) {
      const q = seeds[i];
      o.position.set(base.x + q.x * base.s * 3.1 * st.scatter + eased.x * q.z * 0.12, base.y + (q.y * base.v.h * 0.5 + Math.sin(time * 0.5 + q.p) * 0.12) * st.scatter + k * (1.5 + q.z * 1.6), q.z * 1.4);
      o.rotation.set(time * 0.35 + q.p + k * 4, time * 0.28 + q.p * 2, 0);
      o.scale.setScalar(q.r * Math.min(1.25, base.s + 0.15) * st.scatter);
      o.updateMatrix(); btn.setMatrixAt(i, o.matrix);
    }
    btn.instanceMatrix.needsUpdate = true;
  };

  s.intro = () => {
    if (calm) { Object.assign(st, { reveal: 1, up: 0, sweep: 1, scatter: 1 }); s.dirty = true; return; }
    const from = [[-2, 4, 2], [-5, 0, -2], [0, -5, 3], [4, 3, -2], [5, -2, 2]];
    const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
    tl.to(st, { reveal: 1, duration: 1.4, ease: 'power2.out' }, 0);
    parts.forEach((m, i) => {
      tl.from(m.position, { x: from[i][0], y: from[i][1], z: from[i][2], duration: 1.7 }, 0.1 + i * 0.07);
      tl.from(m.rotation, { x: from[i][1] * 0.4, y: from[i][0] * 0.4, duration: 1.7 }, 0.1 + i * 0.07);
    });
    tl.to(st, { up: 0, duration: 1.5 }, 0.45);
    tl.from(swoosh.scale, { x: 0.001, y: 0.2, duration: 1.3, ease: 'power3.out' }, 1);
    tl.from(swoosh.position, { x: -3.4, duration: 1.3, ease: 'power3.out' }, 1);
    tl.to(st, { scatter: 1, duration: 2 }, 0.9);
  };
  s.scroll = (v) => { st.scroll = v; };
  s.start();
  document.fonts.ready.then(s.size);
  return s;
}
