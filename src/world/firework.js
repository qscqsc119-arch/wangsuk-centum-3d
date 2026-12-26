// 새해 불꽃놀이 [연출]. 불씨 하나하나의 자리와 밝기는 그래픽카드가 시간으로 셈한다. 장면마다 넘기는 것은 터진 자리와 지난 시간뿐이라 가볍다. 순서는 data/newyear.js
import * as THREE from 'three';
import { LOW, rng } from './kit.js';
import { RISE, seats, shapes } from '../data/newyear.js';

const M = LOW ? 16 : 28, K = LOW ? 130 : 250, SEG = LOW ? 4 : 6, LIST = seats(M); // 한꺼번에 떠 있는 불꽃 수, 하나의 불씨 수, 꼬리 마디
const V4 = () => ({ value: Array.from({ length: M }, () => new THREE.Vector4()) });
const HEAD = `#define M ${M}
  #define STEP(q) (q > 5.5 ? ${LOW ? '2. : 3.' : '3. : 5.'})
  uniform vec4 uO[M], uQ[M], uA[M], uB[M], uL[M]; uniform vec2 uR; uniform float uPx;`;

export function buildFire() {
  const root = new THREE.Group(), r = rng(2027), u = { uO: V4(), uQ: V4(), uA: V4(), uB: V4(), uL: V4(), uR: { value: new THREE.Vector2(1, 1) }, uPx: { value: 1 }, uG: { value: null } }; // O 터진 자리와 지난 시간, Q 돌린 방향, A 색과 반지름, B 둘째 색과 모양, L 솟은 자리와 사라질 때
  const G = shapes(K), d = new Float32Array(K * 4 * 4); G.forEach((q, j) => q.forEach(([x, y], i) => d.set([x, y, 0, 1], (j * K + i) * 4))); const map = (u.uG.value = new THREE.DataTexture(d, K, 4, THREE.RGBAFormat, THREE.FloatType)); map.needsUpdate = true;

  // 불씨: 꼬리를 끄는 가는 띠. x는 꼬리를 따라 0(머리)~1, y는 띠의 양옆
  const g = new THREE.InstancedBufferGeometry(), p = [], ix = [], dir = new Float32Array(M * K * 3), id = new Float32Array(M * K * 4); for (let i = 0; i <= SEG; i++) p.push(i / SEG, -1, 0, i / SEG, 1, 0); for (let i = 0; i < SEG; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  for (let s = 0, n = 0; s < M; s++) for (let k = 0; k < K; k++, n++) { const y = 1 - (2 * (k + 0.5)) / K, a = k * 2.39996, q = Math.sqrt(1 - y * y), v = new THREE.Vector3(Math.cos(a) * q + (r() - 0.5) * 0.14, y + (r() - 0.5) * 0.14, Math.sin(a) * q + (r() - 0.5) * 0.14).normalize(); dir.set([v.x, v.y, v.z], n * 3); id.set([s, k, r(), r()], n * 4); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.setAttribute('dir', new THREE.InstancedBufferAttribute(dir, 3)); g.setAttribute('who', new THREE.InstancedBufferAttribute(id, 4)); g.instanceCount = M * K;
  const add = { transparent: true, depthWrite: false, premultipliedAlpha: true, uniforms: u }; // 반은 덧셈, 반은 덮기: 겹쳐도 하얗게 바래지 않는다
  const sparks = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...add, side: THREE.DoubleSide, vertexShader: `${HEAD} uniform sampler2D uG; attribute vec3 dir; attribute vec4 who; varying vec3 vC; varying vec2 vP; varying float vA;
    vec3 turn(vec4 q, vec3 v) { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
    void main() {
      int i = int(who.x + .5); float k = who.y, a = who.z, b = who.w, ty = uB[i].w, t = uO[i].w, L = uL[i].w, R = uA[i].w; vec3 o = uO[i].xyz, c1 = uA[i].rgb, c2 = uB[i].rgb, D = dir; bool up = t < 0.;
      gl_Position = vec4(2., 2., 2., 1.); vC = c1; vP = position.yx; vA = 0.; if (L <= 0. || (up && k > 1.5)) return;
      float drag = 2.3, tail = .4, size = .95, on = 1.;
      if (up) { tail = .5; size = 1.; vC = vec3(1., .86, .6); on = smoothstep(-${RISE.toFixed(1)}, -${(RISE - 0.2).toFixed(1)}, t) * .8; }
      else if (ty == 1.) { drag = 1.45; tail = 1.25; size = .85; R *= .8 + .3 * a; }
      else if (ty == 2.) { float w = k / ${K}. * 6.2832; D = vec3(cos(w), sin(w), (b - .5) * .06); if (a < .25) { D = dir * .34; vC = c2; } }
      else if (ty > 2.5 && ty < 6.5) { D = vec3(texelFetch(uG, ivec2(int(k + .5), int(ty - 2.5)), 0).xy, 0.); drag = 3.4; tail = .1; size = 1.5; if (mod(k, STEP(ty)) > .5) return; }
      else if (ty == 7.) { t -= b * 2.6; L = 1.7; if (t < 0.) return; float w = a * 6.2832, q = .34 * sqrt(fract(a * 91.7)); D = vec3(cos(w) * q, 1., sin(w) * q) * (.8 + .3 * fract(a * 37.3)); drag = 1.05; tail = .25; size = .6; vC = mix(c1, c2, a); }
      else if (ty == 0.) { if (a < .3) { R *= .46; vC = c2; } else R *= .95 + .1 * b; }
      else { vC = mix(c1, c2, smoothstep(.36, .5, t / L)); R *= .95 + .1 * b; }
      if (ty < 6.5 && !up) D = turn(uQ[i], D);
      vec3 q[2]; for (int j = 0; j < 2; j++) { // 꼬리의 이 마디와 조금 앞선 때의 자리
        float s = t - position.x * tail - float(j) * .03; if (up) { float h = clamp(1. + s / ${RISE.toFixed(1)}, 0., 1.); h = 1. - (1. - h) * (1. - h); q[j] = mix(uL[i].xyz, o, h) + vec3(sin(s * 23. + a * 9.), 0., cos(s * 19.)) * .22 * (1. - h) + vec3(k * .25, 0., 0.); }
        else { s = max(s, 0.); float e = 1. - exp(-drag * s); q[j] = o + D * R * e - vec3(0., 9.8 / drag * (s - e / drag), 0.); }
      }
      vec4 A = viewMatrix * vec4(q[0], 1.), B = viewMatrix * vec4(q[1], 1.); if (A.z > -2. || B.z > -2.) return; float far = -A.z; A = projectionMatrix * A; B = projectionMatrix * B;
      vec2 n = (A.xy / A.w - B.xy / B.w) * uR; float l = length(n); n = l > .01 ? n / l : vec2(0., 1.);
      float w = max(uPx * size / far, 2.1) * (1. - .7 * position.x); A.xy += (vec2(-n.y, n.x) * position.y + n * (position.x == 0. ? 1. : 0.)) * w * 2. / uR * A.w;
      if (!up) { float f = t / (L * (.8 + .2 * b)); on = (.2 + .8 * smoothstep(0., .4, t)) * (1. - smoothstep(ty == 1. ? .45 : .6, 1., f)); vC = mix(vec3(1., .95, .86), vC, smoothstep(.02, .4, t)); if (f > .4 && (ty == 1. || ty == 8. || b > .72)) on *= .3 + .9 * step(.42, fract(a * 17. + t * (5. + 4. * b))); } // 꺼질 무렵 반짝거린다
      vA = on * pow(1. - position.x, 1.4); gl_Position = A;
    }`, fragmentShader: `varying vec3 vC; varying vec2 vP; varying float vA; void main() { float x = vP.x * vP.x, a = min(1., vA) * exp(-4.2 * x); gl_FragColor = vec4(mix(vC, vec3(1.), exp(-18. * x) * .4 * vA), 1.);
    #include <colorspace_fragment>
    gl_FragColor = vec4(gl_FragColor.rgb * a, a * .55); }` })); sparks.frustumCulled = false; sparks.renderOrder = 3; root.add(sparks);

  // 터지는 순간의 빛 번짐
  const q = new THREE.InstancedBufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); q.setIndex([0, 1, 2, 0, 2, 3]); q.setAttribute('who', new THREE.InstancedBufferAttribute(new Float32Array(M).map((_, i) => i), 1)); q.instanceCount = M;
  const glow = new THREE.Mesh(q, new THREE.ShaderMaterial({ ...add, vertexShader: `${HEAD} attribute float who; varying vec3 vC; varying vec2 vP; varying vec2 vA;
    void main() { int i = int(who + .5); float t = uO[i].w, ty = uB[i].w; vP = position.xy; vC = uA[i].rgb; vA = vec2(exp(-t * 5.), exp(-t * 1.3)) * smoothstep(0., .05, t); if (uL[i].w <= 0. || t < 0. || ty == 7.) { gl_Position = vec4(2., 2., 2., 1.); return; } vec4 p = viewMatrix * vec4(uO[i].xyz, 1.); p.xy += position.xy * uA[i].w * (ty > 2.5 && ty < 6.5 ? 2.2 : 1.9); gl_Position = projectionMatrix * p; }`,
    fragmentShader: `varying vec3 vC; varying vec2 vP; varying vec2 vA; void main() { float d = length(vP); if (d > 1.) discard; float h = 1. - d; float a = h * h * h * h * .8 * vA.x + h * h * .2 * vA.y; gl_FragColor = vec4(mix(vC, vec3(1.), h * h * .5), 1.);
    #include <colorspace_fragment>
    gl_FragColor = vec4(gl_FragColor.rgb * a, a * .3); }` })); glow.frustumCulled = false; glow.renderOrder = 2; root.add(glow);

  const col = {}, C = (c) => (col[c] ||= new THREE.Color(c)), e = new THREE.Euler(), quat = new THREE.Quaternion(), tip = new THREE.Quaternion(), lit = new THREE.Color();
  return { root, tick(t, cam, w, h, px) { // t: 0시부터 지난 시간(초), px: 1m 앞의 1m가 화면에서 몇 화소인지. 지금 하늘에서 내려오는 빛의 색을 돌려준다
    for (let i = 0; i < M; i++) u.uL.value[i].w = 0; lit.setRGB(0, 0, 0); u.uR.value.set(w, h); u.uPx.value = px;
    LIST.forEach((s, n) => {
      const v = t - s.t; if (v < (s.k === 7 ? 0 : -RISE) || v > s.life) return; const { i } = s, [x, y, z] = s.p, a = C(s.c), b = C(s.d);
      if (!s.q || (v < 0 && s.k > 2 && s.k < 7)) { if (s.k > 1 && s.k < 7) { quat.copy(cam.quaternion); if (s.k === 2) quat.multiply(tip.setFromEuler(e.set(0.75 * Math.sin(n * 7), 0.75 * Math.sin(n * 4), 0))); } else quat.setFromEuler(e.set(n * 1.7, n * 2.9, n * 0.6)); s.q = quat.toArray(); } // 숫자와 하트는 터지기 전까지 보는 사람 쪽으로 돌려 둔다. 고리는 조금 비스듬히
      u.uO.value[i].set(x, y, z, v); u.uQ.value[i].fromArray(s.q); u.uA.value[i].set(a.r, a.g, a.b, s.r); u.uB.value[i].set(b.r, b.g, b.b, s.k); u.uL.value[i].set(x * 0.8, s.k === 7 ? y : 1, z * 0.96, s.life); if (v >= 0) { const f = Math.exp(-v * 2.2) * (s.k === 7 ? 0.12 : s.k === 1 ? 0.5 : 0.36); lit.r += a.r * f; lit.g += a.g * f; lit.b += a.b * f; }
    }); return lit;
  } };
}
