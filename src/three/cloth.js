// Fabric shaders: hanging printed cloth, padded garments made from product photos, and silk.
import { ShaderMaterial, PlaneGeometry, Mesh, Group, DoubleSide, Color, TubeGeometry, CatmullRomCurve3, Vector3, MeshStandardMaterial } from 'three';

const LIGHT = 'const vec3 L = vec3(-0.42, 0.62, 0.66);';

/* A sheet of cloth with a photo printed on it. Pinned at the top, free at the bottom. */
export function clothMaterial(map) {
  return new ShaderMaterial({
    side: DoubleSide, transparent: true,
    uniforms: { map: { value: map }, t: { value: 0 }, sway: { value: 0 }, seed: { value: Math.random() * 9 }, ratio: { value: 1 }, glow: { value: 0 } },
    vertexShader: `
      uniform float t, sway, seed; varying vec2 vUv; varying vec3 vN;
      vec3 bend(vec2 u, vec3 p) {
        float f = 1.0 - u.y;
        float e = f * f;
        p.z += sin(u.x * 9.0 + seed + sin(t * .7 + seed) * .6) * .045 * (.35 + f) + sin(u.y * 5.0 - t * 1.5 + seed) * .05 * e;
        p.x += sway * e * .75 + sin(t * .9 + seed) * .02 * e;
        p.z += abs(sway) * e * .35 + sin(u.x * 3.1 + t * 1.8) * sway * e * .25;
        p.y += sway * sway * e * .18;
        return p;
      }
      void main() {
        vUv = uv; float d = .012;
        vec3 p = bend(uv, position);
        vec3 a = bend(uv + vec2(d, 0.), position + vec3(d * 1.5, 0., 0.));
        vec3 b = bend(uv + vec2(0., d), position + vec3(0., d * 2., 0.));
        vN = normalize(normalMatrix * cross(a - p, b - p));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
      }`,
    fragmentShader: `
      uniform sampler2D map; uniform float ratio, glow; varying vec2 vUv; varying vec3 vN;
      ${LIGHT}
      void main() {
        vec2 u = vUv; // cover-fit the photo
        if (ratio > .75) u.x = .5 + (u.x - .5) * .75 / ratio; else u.y = .5 + (u.y - .5) * ratio / .75;
        vec3 n = normalize(vN); float front = gl_FrontFacing ? 1. : 0.; n *= front * 2. - 1.;
        float d = max(dot(n, normalize(L)), 0.);
        vec3 c = mix(vec3(.86), texture2D(map, u).rgb, front);
        c *= .5 + .66 * d; c += pow(d, 14.) * .1 + glow * .06;
        float hem = smoothstep(.0, .004, vUv.x) * smoothstep(.0, .004, 1. - vUv.x) * smoothstep(0., .004, vUv.y);
        gl_FragColor = vec4(c, hem);
        #include <colorspace_fragment>
      }`,
  });
}

/* A garment cut from its photo, padded out using a height map so it has real volume. */
function garmentMaterial(map, height, side, depth) {
  return new ShaderMaterial({
    transparent: true, side: DoubleSide,
    uniforms: { map: { value: map }, hm: { value: height }, t: { value: 0 }, sway: { value: 0 }, dir: { value: side }, depth: { value: depth }, spin: { value: 0 }, gloss: { value: 0.3 } },
    vertexShader: `
      uniform sampler2D hm; uniform float t, sway, dir, depth; varying vec2 vUv; varying vec3 vP;
      void main() {
        vUv = uv; vec3 p = position; float f = 1. - uv.y; float e = f * f;
        p.z += dir * max(0., texture2D(hm, uv).r - .07) * depth;
        p.x += sway * e * .7 + sin(t * .9) * .012 * e;
        p.z += sin(uv.x * 7. + t * 1.3) * .012 * e + sway * sin(uv.x * 4. + t * 2.) * e * .12;
        vec4 m = modelViewMatrix * vec4(p, 1.); vP = m.xyz; gl_Position = projectionMatrix * m;
      }`,
    fragmentShader: `
      uniform sampler2D map, hm; uniform float dir, depth, gloss; uniform mat3 normalMatrix; varying vec2 vUv; varying vec3 vP;
      ${LIGHT}
      float lum(vec2 u) { return dot(texture2D(map, u).rgb, vec3(.33)); }
      void main() {
        vec4 c = texture2D(map, vUv); if (c.a < .03) discard;
        float e = .012; vec2 g = vec2(texture2D(hm, vUv + vec2(e, 0.)).r - texture2D(hm, vUv - vec2(e, 0.)).r, texture2D(hm, vUv + vec2(0., e)).r - texture2D(hm, vUv - vec2(0., e)).r);
        float q = .003; vec2 b = vec2(lum(vUv + vec2(q, 0.)) - lum(vUv - vec2(q, 0.)), lum(vUv + vec2(0., q)) - lum(vUv - vec2(0., q)));
        vec3 n = normalize(normalMatrix * vec3(-g * depth * 14. - b * 1.6, dir));
        vec3 V = normalize(-vP); vec3 l = normalize(L); vec3 H = normalize(l + V);
        float d = max(dot(n, l), 0.);
        float s = pow(max(dot(n, H), 0.), 26.);
        float rim = pow(1. - max(dot(n, V), 0.), 3.);
        vec3 k = c.rgb * (.5 + .75 * d) + s * gloss * (.25 + c.rgb) + rim * .1;
        if (dir < 0.) k *= .45;
        gl_FragColor = vec4(k, c.a);
        #include <colorspace_fragment>
      }`,
  });
}

