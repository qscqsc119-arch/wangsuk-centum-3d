// 골프연습장과 퍼팅존의 방. 자리와 벽은 data/club.js, 그린의 높낮이와 컵은 golf.js, 놀이는 play/range.js
// 방의 순서, 흰 과녁 넷, 기둥, 구불구불한 그린과 빨간 깃발은 공식 안내 그림. 크기와 나머지 꾸밈은 연출
import * as THREE from 'three';
import * as C from '../data/club.js';
import { CUPS, CUP, edge, lawn } from '../golf.js';
import { U, canvas, tex } from './kit.js';
import { face } from './towers.js';
import { noise } from './sky.js';
import { bubble, ribbon, terrain } from './course.js';
import { makeActor, reach } from './actor.js';
import { ready, tone, air } from '../sound.js';

const { INTO, BAYS, TAKEN, POST, ROW, H, HEAD, BOXH } = C, PI = Math.PI, FLAT = -PI / 2, S = THREE.MathUtils.smoothstep, FRAME = '#5a5f61', DIM = '#dcdfdc', HIT = 4.57, LOOP = 8.4; // HIT, LOOP: 옆 타석 회원이 공을 맞히는 때와 한 번 치는 데 걸리는 시간(초)
export const LAMPS = [[-7.9, -22.26, 4.5, -22.14, BOXH], ...BAYS.flatMap((u) => [[u - 0.9, -24.36, u + 0.9, -24.26, BOXH], [u - 1.1, -28.5, u + 1.1, -28.42, BOXH]]), [6.2, -26.36, 12.9, -26.24, H], [6.2, -28.86, 12.9, -28.74, H]]; // 천장등 [u0, v0, u1, v1, 높이]

