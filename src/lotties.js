// All Lottie animations are authored here as standard Lottie JSON and played by lottie-web.
import lottie from 'lottie-web/build/player/lottie_light';
import PATHS from './logo-paths.json';

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- small helpers that write Lottie JSON ---------- */
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).concat(1);
const OUT = { o: { x: 0.16, y: 1 }, i: { x: 0.3, y: 1 } };
const SOFT = { o: { x: 0.45, y: 0 }, i: { x: 0.55, y: 1 } };
const still = (k) => ({ a: 0, k });
// keys: [[frame, value], ...]
const anim = (keys, e = SOFT) => ({
  a: 1,
  k: keys.map(([t, v], n) => {
    const s = Array.isArray(v) ? v : [v];
    return n === keys.length - 1 ? { t, s } : { t, s, o: { x: s.map(() => e.o.x), y: s.map(() => e.o.y) }, i: { x: s.map(() => e.i.x), y: s.map(() => e.i.y) } };
  }),
});
const prop = (v, d) => (v === undefined ? still(d) : v && v.k !== undefined ? v : still(v));
const ks = (t = {}) => ({ o: prop(t.o, 100), r: prop(t.r, 0), p: prop(t.p, [0, 0]), a: prop(t.a, [0, 0]), s: prop(t.s, [100, 100]) });
const fill = (c) => ({ ty: 'fl', c: still(hex(c)), o: still(100), r: 2 });
const line = (c, w) => ({ ty: 'st', c: still(hex(c)), o: still(100), w: still(w), lc: 2, lj: 2 });
const group = (it, t) => ({ ty: 'gr', it: [...it, { ty: 'tr', ...ks(t) }] });
const rect = (x, y, w, h, r = 0) => ({ ty: 'rc', p: still([x + w / 2, y + h / 2]), s: still([w, h]), r: still(r) });
const oval = (x, y, w, h = w) => ({ ty: 'el', p: still([x, y]), s: still([w, h]) });
const poly = (pts, c = true) => ({ ty: 'sh', ks: still({ v: pts, i: pts.map(() => [0, 0]), o: pts.map(() => [0, 0]), c }) });
const trim = (s, e) => ({ ty: 'tm', s: prop(s, 0), e: prop(e, 100), o: still(0), m: 1 });

// SVG path (absolute M / L / C only) → Lottie bezier shapes
function svg(d) {
  const out = [];
  let s = null;
  const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.6;
  const close = () => {
    if (!s) return;
    const n = s.v.length - 1;
    if (n > 0 && near(s.v[n], s.v[0])) { s.i[0] = s.i[n]; s.v.pop(); s.i.pop(); s.o.pop(); }
    out.push({ ty: 'sh', ks: still(s) });
  };
  for (const m of d.matchAll(/([MLC])([^MLC]*)/g)) {
    const n = (m[2].match(/-?[\d.]+/g) || []).map(Number);
    if (m[1] === 'M') { close(); s = { v: [[n[0], n[1]]], i: [[0, 0]], o: [[0, 0]], c: true }; continue; }
    const step = m[1] === 'C' ? 6 : 2;
    for (let k = 0; k + step <= n.length; k += step) {
      const p = s.v[s.v.length - 1];
      const e = [n[k + step - 2], n[k + step - 1]];
      if (step === 6) {
        s.o[s.o.length - 1] = [n[k] - p[0], n[k + 1] - p[1]];
        s.i.push([n[k + 2] - e[0], n[k + 3] - e[1]]);
      } else s.i.push([0, 0]);
      s.v.push(e); s.o.push([0, 0]);
    }
  }
  close();
  return out;
}

const doc = (w, h, op, layers) => ({
  v: '5.7.0', fr: 30, ip: 0, op, w, h, nm: 'a7', ddd: 0, assets: [],
  layers: layers.map((l, n) => ({ ty: 4, ind: n + 1, ip: 0, op, st: 0, sr: 1, ao: 0, bm: 0, ddd: 0, ...l, ks: ks(l.ks) })),
});

