// 스크린골프 화면 속 코스. 땅 모양과 나무 자리는 golf.js가 정하고 여기서는 그리기만 한다. 홀 쪽이 -z, 오른쪽이 +x
import * as THREE from 'three';
import { Geo, LOW, canvas, tex, std, materials, U, FONT } from './kit.js';
import { Sky, noise } from './sky.js';
import { plant, hills } from './nature.js';
import { field, CUP } from '../golf.js';
import { SCREEN } from '../data/club.js';

const V = THREE.Vector3, FLAT = -Math.PI / 2, M = 0.75, FAR = 7; // M: 땅 그림 한 칸(m), FAR: 경계에서 몇 m까지 거리를 적어 두는지
export const FOV = 40; // 방의 큰 화면에 보이는 세로 시야각
const COLORS = ['#7a964e', '#678443', '#98b961', '#88aa55', '#a2c772', '#97be69', '#eadbb6', '#56694a']; // 러프 둘, 페어웨이 둘, 그린 둘, 모래, 물 밑
const look = (o, un, color, normal = '') => { const mt = std({ vertexColors: false, ...o }); mt.onBeforeCompile = (s) => { Object.assign(s.uniforms, un); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP, vN;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvP = position; vN = normal;`); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vP, vN; uniform sampler2D uMask, uN; uniform vec4 uBox; uniform vec3 uC[8]; uniform float uT, uGrid;').replace('#include <color_fragment>', color).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${normal}`); }; mt.customProgramCacheKey = () => color; return mt; };

// 카메라를 보는 띠: 공이 날아간 자국, 퍼팅 예상 선
export function ribbon(n, color, opacity) {
  const p = new Float32Array(n * 6), ix = [], g = new THREE.BufferGeometry(), t = new V(), v = new V(); for (let i = 1; i < n; i++) ix.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(ix);
  const o = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false, fog: false })); o.frustumCulled = false; o.visible = false; o.renderOrder = 5;
  o.trace = (pts, eye, k) => { const m = Math.min(n, pts.length), a = pts.slice(-m); o.visible = m > 1; a.forEach((q, i) => { t.subVectors(a[Math.min(i + 1, m - 1)], a[Math.max(i - 1, 0)]); v.subVectors(eye, q); const w = v.length() * k; t.cross(v).normalize().multiplyScalar(w); p.set([q.x - t.x, q.y - t.y, q.z - t.z, q.x + t.x, q.y + t.y, q.z + t.z], i * 6); }); g.setDrawRange(0, Math.max(0, m - 1) * 6); g.attributes.position.needsUpdate = true; };
  return o;
}

