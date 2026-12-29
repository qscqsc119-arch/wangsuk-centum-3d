// 눈 오는 날: 내리는 눈송이, 중앙 광장 트리와 눈사람 [모두 연출]. 쌓인 눈은 kit.js의 snowy, 눈 그림은 ground.js의 snowCanvas
import * as THREE from 'three';
import * as D from '../data/site.js';
import { TREE, ANGELS, GIFTS, SACKS, SNOWMAN, PLAZA, FACE } from '../data/tree.js';
import { Geo, materials, rng, U, LOW, SNOW } from './kit.js';
import { snowCanvas } from './ground.js';
import { buildTree } from './tree.js';
import { buildSanta } from './santa.js';
import { sound } from '../sound.js';

export function buildSnow(space, pines, ready) { // pines: 광장 둘레 소나무, ready: 트리 잎 그림이 다 불러와지면 부른다
  const root = new THREE.Group(), deco = new THREE.Group(), { O } = materials(), r = rng(24), [cx, cz] = TREE.c, K = D.SUNKEN; root.visible = false; root.add(deco);
  const m = new THREE.CanvasTexture(snowCanvas()); m.flipY = false; m.anisotropy = 4; U.snowT.value = m; U.pit.value.set(K.c[0], K.c[1], Math.cos(K.r), Math.sin(K.r));

  // ── 눈송이: 보는 사람 둘레의 상자 안에서만 되풀이해서 내린다 ──
  const N = LOW ? 2600 : 7000, P = new Float32Array(N * 3).map(() => r()), g0 = new THREE.BufferGeometry(); g0.setAttribute('position', new THREE.BufferAttribute(P, 3)); g0.setAttribute('seed', new THREE.BufferAttribute(new Float32Array(N).map(() => r()), 1));
  const u = { uEye: { value: new THREE.Vector3() }, uBox: { value: new THREE.Vector3() }, uPx: { value: 1 }, uC: { value: new THREE.Color('#ffffff') }, uT: U.time, uSnow: U.snow, uSnM: U.snowT, uPit: U.pit };
  const flakes = new THREE.Points(g0, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u, vertexShader: `attribute float seed; uniform vec3 uEye, uBox; uniform float uT, uPx, uSnow; varying float vA; ${SNOW}
    void main() {
      float s = fract(seed * 7.31), big = uBox.x / 30.; vec3 p = position * uBox;
      p += vec3(uT * .3 + sin(uT * (.5 + s) + seed * 40.) * .4, -uT * (.75 + .8 * s) * big, cos(uT * (.4 + s * .7) + seed * 70.) * .4);
      vec3 w = mod(p - uEye + uBox * .5, uBox) - uBox * .5 + uEye; vec4 m = snowAt(w), v = viewMatrix * vec4(w, 1.); float d = -v.z;
      vA = uSnow * max(inPit(w), step(max(m.g * 8., m.b * 102.), w.y)) * smoothstep(.4, 1.4, d) * (1. - smoothstep(.7, 1., length(w.xz - uEye.xz) / (uBox.x * .5)));
      gl_Position = vA > .01 ? projectionMatrix * v : vec4(2., 2., 2., 1.); gl_PointSize = clamp(uPx * (.026 + .044 * s * s) * big / d, 1.8, uPx * .024);
    }`, fragmentShader: `uniform vec3 uC; varying float vA; void main() { float q = length(gl_PointCoord - .5); if (q > .5) discard; gl_FragColor = vec4(uC, vA * .92 * smoothstep(.5, .2, q));
    #include <colorspace_fragment>
    }` })); flakes.frustumCulled = false; flakes.renderOrder = 8; root.add(flakes);

  // 눈사람
  const g = new Geo(), [sx, sz] = SNOWMAN; g.at(sx, 0, sz, Math.atan2(PLAZA[1] - sx, PLAZA[2] - sz), () => {
    const W = '#eef3f7', q = { d: 3 }; g.ball('leaf', 0, 0.52, 0, 0.66, 0.6, 0.64, W, q); g.ball('leaf', 0, 1.36, 0.02, 0.44, 0.42, 0.43, W, q); for (const e of [-1, 1]) { g.ball('car', e * 0.15, 1.46, 0.4, 0.04, 0.05, 0.03, '#23282b'); g.ball('rubber', e * 0.25, 1.33, 0.35, 0.06, 0.04, 0.03, '#eeb0a4'); g.add('wood', new THREE.CylinderGeometry(0.018, 0.026, 0.8, 6), e * 0.86, 0.98, 0.05, '#6f5443', { rz: -e * 0.95 }); }
    g.add('rubber', new THREE.ConeGeometry(0.05, 0.3, 10), 0, 1.36, 0.56, '#e58a3c', { rx: Math.PI / 2 }); g.add('rubber', new THREE.TorusGeometry(0.36, 0.085, 10, 26), 0, 1.05, 0.02, '#c8483a', { rx: Math.PI / 2 }); g.rbox('rubber', 0.12, 0.6, 0.42, 0.29, 1.04, 0.52, 0.03, '#c8483a'); g.cyl('rubber', 0, 1.66, 0, 0.3, 0.24, 0.34, '#3f7f66', 18); g.cyl('rubber', 0, 1.66, 0, 0.4, 0.4, 0.04, '#3f7f66', 20); for (const y of [0.52, 0.72]) g.ball('car', 0, y, 0.63 - (y - 0.5) * 0.18, 0.04, 0.04, 0.03, '#23282b');
  });
  g.build(O, { group: deco });

  // 초대형 트리(tree.js): 처음 눈을 켤 때 만든다
  const R = TREE.fence + 0.15, hit = [space.box(cx, cz, R, R, 0, 0, 14, { rad: R }), space.box(sx, sz, 0.5, 0.5, 0, 0, 1.9, { see: true }), ...ANGELS.map(([x, z]) => space.box(x, z, 0.45, 0.45, -FACE, 0, 2.6, { see: true })), ...GIFTS.map(([x, z]) => space.box(x, z, 0.75, 0.75, 0, 0, 2, { see: true }))];
  for (const [x, z, s] of SACKS) hit.push(space.box(x, z, 0.42 * s, 0.42 * s, 0, 0, 1.2, { see: true, rad: 0.42 * s }));
  let on = false, tree = null, santa = null; const show = (v) => { on = v; if (v && !tree) { tree = buildTree(u.uPx, pines, ready); santa = buildSanta(space, tree.u); hit.push(...santa.hit); deco.add(tree.root, santa.root); } santa?.reset(); deco.visible = v; for (const b of hit) b.off = !v; }; show(false);
  return {
    root, show, u, flakes, far(v) { deco.visible = on && !v; }, get items() { return [{ p: [cx, 0, cz], r: TREE.fence + 5, aim: () => [cx, 0, cz], text: '트리 불빛 바꾸기', act: () => { tree.next(); sound.bells(); } }, ...santa.items]; }, get santa() { return santa; },
    tick(dt, cam, px, drone, p, near) { // px: 1m 앞의 1m가 화면에서 몇 화소인지, p·near: 플레이어 자리와 산타가 말을 걸어도 되는지
      U.snow.value = Math.abs(on - U.snow.value) < 0.01 ? +on : U.snow.value + (on - U.snow.value) * (1 - Math.exp(-2.6 * dt)); root.visible = U.snow.value > 0; if (!root.visible) return;
      const k = drone ? 4 : 1, n = U.night.value; u.uEye.value.copy(cam.position); u.uBox.value.set(30 * k, 20 * k, 30 * k); u.uPx.value = px; u.uC.value.setRGB(1 - 0.5 * n, 1 - 0.44 * n, 1 - 0.32 * n); tree?.tick(n); if (on) santa.tick(dt, p, near, cam);
    },
  };
}