/* ---------- the A7 logo: parts fly in, swoosh sweeps, light passes over ---------- */
const GOLD = '#c5a365';
function logoData(ink) {
  const END = 210;
  const X = -400, Y = -20; // crop of the original logo canvas
  const inOut = (a, b) => anim([[0, 0], [a, 0], [b, 100], [196, 100], [208, 0]], SOFT);
  const part = (name, start, from, color = ink) => ({
    nm: name,
    shapes: [group([...svg(PATHS[name]), fill(color)])],
    ks: { o: inOut(start, start + 14), p: anim([[start, [X + from[0], Y + from[1]]], [start + 26, [X, Y]]], OUT) },
  });
  const full = { shapes: Object.keys(PATHS).map((k) => group([...svg(PATHS[k]), fill('#ffffff')])), ks: { p: [X, Y] } };
  const spark = (x, y, t, dx, dy) => ({
    shapes: [group([oval(0, 0, 9), fill(GOLD)])],
    ks: { o: anim([[t, 0], [t + 5, 100], [t + 26, 0]]), p: anim([[t, [x + X, y + Y]], [t + 26, [x + X + dx, y + Y + dy]]], OUT), s: anim([[t, [140, 140]], [t + 26, [20, 20]]]) },
  });
  const letters = 'FASHION'.split('').map((c, n) => part(c, 44 + n * 3, [0, 46]));
  return doc(1370, 660, END, [
    { ...full, td: 1 },
    { tt: 1, shapes: [group([poly([[-90, -500], [40, -500], [-120, 700], [-250, 700]]), fill('#ffffff')], { o: 80 })], ks: { p: anim([[0, [-200, 100]], [118, [-200, 100]], [172, [1800, 100]]]) } },
    ...[[1300, 262, 58, 60, -70], [1420, 268, 62, 90, -20], [1370, 265, 60, 70, 50], [1100, 300, 54, -20, -80], [900, 350, 50, -40, -60]].map((a) => spark(...a)),
    { td: 1, shapes: [group([rect(0, 0, 900, 420), fill('#ffffff')])], ks: { a: [0, 0], p: [600 + X, 200 + Y], s: anim([[30, [0, 100]], [60, [100, 100]]], SOFT) } },
    { tt: 1, shapes: [group([...svg(PATHS.swoosh), fill(GOLD)])], ks: { p: [X, Y], o: anim([[0, 100], [196, 100], [208, 0]]) } },
    part('aTop', 0, [-60, -190]),
    part('aLeft', 5, [-240, 90]),
    part('aRight', 9, [-40, 210]),
    part('sevenTop', 6, [260, -110]),
    part('sevenLeg', 12, [170, 190]),
    ...letters,
    part('lineL', 62, [170, 0], GOLD),
    part('lineR', 62, [-170, 0], GOLD),
  ]);
}

/* ---------- little scenes ---------- */
const K = '#0c0c0e', R = '#cf1126', W = '#ffffff', G = '#d9dade';
const HANGER = [poly([[100, 62], [172, 108], [28, 108]])];
const HOOK = { ty: 'sh', ks: still({ v: [[100, 62], [100, 46], [114, 32], [100, 18], [86, 30]], i: [[0, 0], [0, 6], [0, 8], [8, 0], [0, -8]], o: [[0, -6], [6, -4], [0, -8], [-8, 0], [0, 0]], c: false }) };
const TEE = poly([[70, 92], [84, 84], [100, 94], [116, 84], [130, 92], [160, 116], [146, 134], [134, 126], [134, 184], [66, 184], [66, 126], [54, 134], [40, 116]]);
const swing = (a, n = 120) => anim([[0, -a], [n / 2, a], [n, -a]]);