// 깃대 위에 띄우는 남은 거리
export function bubble() {
  const cv = canvas(256, 150, () => {}), g = cv.getContext('2d'), o = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex(cv, 1, 1, false), depthTest: false, transparent: true, fog: false, toneMapped: false, sizeAttenuation: false })); o.center.set(0.5, 0); o.renderOrder = 9; let was;
  o.say = (t) => { if (t === was) return; was = t; g.clearRect(0, 0, 256, 150); g.fillStyle = '#ffffff'; g.beginPath(); g.roundRect(6, 6, 244, 104, 26); g.moveTo(108, 108); g.lineTo(148, 108); g.lineTo(128, 140); g.fill(); g.fillStyle = '#c23a24'; g.font = `800 66px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 128, 62); o.material.map.needsUpdate = true; }; return o;
}
// 높이 격자(golf.js의 field, lawn)를 그릴 수 있는 면으로
export function terrain({ nx, nd, hs, x0, d0, cell: q }) {
  const v = new Float32Array(nx * nd * 3), n = new Float32Array(nx * nd * 3), ix = new Uint32Array((nx - 1) * (nd - 1) * 6), h = (k, j) => hs[Math.min(nd - 1, Math.max(0, j)) * nx + Math.min(nx - 1, Math.max(0, k))];
  for (let j = 0, o = 0, e = 0; j < nd; j++) for (let k = 0; k < nx; k++, o++) { const a = (h(k - 1, j) - h(k + 1, j)) / (2 * q), b = (h(k, j + 1) - h(k, j - 1)) / (2 * q), l = Math.hypot(a, 1, b); v.set([x0 + k * q, hs[o], -(d0 + j * q)], o * 3); n.set([a / l, 1 / l, b / l], o * 3); if (k < nx - 1 && j < nd - 1) { ix.set([o, o + 1, o + nx, o + 1, o + nx + 1, o + nx], e); e += 6; } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(v, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); g.setIndex(new THREE.BufferAttribute(ix, 1)); return g;
}

export class Course {
  constructor(r) {
    this.r = r; const s = (this.scene = new THREE.Scene()), keep = r.shadowMap.needsUpdate; this.sky = new Sky(s, r, true); this.sky.set('day', { az: 122, el: 38 }); this.sky.sun2.visible = false; r.shadowMap.needsUpdate = keep;
    this.cam = new THREE.PerspectiveCamera(FOV, SCREEN.w / SCREEN.h, 0.1, 1800); const W = LOW ? 832 : 1280; this.rt = new THREE.WebGLRenderTarget(W, Math.round((W * SCREEN.h) / SCREEN.w), { type: THREE.HalfFloatType, samples: LOW ? 2 : 4 });
    const u = (this.u = { uMask: { value: null }, uN: { value: noise }, uBox: { value: new THREE.Vector4() }, uC: { value: COLORS.map((c) => new THREE.Color(c)) }, uT: U.time, uGrid: { value: 0 } });
    this.grass = look({ roughness: 1, envMapIntensity: 0.25 }, u, `
      { vec2 p = vec2(vP.x, -vP.z); vec4 m = texture2D(uMask, (p - uBox.xy) / uBox.zw), w = fwidth(m) * .75 + .0015, e = smoothstep(.5 - w, .5 + w, m); // e: 페어웨이, 그린, 모래, 물
        float n1 = texture2D(uN, p * .016).r, n2 = texture2D(uN, p * .1).r, n3 = texture2D(uN, p * 1.1).r, g = (n2 - .5) * .6 + (n3 - .5) * .8;
        vec3 c = mix(uC[1], uC[0], smoothstep(.36, .62, n1)) * (1. + g * .55);
        float a = p.x * .7, b = fwidth(a) + .1; vec3 f = mix(uC[2], uC[3], smoothstep(-b, b, sin(a))) * (1. + g * .2);
        vec2 q = abs(p - vec2(0., .25)) - vec2(2.8, 3.65); float d = length(max(q, 0.)) - .6, k = fwidth(d) + .02; c = mix(c, f, max(e.r, 1. - smoothstep(-k, k, d)));
        c = mix(c, mix(uC[3], uC[5], .35) * (1. + g * .16), smoothstep(.386 - w.g, .386 + w.g, m.g)); vec2 s = vec2(p.x + p.y, p.x - p.y) * 1.6, t = fwidth(s) + .12, h = smoothstep(-t, t, sin(s)); c = mix(c, mix(uC[4], uC[5], (h.x + h.y) * .5) * (1. + g * .1), e.g);
        if (uGrid > 0. && e.g > .5) { // 퍼팅할 때 1m 눈금. 점은 내리막 쪽으로 흐른다
          vec2 l = abs(fract(p + .5) - .5), v = vec2(-vN.x, vN.z) / vN.y; float z = 0.; for (int i = 0; i < 2; i++) { float y = fract(uT * .4 + float(i) * .5); vec2 o = abs(fract(p + v * (y - .5) * 60.) - .5); z += (1. - abs(2. * y - 1.)) * max(1. - smoothstep(.03, .055, length(vec2(o.x, l.y))), 1. - smoothstep(.03, .055, length(vec2(l.x, o.y)))); }
          vec2 j = l / (fwidth(p) + .006); c = mix(c, vec3(1.), uGrid * max(.34 * (1. - min(min(j.x, j.y), 1.)), .95 * min(z, 1.)) * smoothstep(.5, .56, m.g)); }
        c *= 1. - .3 * smoothstep(.45, .5, m.b) * (1. - e.b); c = mix(c, uC[6] * (.93 + g * .3), e.b); c = mix(c, uC[7], smoothstep(.47, .53, m.a)); diffuseColor.rgb = c; }`);
    this.pond = look({ color: '#3f7f90', roughness: 0.09, envMapIntensity: 1.15 }, u, '{ if (texture2D(uMask, (vec2(vP.x, -vP.z) - uBox.xy) / uBox.zw).a < .44) discard; }', '{ vec2 q = vec2(vP.x, -vP.z) * .11; normal = normalize(normal + mat3(viewMatrix) * vec3(texture2D(uN, q + uT * .011).r + texture2D(uN, q * 2.7 - uT * .017).r - 1., 0., texture2D(uN, q.yx * 1.3 - uT * .009).r + texture2D(uN, q.yx * 2.3 + uT * .014).r - 1.) * .16); }');
    this.root = new THREE.Group(); this.far = new THREE.Group(); s.add(this.root, this.far); hills(this.far, [[720, 120, '#8fa39a', 3], [600, 64, '#8ba37f', 8]]); const base = new THREE.Mesh(new THREE.CircleGeometry(760, 48).rotateX(FLAT), new THREE.MeshStandardMaterial({ color: '#7b974e', roughness: 1, envMapIntensity: 0.25 })); base.position.y = -6; this.far.add(base);
    // 깃대와 홀컵, 거리표, 공, 티 표시
    { const g = new Geo(), O = { flat: std({ roughness: 0.6 }), dark: new THREE.MeshBasicMaterial({ color: '#1f2a24' }) }; g.cyl('flat', 0, 0, 0, 0.018, 0.014, 2.2, '#f7f6f0', 8); g.add('dark', new THREE.CircleGeometry(CUP, 28).rotateX(FLAT), 0, 0.006, 0); g.add('flat', new THREE.RingGeometry(CUP, CUP * 1.14, 28).rotateX(FLAT), 0, 0.007, 0, '#ffffff'); this.pin = g.build(O); this.cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.56, 8, 1).translate(0.43, 1.9, 0), new THREE.MeshStandardMaterial({ color: '#e2472f', roughness: 0.8, side: THREE.DoubleSide })); this.cloth.castShadow = true; this.pin.add(this.cloth);
      const t = new Geo(); for (const x of [-2.3, 2.3]) t.rbox('flat', x - 0.09, 0, -0.09, x + 0.09, 0.15, 0.09, 0.04, '#2f6fb0'); this.tee = t.build(O); s.add(this.pin, this.tee); }
    this.tag = bubble(); this.ball = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 14), new THREE.MeshBasicMaterial({ color: '#ffffff', fog: false })); this.drop = new THREE.Mesh(new THREE.CircleGeometry(1, 20).rotateX(FLAT), new THREE.MeshBasicMaterial({ color: '#16220f', transparent: true, opacity: 0.34, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 44).rotateX(FLAT), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9, depthTest: false, fog: false })); this.ring.renderOrder = 6; this.trail = ribbon(520, '#ffffff', 0.62); this.line = ribbon(90, '#ffffff', 0.95); s.add(this.tag, this.ball, this.drop, this.ring, this.trail, this.line);
  }
  at(x, d, up = 0) { return new V(x, this.F.at(x, d)[0] + up, -d); }
  load(i) {
    for (const o of [...this.root.children]) { o.geometry.dispose(); o.dispose?.(); o.removeFromParent(); } this.u.uMask.value?.dispose();
    const F = (this.F = field(i)), { nx, nd, x0, d0, cell: q } = F, land = new THREE.Mesh(terrain(F), this.grass); land.receiveShadow = true; this.root.add(land);
    // 땅 그림: 페어웨이, 그린, 모래, 물의 경계까지 거리를 한 장에 적어 두면 가까이서도 경계가 또렷하다
    const w = Math.ceil(((nx - 1) * q) / M), l = Math.ceil(((nd - 1) * q) / M), px = new Uint8Array(w * l * 4), put = (d) => Math.round(255 * Math.min(1, Math.max(0, 0.5 - d / (2 * FAR)))); for (let j = 0, o = 0; j < l; j++) for (let k = 0; k < w; k++, o += 4) { const x = x0 + (k + 0.5) * M, d = d0 + (j + 0.5) * M; px[o] = put(F.fair(x, d)); px[o + 1] = put(F.green(x, d)); px[o + 2] = put(F.sand(x, d)); px[o + 3] = put(F.water(x, d)); }
    const t = new THREE.DataTexture(px, w, l); t.magFilter = t.minFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; this.u.uMask.value = t; this.u.uBox.value.set(x0, d0, w * M, l * M);
    for (const [y, c] of F.ponds) { const a = Math.min(...c.map((p) => p[0] - p[2])) - 4, b = Math.max(...c.map((p) => p[0] + p[2])) + 4, e = Math.min(...c.map((p) => p[1] - p[2])) - 4, f = Math.max(...c.map((p) => p[1] + p[2])) + 4, o = new THREE.Mesh(new THREE.PlaneGeometry(b - a, f - e).rotateX(FLAT).translate((a + b) / 2, y, -(e + f) / 2), this.pond); o.receiveShadow = true; this.root.add(o); }
    for (const k of ['broad', 'pine', 'cone', 'white']) plant(this.root, k, F.trees.filter((p) => p[3] === k).map(([x, d, s]) => [x, -d, s, F.at(x, d)[0] - 0.12]), materials().O);
    this.pin.position.copy(this.at(...F.pin)); this.tee.position.copy(this.at(0, 0)); this.far.position.z = -F.len / 2; this.lit = null; this.tall = 1; return F;
  }
  shade(x, d) { if (this.lit && Math.hypot(this.lit[0] - x, this.lit[1] - d) < 34) return; const keep = this.r.shadowMap.needsUpdate, p = this.at(x, d); this.lit = [x, d]; this.sky.frame(this.sky.sun, p.x, p.y, p.z, 84); this.r.shadowMap.needsUpdate = keep; this.dirty = true; } // 그림자는 보고 있는 곳 둘레에만 만든다
  // full이 없으면 방의 큰 화면에, 있으면([시야각, 폭, 높이, 밀린 만큼]) 화면 가득 그린다
  draw(full) {
    const r = this.r, c = this.cam, keep = r.shadowMap.needsUpdate, v = U.veil.value, w = U.snow.value, D = c.position.distanceTo(this.pin.position), wave = this.cloth.geometry.attributes.position; for (let i = 0; i < wave.count; i++) wave.setZ(i, Math.sin(wave.getX(i) * 6 - U.time.value * 7) * 0.09 * wave.getX(i)); wave.needsUpdate = true;
    this.tag.position.copy(this.pin.position); this.tag.position.y += 2.3; this.tag.visible = D > 14; const z = full ? 0.75 : 1; this.tag.scale.set(0.108 * z, 0.0633 * z, 1); const k = Math.max(1, D / 90); this.tall += ((this.u.uGrid.value ? 0.55 : 1) - this.tall) * 0.12; this.pin.scale.set(k, Math.max(this.tall, D / 130), k); // 멀리 있는 깃대는 점처럼 사라지지 않게 키우고, 퍼팅할 때는 깃발이 화면에 들어오게 낮춘다
    if (full) { const [fov, w, h, off] = full; c.fov = fov; c.setViewOffset(w, h, ...off, w, h); } else { c.fov = FOV; c.aspect = SCREEN.w / SCREEN.h; c.clearViewOffset(); }
    U.veil.value = 6; U.snow.value = 0; r.shadowMap.needsUpdate = !!this.dirty; this.dirty = false; r.setRenderTarget(full ? null : this.rt); r.render(this.scene, c); r.setRenderTarget(null); r.shadowMap.needsUpdate = keep; U.veil.value = v; U.snow.value = w; // 스크린 속 코스에는 눈이 오지 않는다
  }
}