export function garment(map, height, { h = 2.6, depth = 0.34, gloss = 0.3, seg = 90 } = {}) {
  const w = (h * map.image.width) / map.image.height;
  const geo = new PlaneGeometry(w, h, seg, seg);
  const g = new Group();
  g.mats = [-1, 1].map((dir) => {
    const m = garmentMaterial(map, height, dir, depth);
    m.uniforms.gloss.value = gloss;
    const mesh = new Mesh(geo, m);
    mesh.renderOrder = dir;
    g.add(mesh);
    return m;
  });
  g.size = { w, h };
  g.set = (k, v) => g.mats.forEach((m) => { if (m.uniforms[k]) m.uniforms[k].value = v; });
  return g;
}

/* Rippling silk that fills the hero. */
export function silk(color) {
  return new ShaderMaterial({
    uniforms: { t: { value: 0 }, m: { value: new Vector3() }, c: { value: new Color(color) }, open: { value: 0 } },
    vertexShader: `
      uniform float t; uniform vec3 m; varying vec3 vN, vP; varying vec2 vUv;
      float wave(vec2 p) {
        vec2 o = p;
        p *= mat2(.86, .5, -.5, .86);
        float a = sin(p.x * .7 + t * .3 + sin(p.y * .5 - t * .2) * 1.7) * .5;
        float r = p.x * 1.7 + a * 3. - t * .35 + sin(p.y * .8) * .9;
        float q = sin(r); a += .5 / (1. + 3.4 * q * q);
        q = sin(r * .53 + p.y * .7 + 1.); a += .4 / (1. + 3.4 * q * q);
        a += sin(p.x * 3. + p.y * 1.4 + a * 2.) * .03;
        vec2 d = o - m.xy; a += exp(-dot(d, d) * .55) * m.z;
        return a;
      }
      void main() {
        vUv = uv; vec3 p = position; float e = .05;
        float h = wave(p.xy); p.z += h;
        vN = normalize(vec3(-(wave(position.xy + vec2(e, 0.)) - h) / e, -(wave(position.xy + vec2(0., e)) - h) / e, 1.));
        vec4 q = modelViewMatrix * vec4(p, 1.); vP = q.xyz; gl_Position = projectionMatrix * q;
      }`,
    fragmentShader: `
      uniform vec3 c; uniform float open; varying vec3 vN, vP; varying vec2 vUv;
      ${LIGHT}
      void main() {
        vec3 n = normalize(vN), v = normalize(-vP), l = normalize(L);
        float d = dot(n, l) * .5 + .5;
        float s = pow(max(dot(n, normalize(l + v)), 0.), 22.);
        float sheen = pow(1. - max(dot(n, v), 0.), 2.2);
        vec3 k = c * (.07 + 1.25 * d * d * d) + vec3(1., .2, .2) * s * .2 + c * sheen * .35;
        gl_FragColor = vec4(k * open, 1.);
        #include <colorspace_fragment>
      }`,
  });
}

/* A wire-hook hanger. The hook top sits at y = 0. */
export function hanger(width, wood = '#7a3f1c') {
  const g = new Group();
  const metal = new MeshStandardMaterial({ color: '#c9ccd2', metalness: 1, roughness: 0.28 });
  const body = new MeshStandardMaterial({ color: wood, roughness: 0.5 });
  const V = (x, y) => new Vector3(x, y, 0);
  const hook = new CatmullRomCurve3([V(-0.075, -0.06), V(-0.06, 0.005), V(0, 0.03), V(0.065, -0.01), V(0.06, -0.09), V(0, -0.15), V(0, -0.27)]);
  g.add(new Mesh(new TubeGeometry(hook, 30, 0.011, 8), metal));
  const w = width / 2;
  const bar = new CatmullRomCurve3([V(-w, -0.42), V(-w * 0.55, -0.33), V(0, -0.26), V(w * 0.55, -0.33), V(w, -0.42)]);
  g.add(new Mesh(new TubeGeometry(bar, 40, 0.03, 10), body));
  return g;
}