const scenes = {
  pick: () => doc(200, 200, 120, [
    { shapes: [group([TEE, fill(R)]), group([...HANGER, line(K, 7)]), group([HOOK, line(K, 7)])], ks: { a: [100, 18], p: [100, 18], r: swing(9) } },
    { shapes: [group([rect(10, 12, 180, 8, 4), fill(G)])] },
  ]),
  size: () => doc(200, 200, 120, [
    { shapes: [group([poly([[34, 150], [166, 150]], false), trim(0, anim([[0, 0], [44, 100], [100, 100], [118, 0]])), line(R, 9)]), group([oval(0, 0, 20), fill(R)], { p: anim([[0, [34, 150]], [44, [166, 150]], [100, [166, 150]], [118, [34, 150]]]) })] },
    ...[0, 1, 2, 3, 4, 5, 6].map((n) => ({ shapes: [group([rect(32 + n * 22, 164, 4, n % 3 ? 10 : 18, 2), fill(K)])] })),
    { shapes: [group([TEE, fill(K)])], ks: { a: [100, 134], p: [100, 80], s: anim([[0, [66, 78]], [44, [96, 82]], [100, [96, 82]], [118, [66, 78]]]) } },
  ]),
  pay: () => doc(200, 200, 120, [
    { shapes: [group([oval(0, 0, 58), fill(R)]), group([poly([[-13, 1], [-3, 11], [15, -9]], false), trim(0, anim([[52, 0], [68, 100]], OUT)), line(W, 7)])], ks: { p: [152, 142], s: anim([[0, [0, 0]], [42, [0, 0]], [56, [112, 112]], [64, [100, 100]], [108, [100, 100]], [118, [0, 0]]]) } },
    { shapes: [group([rect(-50, -8, 26, 20, 4), fill('#c5a365')]), group([rect(-50, 24, 58, 7, 3), fill('#5c5d63')]), group([rect(-70, -34, 140, 17), fill('#3a3b40')]), group([rect(-70, -48, 140, 96, 12), fill(K)])], ks: { p: anim([[0, [100, 230]], [28, [94, 98]], [106, [94, 98]], [119, [94, -80]]], SOFT), r: anim([[0, 14], [28, -6], [106, -6], [119, 8]]) } },
  ]),
  pack: () => doc(200, 200, 120, [
    { shapes: [group([rect(92, 104, 16, 74), fill('#c5a365')]), group([rect(38, 104, 124, 74, 5), fill(K)])] },
    { shapes: [group([rect(0, -9, 64, 11, 3), fill('#2b2c31')])], ks: { p: [38, 105], r: anim([[0, -125], [50, -125], [70, 0], [106, 0], [118, -125]]) } },
    { shapes: [group([rect(-64, -9, 64, 11, 3), fill('#2b2c31')])], ks: { p: [162, 105], r: anim([[0, 125], [50, 125], [70, 0], [106, 0], [118, 125]]) } },
    { shapes: [group([TEE, fill(R)])], ks: { a: [100, 134], p: anim([[0, [100, 40]], [18, [100, 46]], [46, [100, 142]], [106, [100, 142]], [107, [100, -60]], [119, [100, 40]]]), s: anim([[18, [82, 82]], [46, [58, 46]], [107, [58, 46]], [108, [82, 82]]]) } },
  ]),
  ship: () => doc(200, 200, 60, [
    ...[58, 142].map((x) => ({ shapes: [group([oval(0, 0, 10), fill(W)]), group([rect(-2, -14, 4, 28), fill('#77787e')]), group([oval(0, 0, 36), fill(K)])], ks: { p: [x, 150], r: anim([[0, 0], [60, 360]], { o: { x: 0.3, y: 0.3 }, i: { x: 0.7, y: 0.7 } }) } })),
    { shapes: [group([poly([[134, 88], [156, 88], [170, 112], [134, 112]]), fill(W)]), group([poly([[124, 76], [160, 76], [184, 114], [184, 148], [124, 148]]), fill(R)]), group([rect(20, 56, 100, 92, 6), fill(K)])], ks: { p: anim([[0, [0, 0]], [15, [0, -3]], [30, [0, 0]], [45, [0, -2]], [60, [0, 0]]]) } },
    ...[0, 1, 2].map((n) => ({ shapes: [group([rect(0, 0, 34, 5, 2), fill(G)])], ks: { p: anim([[0, [170 - n * 60, 176 + (n % 2) * 8]], [60, [110 - n * 60, 176 + (n % 2) * 8]]], { o: { x: 0.3, y: 0.3 }, i: { x: 0.7, y: 0.7 } }), o: anim([[0, 0], [15, 100], [45, 100], [60, 0]]) } })),
  ]),
  empty: () => doc(200, 200, 120, [
    { shapes: [group([...HANGER, line(K, 8)]), group([HOOK, line(K, 8)])], ks: { a: [100, 18], p: [100, 40], r: swing(13) } },
    { shapes: [group([rect(20, 32, 160, 8, 4), fill(G)])] },
  ]),
  done: () => doc(200, 200, 50, [
    { shapes: [group([poly([[62, 102], [90, 130], [142, 74]], false), trim(0, anim([[14, 0], [32, 100]], OUT)), line(W, 16)])] },
    { shapes: [group([oval(0, 0, 180), fill(R)])], ks: { p: [100, 100], s: anim([[0, [0, 0]], [14, [108, 108]], [22, [100, 100]]]) } },
  ]),
};

/* ---------- player: runs only while the element is on screen ---------- */
const seen = new IntersectionObserver((list) => list.forEach((e) => {
  const a = e.target.lottie;
  if (!a || calm) return;
  if (e.isIntersecting) a.play(); else a.pause();
}));

export function play(el, name, { loop = true } = {}) {
  el.lottie?.destroy();
  const data = name === 'logo' ? logoData(el.dataset.ink || K) : scenes[name]();
  // the player edits its data, so hand it a copy
  const a = lottie.loadAnimation({ container: el, renderer: 'svg', loop, autoplay: false, animationData: JSON.parse(JSON.stringify(data)) });
  el.lottie = a;
  if (calm) a.goToAndStop(name === 'logo' ? 110 : name === 'done' ? 49 : 48, true);
  else if (loop) seen.observe(el);
  else a.play();
  return a;
}

export const playAll = (root = document) => root.querySelectorAll('[data-lottie]').forEach((el) => { if (!el.lottie) play(el, el.dataset.lottie); });