// 그린: 안쪽은 밝고, 테두리에 흰 줄. 퍼팅할 때는 0.5m 눈금과 내리막으로 흐르는 점을 띄운다
function lawnLook(mt, un) {
  const was = mt.onBeforeCompile; mt.customProgramCacheKey = () => 'lawn'; mt.onBeforeCompile = (s) => {
    was(s); Object.assign(s.uniforms, un); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float edge; varying vec3 vP, vN; varying float vE;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position; vN = normal; vE = edge;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vP, vN; varying float vE; uniform sampler2D uN; uniform float uT, uGrid;').replace('#include <color_fragment>', `
      { vec2 p = vec2(vP.x, -vP.z); float n = (texture2D(uN, p * .31).r - .5) * .3 + (texture2D(uN, p * 2.7).r - .5) * .42, w = fwidth(vE) + .004, in_ = 1. - smoothstep(-w, w, vE);
        vec3 c = mix(vec3(.075, .175, .075), vec3(.21, .42, .125), in_) * (1. + n); c = mix(c, vec3(.62, .78, .42), (1. - smoothstep(.022, .022 + w, abs(vE + .022))) * .9);
        if (uGrid > 0.) { vec2 g = p * 2., l = abs(fract(g + .5) - .5), v = vec2(-vN.x, vN.z) / vN.y; float z = 0.; for (int i = 0; i < 2; i++) { float y = fract(uT * .4 + float(i) * .5); vec2 o = abs(fract(g + v * (y - .5) * 16.) - .5); z += (1. - abs(2. * y - 1.)) * max(1. - smoothstep(.035, .06, length(vec2(o.x, l.y))), 1. - smoothstep(.035, .06, length(vec2(l.x, o.y)))); }
          vec2 j = l / (fwidth(g) + .006); c = mix(c, vec3(1.), uGrid * in_ * max(.2 * (1. - min(min(j.x, j.y), 1.)), .85 * min(z, 1.))); }
        diffuseColor.rgb = c; }`);
  }; return mt;
}

// t: club.js가 넘기는 도구 { g 합쳐 그릴 도형, M 재질, m 실내 재질 만들기, loc 3D 묶음, hit 충돌 상자, lay 바닥, pad, bag, sign, kit 골프채, hold 채를 손에 맞추는 함수, pill 공, space }
export function buildRange({ g, M, m, loc, hit, lay, pad, bag, sign, kit, hold, pill, space, W, Y }) {
  const far = new THREE.Group(); loc.add(far); for (const [a, b, c, d, y] of LAMPS) g.box('lampOn', a, y - 0.012, b, c, y, d, '#fff6e6', 'u');
  const floor = ([a, b, c, d], at) => { const [x, z] = C.toWorld((a + c) / 2, (b + d) / 2); space.floor(x, z, (c - a) / 2, (d - b) / 2, W.r, Y); if (at) space.surf.at(-1).at = at; };

  // ── 골프연습장: 뒤쪽 통로, 타석 줄, 그물 앞에 매단 흰 과녁 넷 ──
  lay('tile', [-8.6, -24, 5.2, -21], '#5d6366'); lay('turf', [-8.6, -30, 5.2, -24], '#3f6a3d'); lay('tile', [5.2, INTO[0], 5.4, INTO[1]], '#747a7d'); g.box('paint', -8.8, BOXH, -30.2, 5.4, BOXH + 0.1, -21, '#4a5053', 'usnew'); floor([-8.8, -30.2, 5.4, -20.9]);
  M.net = m({ map: tex(canvas(64, 64, (x) => { x.fillStyle = '#343b3e'; x.fillRect(0, 0, 64, 64); x.strokeStyle = '#68747a'; x.lineWidth = 3; x.beginPath(); for (const i of [-64, 0, 64]) { x.moveTo(i, 0); x.lineTo(i + 64, 64); x.moveTo(i + 64, 0); x.lineTo(i, 64); } x.stroke(); }), 0.2), roughness: 1 });
  face(g, 'net', 's', -29.98, -8.6, 5.2, 0, BOXH, '#ffffff'); face(g, 'net', 'e', -8.58, -30, -26.2, 0, BOXH, '#ffffff'); face(g, 'net', 'w', 5.18, -30, -26.2, 0, BOXH, '#ffffff');
  g.box('paint', 5.2, HEAD, INTO[0], 5.4, BOXH, INTO[1], '#f3f0ea', 'usnw'); face(g, 'paint', 'w', 5.2, INTO[0], INTO[1], HEAD, BOXH, '#474e52'); for (const v of [INTO[0], INTO[1] - 0.05]) g.box('gear', 5.19, 0, v, 5.41, HEAD, v + 0.05, FRAME); g.box('gear', 5.19, HEAD - 0.05, INTO[0], 5.41, HEAD, INTO[1], FRAME);
  g.box('paint', POST[0], 0, POST[1], POST[2], BOXH, POST[3], '#7d8487', 'ud'); hit(...POST, BOXH);
  for (const u of [-5.45, 1.35]) { g.box('glass', u - 0.006, 0.12, -26.25, u + 0.006, 1.02, -24.35); for (const v of [-26.27, -24.36]) g.box('gear', u - 0.02, 0, v - 0.02, u + 0.02, 1.06, v + 0.02, FRAME); g.box('gear', u - 0.02, 1.02, -26.27, u + 0.02, 1.06, -24.36, FRAME); hit(u - 0.04, -26.3, u + 0.04, -24.33, 1.06, { see: true }); } // 타석 칸막이
  for (const [a, b] of [[-7.4, -4.6], [-0.9, 1.9]]) { g.box('paint', a, 0, -21.5, b, 0.4, -21.02, '#dccfb9', 'nd'); pad(g, a - 0.02, 0.4, -21.54, b + 0.02, 0.47, -21.02, '#6d6257'); hit(a, -21.54, b, -21.02, 0.47); } bag(-8.2, -21.35, '#5f7f9e'); bag(3, -21.35, '#e0ab43'); bag(-3.4, -21.35, '#d8604d');
  const idle = tex(canvas(640, 390, (x, w, h) => { x.fillStyle = '#f7f6f2'; x.fillRect(0, 0, w, h); x.strokeStyle = '#2b3134'; x.lineWidth = 6; for (const r of [52, 94, 136, 178]) { x.beginPath(); x.arc(w / 2, h / 2, r, 0, 7); x.stroke(); } x.fillStyle = '#e2472f'; x.beginPath(); x.arc(w / 2, h / 2, 22, 0, 7); x.fill(); }), 1, 1, false);
  const bays = BAYS.map((u, i) => {
    const v = ROW.v, a = u - ROW.w / 2, c = u + ROW.w / 2, top = ROW.y + ROW.h, x = u + 1.16, see = new THREE.Mesh(new THREE.PlaneGeometry(ROW.w, ROW.h), new THREE.MeshBasicMaterial({ map: idle, color: DIM })), ball = pill.clone(); see.position.set(u, ROW.y + ROW.h / 2, ROW.back); ball.position.set(u, 0.047, v); far.add(see, ball);
    g.box('gear', a - 0.05, ROW.y - 0.05, ROW.back - 0.06, c + 0.05, top + 0.05, ROW.back - 0.004, '#23282b', 'n'); for (const q of [a + 0.25, c - 0.25]) g.cyl('gear', q, top, ROW.back - 0.03, 0.007, 0.007, BOXH - top, '#aeb6b8', 5); sign(`${i + 1}번 타석`, 0.84, 0.22, u, top + 0.22, ROW.back, 0, { bg: '#23282b' });
    g.box('turf', u - 1.32, 0, v - 0.75, u + 0.92, 0.02, v + 0.9, '#4d7a42', 'd'); g.box('turf', u - 0.3, 0.001, v - 0.6, u + 0.3, 0.026, v + 0.72, '#86b765', 'd'); for (const q of [u - 0.32, u + 0.3]) g.box('paint', q, 0.001, v - 0.62, q + 0.02, 0.024, v + 0.74, '#f4f1ea', 'd'); hit(u - 1.32, v - 0.75, u + 0.92, v + 0.9, 0.02);
    // 공 나오는 기계: 위에 공이 담겨 있고, 옆으로 낸 길을 따라 매트로 굴러 나온다
    pad(g, x - 0.17, 0, v - 0.28, x + 0.17, 0.46, v + 0.34, '#3a4246'); g.box('gear', x - 0.13, 0.46, v - 0.24, x + 0.13, 0.475, v + 0.1, '#1f2426', 'd'); for (let k = 0; k < 6; k++) g.ball('gear', x - 0.07 + (k % 3) * 0.07, 0.49, v - 0.18 + (k >> 1) * 0.09, 0.0214, 0.0214, 0.0214, '#fbfbf8', { d: 1 }); g.box('gear', u + 0.36, 0.03, v - 0.04, x - 0.17, 0.05, v + 0.04, '#8d9597', 'd'); g.cyl('gear', x, 0.46, v + 0.24, 0.014, 0.014, 0.62, '#aeb6b8', 8); g.box('gear', x - 0.13, 1.06, v + 0.22, x + 0.13, 1.24, v + 0.245, '#23282b'); g.box('lampOn', x - 0.11, 1.08, v + 0.245, x + 0.11, 1.22, v + 0.247, '#8fd0b8', 'newud'); hit(x - 0.17, v - 0.28, x + 0.17, v + 0.34, 1.24);
    return { ball, stick: hold(kit), show(t) { see.material.map = t || idle; see.material.color.set(t ? '#ffffff' : DIM); } };
  });
  // 다른 회원: 저마다의 때에 스윙한다. 채는 드라이버와 아이언
  const crew = [['senior', { top: '#8fa9b8' }], ['woman', { top: '#f4f1ea', legs: '#3f4a52', shoe: '#ffffff', hair: '#3b2f28', skirt: false }]].map(([id, look], i) => { const a = makeActor(id, look), k = kit.clone(), u = BAYS[TAKEN[i]], r = reach(a.k); a.root.traverse((o) => { o.castShadow = false; }); a.root.position.set(u - r, 0.02, ROW.v); a.root.rotation.y = PI / 2; far.add(a.root, k); hit(u - r - 0.22, ROW.v - 0.25, u - r + 0.22, ROW.v + 0.25, 1.7); return { a, u, r, i, t: 1.5 + i * 4.1, stick: hold(k), ball: bays[TAKEN[i]].ball }; });

  // ── 퍼팅존 ──
  const F = lawn(), un = { uN: { value: noise }, uT: U.time, uGrid: { value: 0 } }, geo = terrain(F), P = geo.attributes.position, e = new Float32Array(P.count); for (let i = 0; i < P.count; i++) e[i] = edge(P.getX(i), -P.getZ(i)); geo.setAttribute('edge', new THREE.BufferAttribute(e, 1)); far.add(new THREE.Mesh(geo, lawnLook(m({ vertexColors: false, roughness: 1, envMapIntensity: 0.1 }), un)));
  lay('tile', [5.4, -24.8, 8.6, -24.6], '#747a7d'); g.box('paint', 5.2, H, -30.2, 13.9, H + 0.1, -24.8, '#f8f6f2', 'usnew'); floor([5.2, -30.2, 13.9, -24.6], (x, z) => { const [u, v] = C.toLocal(x, z); return Y + (v < -24.8 ? F.at(u, -v)[0] : 0); });
  for (let u = 6.6; u < 13.6; u += 1.2) g.box('gear', u - 0.004, 0, -30, u + 0.004, H, -29.996, '#b9a988', 'n'); for (let v = -28.8; v < -25; v += 1.2) { g.box('gear', 5.4, 0, v - 0.004, 5.404, H, v + 0.004, '#b9a988', 'w'); g.box('gear', 13.696, 0, v - 0.004, 13.7, H, v + 0.004, '#b9a988', 'e'); } // 판벽 이음새
  for (const { pin: [x, d] } of CUPS) { const y = F.at(x, d)[0]; g.add('gear', new THREE.CircleGeometry(CUP, 28).rotateX(FLAT), x, y + 0.005, -d, '#131a16'); g.add('gear', new THREE.RingGeometry(CUP, CUP * 1.16, 28).rotateX(FLAT), x, y + 0.006, -d, '#fbfbf8'); g.cyl('gear', x, y, -d, 0.01, 0.008, 0.95, '#f7f6f0', 8); g.box('gear', x + 0.007, y + 0.74, -d - 0.004, x + 0.33, y + 0.945, -d + 0.004, '#e2472f'); }
  const ball = pill.clone(), drop = new THREE.Mesh(new THREE.CircleGeometry(1, 20).rotateX(FLAT), new THREE.MeshBasicMaterial({ color: '#0d160a', transparent: true, opacity: 0.34, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 })), line = ribbon(220, '#ffffff', 0.92), tag = bubble(); tag.scale.set(0.086, 0.0504, 1); far.add(ball, drop, line, tag);
  const green = { F, ball, drop, line, tag, un, loc, stick: hold(kit), rest() { const [x, d] = CUPS[0].from, y = F.at(x, d)[0]; kit.visible = line.visible = tag.visible = false; un.uGrid.value = 0; ball.visible = drop.visible = true; ball.scale.setScalar(1); ball.position.set(x, y + 0.0214, -d); drop.position.set(x, y + 0.004, -d); drop.scale.setScalar(0.03); } }; green.rest();

  sign('실내골프연습장', 1.5, 0.28, 5.42, 1.85, INTO[1] + 0.95, PI / 2); sign('퍼팅존', 0.86, 0.26, 8.58, 1.85, -24, -PI / 2); sign('골프연습장 · 퍼팅존', 1.28, 0.22, 8.76, 1.54, -15.98, 0, { size: 0.56 });
  return { bays, green, tick(dt, u, v) {
    far.visible = u > 5 || v < -21; if (!far.visible) return; for (const q of crew) {
      const was = q.t; q.t = (q.t + dt) % LOOP; const t = q.t, w = t - HIT, b = w > 0 ? 0 : t < 3.2 ? 0.012 * (1 + Math.sin(t * 2.2)) : 0.88 * S(t, 3.2, 4.05) * (1 - Math.max(0, 1 + w / 0.27) ** 1.7), f = w > 0 ? 0.94 * (1 - Math.exp(-(w + 0.05) * 7)) * (1 - S(t, 6.3, 7.3)) : 0, l = w * 46; q.stick(q.i, q.a, q.a.swing(b, f), q.u - q.r, ROW.v, PI / 2);
      q.ball.visible = w < 0 || t > 7.4 || l < 4.35; q.ball.position.set(q.u, 0.047 + (w > 0 && t < 7 ? Math.min(1.1, l * 0.25) : 0), ROW.v - (w > 0 && t < 7 ? l : 0)); if (was < HIT && w >= 0 && !kit.visible && ready()) { tone(q.i ? 1500 : 2300, 0, 0.05, 0.045, 'triangle', 800); air(0, 0.04, 0.07, 3200, 1500, 0.8); }
    }
  } };
}
