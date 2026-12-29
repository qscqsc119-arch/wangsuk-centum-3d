// 트리 둘레에서 입주민을 맞는 미니 산타와 루돌프, 썰매 [모두 연출]. 자리와 인사말은 data/tree.js
// 같은 부위는 여럿을 한 번에 그린다(InstancedMesh). 보이지 않는 관절을 움직이고 그 자리만 옮겨 적으니 산타가 여럿이어도 가볍다
import * as THREE from 'three';
import { TREE as T, WAY, RING, HELLO, POP, SNOWMAN, DANCE, SAY, PLAZA } from '../data/tree.js';
import { Geo, std, basic, tex, canvas, label, U, LOW, FONT } from './kit.js';
import { gift, loft, lit, glowMap, WRAP } from './tree.js';
import { sound } from '../sound.js';

const P = Math.PI, PI2 = P * 2, { sin, cos, abs, max, min, hypot, atan2, exp } = Math, S = THREE.MathUtils.smoothstep, V3 = THREE.Vector3, HI = { d: LOW ? 2 : 3 }, LO = { d: LOW ? 1 : 2 };
const RED = '#cf2630', FUR = '#f7f4ee', SKIN = '#f8d3b6', INK = '#2b2422', LEAF = '#2f7d55', GOLD = '#e3ae32', COAT = '#b27843', CREAM = '#efd9b8', SIZE = 1.15;
const rod = (g, a, b, r, col) => { const p = new V3(...a), q = new V3(...b), l = p.distanceTo(q); g.add('a', new THREE.CapsuleGeometry(r, l, 3, 8).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), q.clone().sub(p).normalize())).translate((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2), 0, 0, 0, col); };

// ── 부위 모양과 관절. 모두 +z를 보고 선다. 관절: [이름, 모양, 붙는 곳, 자리] ──
const SANTA = {
  torso(g) { // 축은 엉덩이
    g.ball('a', 0, 0.17, 0, 0.2, 0.21, 0.19, RED, HI); g.add('a', new THREE.TorusGeometry(0.18, 0.036, 8, 24), 0, 0.045, 0, FUR, { rx: P / 2, sy: 0.95 }); g.ball('a', 0, 0.285, 0.13, 0.032, 0.08, 0.034, FUR, LO);
    g.add('a', new THREE.CylinderGeometry(0.207, 0.207, 0.046, 26, 1, true), 0, 0.165, 0, INK, { sz: 0.95 }); g.rbox('a', -0.038, 0.133, 0.188, 0.038, 0.197, 0.208, 0.008, GOLD); g.rbox('a', -0.02, 0.149, 0.2, 0.02, 0.181, 0.213, 0.004, INK);
  },
  leg(g) { g.cyl('a', 0, -0.11, 0, 0.06, 0.07, 0.13, RED, 12); g.cyl('a', 0, -0.14, 0, 0.062, 0.06, 0.07, INK, 12); g.ball('a', 0, -0.11, 0.035, 0.062, 0.042, 0.09, INK, LO); },
  arm(g) { g.add('a', new THREE.CapsuleGeometry(0.054, 0.1, 5, 12), 0, -0.07, 0, RED); g.add('a', new THREE.TorusGeometry(0.048, 0.025, 7, 16), 0, -0.145, 0, FUR, { rx: P / 2 }); g.ball('a', 0, -0.203, 0.004, 0.052, 0.058, 0.048, LEAF, LO); g.ball('a', 0, -0.187, 0.047, 0.02, 0.03, 0.022, LEAF, LO); },
  head(g) { // 축은 목, 머리 가운데는 0.17 위
    g.ball('a', 0, 0.17, 0, 0.205, 0.2, 0.195, SKIN, HI); g.ball('a', 0, 0.14, -0.05, 0.21, 0.185, 0.172, FUR, HI); g.ball('a', 0, 0.148, 0.2, 0.037, 0.033, 0.031, '#f0a58d', LO); g.ball('a', 0, 0.068, 0.2, 0.03, 0.02, 0.014, '#b5483f', LO);
    for (const s of [-1, 1]) { g.ball('a', s * 0.12, 0.122, 0.143, 0.042, 0.034, 0.028, '#f3a08e', LO); g.ball('a', s * 0.053, 0.099, 0.189, 0.063, 0.027, 0.033, FUR, { ...LO, rz: -s * 0.3 }); g.ball('a', s * 0.158, 0.115, 0.055, 0.058, 0.1, 0.085, FUR, LO); g.ball('a', s * 0.08, 0.236, 0.176, 0.036, 0.012, 0.014, FUR, { ...LO, rz: -s * 0.25 }); }
    g.ball('a', 0, 0.03, 0.085, 0.172, 0.12, 0.122, FUR, HI); g.ball('a', 0, -0.055, 0.115, 0.1, 0.085, 0.08, FUR, LO); // 수염
    g.add('a', new THREE.TorusGeometry(0.182, 0.043, 9, 26), 0, 0.283, -0.012, FUR, { rx: P / 2 - 0.12 }); g.add('a', new THREE.SphereGeometry(0.19, 22, 9, 0, 6.3, 0, P / 2), 0, 0.28, -0.014, RED, { rx: -0.12, sy: 0.72 });
  },
  eyes(g) { for (const s of [-1, 1]) { g.ball('a', s * 0.08, 0, 0.183, 0.023, 0.033, 0.014, INK, LO); g.ball('a', s * 0.08 + 0.008, 0.013, 0.195, 0.0075, 0.009, 0.005, '#ffffff', { d: 1 }); } },
  tip(g) { // 모자 끝: 옆으로 휘며 가늘어진다
    const c = [0, -0.07], R = []; [[0, 0.166], [0.22, 0.128], [0.75, 0.09], [1.35, 0.055], [1.8, 0.026]].forEach(([a, r], j) => { if (j) { c[0] += 0.088 * sin(a - 0.25); c[1] += 0.088 * cos(a - 0.25); } R.push(Array.from({ length: 17 }, (_, i) => { const f = (i / 16) * PI2; return [c[0] + r * cos(f) * cos(a), c[1] - r * cos(f) * sin(a), -r * sin(f)]; })); });
    g.add('a', loft(R), 0, 0, 0, RED); g.ball('a', c[0] + 0.03, c[1] - 0.02, 0, 0.056, 0.056, 0.056, FUR, LO);
  },
};
const SJ = [['torso', 'torso', 0, [0, 0.15, 0]], ['legL', 'leg', 0, [-0.078, 0.15, 0]], ['legR', 'leg', 0, [0.078, 0.15, 0]], ['armL', 'arm', 'torso', [-0.172, 0.275, 0]], ['armR', 'arm', 'torso', [0.172, 0.275, 0]], ['head', 'head', 'torso', [0, 0.345, 0]], ['eyes', 'eyes', 'head', [0, 0.182, 0]], ['tip', 'tip', 'head', [0, 0.41, -0.03]]];
const DEER = {
  torso(g) { // 축은 몸통 가운데
    g.ball('a', 0, 0, 0, 0.15, 0.155, 0.26, COAT, HI); g.ball('a', 0, -0.035, 0.005, 0.127, 0.126, 0.215, CREAM, HI); g.add('a', new THREE.CapsuleGeometry(0.082, 0.17, 5, 14), 0, 0.15, 0.235, COAT, { rx: 0.42 }); g.ball('a', 0, 0.07, 0.275, 0.07, 0.1, 0.06, CREAM, LO);
    g.add('a', new THREE.TorusGeometry(0.09, 0.03, 8, 20), 0, 0.15, 0.236, RED, { rx: P / 2 + 0.42 }); g.ball('a', 0, 0.095, 0.343, 0.033, 0.033, 0.033, GOLD, LO); g.add('a', new THREE.TorusGeometry(0.157, 0.015, 6, 26), 0, 0, 0.02, RED); for (const s of [-1, 1]) g.ball('a', s * 0.155, 0.045, 0.02, 0.024, 0.024, 0.024, GOLD, LO);
  },
  leg(g) { g.add('a', new THREE.CapsuleGeometry(0.036, 0.24, 4, 10), 0, -0.15, 0, COAT); g.cyl('a', 0, -0.36, 0, 0.043, 0.037, 0.08, INK, 10); },
  head(g) {
    g.ball('a', 0, 0.05, 0.02, 0.115, 0.11, 0.12, COAT, HI); g.ball('a', 0, 0.006, 0.125, 0.077, 0.064, 0.09, CREAM, HI); g.ball('a', 0, -0.03, 0.19, 0.03, 0.01, 0.014, '#8c4a3c', LO);
    for (const s of [-1, 1]) {
      g.ball('a', s * 0.132, 0.098, -0.02, 0.062, 0.028, 0.038, COAT, { ...LO, rz: s * 0.4 }); g.ball('a', s * 0.135, 0.1, 0.004, 0.044, 0.016, 0.022, '#eeb9a6', { ...LO, rz: s * 0.4 }); g.ball('a', s * 0.088, 0.03, 0.098, 0.028, 0.02, 0.02, '#eb9f88', LO);
      const h = (x, y, z) => [s * x, y, z], B = '#7a5433'; rod(g, h(0.04, 0.14, 0), h(0.1, 0.26, -0.02), 0.015, B); rod(g, h(0.1, 0.26, -0.02), h(0.125, 0.38, 0.01), 0.013, B); rod(g, h(0.095, 0.25, -0.018), h(0.195, 0.31, 0.03), 0.012, B); rod(g, h(0.112, 0.32, -0.005), h(0.055, 0.385, 0.04), 0.011, B);
      for (const [q, c] of [[h(0.125, 0.4, 0.01), '#ffcf4a'], [h(0.205, 0.32, 0.035), s > 0 ? '#ef4136' : '#43b36b'], [h(0.05, 0.4, 0.045), s > 0 ? '#5aa9f0' : '#ef4136']]) g.ball('a', ...q, 0.022, 0.022, 0.022, c, LO); // 뿔에 단 알전구
    }
  },
  eyes(g) { for (const s of [-1, 1]) { g.ball('a', s * 0.066, 0, 0.108, 0.023, 0.034, 0.017, INK, LO); g.ball('a', s * 0.066 + 0.008, 0.013, 0.123, 0.0075, 0.0095, 0.005, '#ffffff', { d: 1 }); } },
  nose(g) { g.ball('nose', 0, 0, 0, 0.04, 0.036, 0.034, '#ff2a1c', LO); },
  tail(g) { g.ball('a', 0, 0.03, -0.02, 0.042, 0.062, 0.042, '#fbf6ec', LO); },
};
const DJ = [['torso', 'torso', 0, [0, 0.42, 0]], ['legL', 'leg', 0, [-0.082, 0.36, 0.15]], ['legR', 'leg', 0, [0.082, 0.36, 0.15]], ['backL', 'leg', 0, [-0.082, 0.36, -0.15]], ['backR', 'leg', 0, [0.082, 0.36, -0.15]], ['head', 'head', 'torso', [0, 0.27, 0.285]], ['eyes', 'eyes', 'head', [0, 0.075, 0]], ['nose', 'nose', 'head', [0, 0.04, 0.212]], ['tail', 'tail', 'torso', [0, 0.06, -0.245]]];

export function troupe(shapes, kinds, mats, root, area) { // 인형 여럿(kinds: 인형마다의 관절 목록). 부위마다 그리기 한 번. 설날의 양들(seol.js)도 쓴다
  const mesh = {}, next = {}; for (const k in shapes) { const g = new Geo(); shapes[k](g); const [key] = g.parts.keys(), o = (mesh[k] = new THREE.InstancedMesh(g.geo(key), mats[key], kinds.flat().filter((j) => j[1] === k).length)); o.boundingSphere = area; o.receiveShadow = key === 'a'; o.name = 'crew'; next[k] = 0; root.add(o); }
  const dolls = kinds.map((joints, i) => {
    const d = { root: new THREE.Object3D(), all: [], k: (i * 0.37 + 0.13) % 1 }; d.root.scale.setScalar(SIZE); for (const [name, k, up, p] of joints) { const o = (d[name] = new THREE.Object3D()); o.position.set(...p); (up ? d[up] : d.root).add(o); d.all.push([o, o.position.clone(), mesh[k], next[k]++]); }
    d.rest = () => { for (const [o, p] of d.all) { o.position.copy(p); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); } }; return d;
  });
  return { dolls, write() { for (const d of dolls) { d.root.updateWorldMatrix(true, true); for (const [o, , m, i] of d.all) m.setMatrixAt(i, o.matrixWorld); } for (const k in mesh) mesh[k].instanceMatrix.needsUpdate = true; } };
}

// ── 썰매: +z가 앞, +x가 바깥쪽 ──
function sleigh(g) {
  const c = (pts) => new THREE.CatmullRomCurve3(pts.map(([z, y]) => new V3(z, y, 0))), out = c([[-0.93, 1.1], [-0.98, 0.9], [-0.9, 0.6], [-0.68, 0.38], [-0.2, 0.3], [0.38, 0.3], [0.74, 0.44], [0.92, 0.7], [1, 0.98], [0.92, 1.1], [0.82, 1.03]]).getPoints(40), top = c([[0.82, 1.03], [0.8, 0.86], [0.66, 0.71], [0.42, 0.63], [0.08, 0.62], [-0.28, 0.7], [-0.58, 0.88], [-0.78, 1.05], [-0.93, 1.1]]).getPoints(28), side = [...out, ...top.slice(1, -1)], turn = (q) => q.rotateY(-P / 2);
  const ext = (pts, w) => new THREE.ExtrudeGeometry(new THREE.Shape(pts.map((v) => new THREE.Vector2(v.x, v.y))), { depth: w, bevelEnabled: false }).translate(0, 0, -w / 2); // (z, y) 그림을 폭 w로 민다
  for (const s of [-1, 1]) { g.add('a', turn(ext(side, 0.05)), s * 0.38, 0, 0, RED); g.add('a', turn(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(side.filter((_, i) => i % 2 === 0), true), 90, 0.02, 6, true)), s * 0.41, 0, 0, GOLD); }
  const inner = out.map((v, i) => { const a = out[max(0, i - 1)], b = out[min(out.length - 1, i + 1)], l = hypot(b.x - a.x, b.y - a.y); return new V3(v.x - ((b.y - a.y) / l) * 0.04, v.y + ((b.x - a.x) / l) * 0.04, 0); }); g.add('a', turn(ext([...out, ...inner.reverse()], 0.74)), 0, 0, 0, '#a81c26'); // 앞뒤로 말린 바닥
  for (const s of [-1, 1]) { g.add('a', turn(new THREE.TubeGeometry(c([[-1.08, 0.12], [-0.95, 0.05], [-0.5, 0.03], [0.55, 0.03], [0.98, 0.09], [1.2, 0.28], [1.17, 0.47], [1.03, 0.47]]), 44, 0.024, 7)), s * 0.31, 0, 0, GOLD); for (const [z, y] of [[-0.62, 0.42], [0, 0.32], [0.5, 0.36]]) g.cyl('a', s * 0.31, 0.03, z, 0.018, 0.018, y, GOLD, 7); } // 날
  g.rbox('a', -0.34, 0.33, -0.18, 0.34, 0.56, 0.24, 0.05, LEAF); g.rbox('a', -0.34, 0.5, -0.27, 0.34, 0.92, -0.16, 0.05, LEAF); // 의자
  const pile = (x, y, z, ry, w, h, i) => gift(g, x, y, z, ry, w, h, ...WRAP[i], 'a'); pile(0.16, 0.36, -0.62, 0.2, 0.34, 0.32, 1); pile(-0.18, 0.36, -0.56, -0.3, 0.32, 0.42, 2); pile(-0.02, 0.36, -0.36, 0.1, 0.24, 0.5, 4); pile(0.15, 0.68, -0.62, 0.7, 0.25, 0.22, 3); pile(-0.17, 0.78, -0.55, 0.4, 0.22, 0.2, 0); pile(0, 0.36, -0.8, 0.5, 0.26, 0.5, 3); // 짐칸의 선물
}
// ── 말풍선: 다가가면 톡 튀어나온다. 멀어도 글씨가 화면에서 12px보다 작아지지 않는다 ──
const cards = new Map(), wrap = (g, text, max) => { // 낱말 사이에서 줄을 바꾸고, 한 줄보다 긴 낱말은 글자 사이에서 자른다
  const rows = [], fits = (t) => g.measureText(t).width <= max; let row = ''; for (const word of text.split(' ')) { const next = row ? `${row} ${word}` : word; if (fits(next)) { row = next; continue; } if (row) rows.push(row); row = ''; for (const c of word) { if (row && !fits(row + c)) { rows.push(row); row = ''; } row += c; } } return [...rows, row];
}, card = (text) => {
  const old = cards.get(text); if (old) return old; const f = `700 46px ${FONT}`; let w = 0, rows; canvas(4, 4, (g) => { g.font = f; rows = wrap(g, text, 620); w = Math.ceil(Math.max(...rows.map((t) => g.measureText(t).width))) + 72; }); const b = 36 + 56 * rows.length, c = canvas(w, b + 32, (g) => { g.fillStyle = '#ffffff'; g.beginPath(); g.roundRect ? g.roundRect(3, 3, w - 6, b, 44) : g.rect(3, 3, w - 6, b); g.moveTo(w / 2 - 17, b + 1); g.lineTo(w / 2, b + 29); g.lineTo(w / 2 + 17, b + 1); g.fill(); g.fillStyle = '#24453a'; g.font = f; g.textAlign = 'center'; g.textBaseline = 'middle'; rows.forEach((t, i) => g.fillText(t, w / 2, 51 + i * 56)); }), q = { map: tex(c, 1, 1, false), k: w / 124, m: (b + 32) / 124 };
  cards.set(text, q); if (cards.size > 48) { const [t, o] = cards.entries().next().value; o.map.dispose(); cards.delete(t); } return q; // 채팅 글이 끝없이 쌓이지 않게 오래된 그림은 버린다
};
export function bubble(root) { // 같이 걷기의 인사말과 채팅도 쓴다
  const o = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, toneMapped: false })), at = new V3(); let v = 0, now = null; o.center.set(0.5, 0); o.renderOrder = 9; o.visible = false; root.add(o);
  const say = (text, d, y, dt, cam, over) => { // text가 비면 사라진다. d: 말하는 인형, y: 머리 위 높이, over: 15m 안에서는 앞에 선 내 캐릭터에 가려지지 않게 맨 위에 그린다
    v = max(0, min(1, v + (text && text === now ? dt * 4.5 : -dt * 7))); if (text && text !== now && v === 0) { now = text; o.material.map = card(text).map; o.material.needsUpdate = true; } o.visible = v > 0; if (!v) return;
    at.set(0, y, 0).applyMatrix4(d.root.matrixWorld); o.position.copy(at); const q = card(now), far = at.distanceTo(cam.position), r = far * Math.tan((cam.fov * P) / 360), h = min(max(0.3, (r * 68) / innerHeight), (r * cam.aspect * 1.56) / q.k) * (1 + 2.2 * (1 - v) ** 2 * v) * v; o.scale.set(h * q.k, h * q.m, 1); o.material.depthTest = !over || far > 15; // 가까이서도 화면 폭의 78%를 넘지 않는다
  };
  say.o = o; return say;
}

// ── 인형이 함께 쓰는 재질, 발밑 그림자, 움직임 ──
export const skin = (u, fill = 0.42) => { // 광장 가운데의 불빛을 받는다
  const world = std({ roughness: 0.62, envMapIntensity: 0.6 }); world.onBeforeCompile = (s) => { // 불빛을 셈할 때 쓰는 자리
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSw;').replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 q = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
        q = instanceMatrix * q;
      #endif
      vSw = (modelMatrix * q).xyz; }`); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSw;');
  }; return lit(world, u, fill);
};
export function feet(n, root, area) { // 그림자 지도는 움직이는 것을 담지 않는다
  const dark = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-P / 2), new THREE.MeshBasicMaterial({ map: glowMap([[0, 'rgba(24,34,48,.62)'], [0.45, 'rgba(24,34,48,.4)'], [1, 'rgba(24,34,48,0)']]), transparent: true, depthWrite: false, toneMapped: false }), n), m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), UP = new V3(0, 1, 0), at = new V3(), sz = new V3(); dark.boundingSphere = area; dark.renderOrder = 2; root.add(dark);
  return { dark, shade: (i, x, z, w, l, yaw, y = 0.058) => dark.setMatrixAt(i, m4.compose(at.set(x, y + i * 0.0006, z), q4.setFromAxisAngle(UP, yaw), sz.set(w, 1, l))) };
}
export const turn = (d, to, dt, k = 7) => { d.yaw ??= to; d.yaw += atan2(sin(to - d.yaw), cos(to - d.yaw)) * (1 - exp(-k * dt)); return d.yaw; }, put = (d, x, y, z, yaw) => { d.root.position.set(x, y, z); d.root.rotation.y = yaw; };
export const bounce = (d, t, high = 0.09, beat = 1.9) => { // 통통 뛰기: 내려앉을 때 살짝 눌리고, 눈을 깜박이고, 모자 끝이 흔들린다
  d.rest(); const b = (t * beat + d.k) % 1, h = 4 * b * (1 - b), q = max(0, 1 - min(b, 1 - b) / 0.16); d.torso.scale.set(1 + 0.06 * q, 1 - 0.1 * q, 1 + 0.06 * q); d.eyes.scale.y = (t * 0.31 + d.k * 0.7) % 1 < 0.035 ? 0.1 : 1; d.head.rotation.z = 0.09 * sin(t * beat * P + d.k * 6); if (d.tip) d.tip.rotation.z = 0.28 * sin(t * beat * P + d.k * 6 - 0.7); if (d.armR) { d.legL.rotation.x = -0.45 * h; d.legR.rotation.x = 0.35 * h; } return high * h;
}, waveBoth = (d, t) => { const w = 0.42 * sin(t * 9.5); d.armR.rotation.z = 2.45 + w; d.armL.rotation.z = -2.45 + w; };
export const look = (d, x, z, lim) => { const a = atan2(x - d.root.position.x, z - d.root.position.z) - d.root.rotation.y, q = atan2(sin(a), cos(a)); return max(-lim, min(lim, q)); };
export const spot = ([x, z], text, act) => ({ p: [x, 0, z], r: 2.3, aim: () => [x, 0, z], text, act });

export function buildSanta(space, u) { // u: 트리와 함께 쓰는 빛 값
  const root = new THREE.Group(), [cx, cz] = T.c, area = new THREE.Sphere(new V3(cx, 1, cz), 20), F = u.uNight;
  const mats = { a: skin(u), nose: basic({ toneMapped: false }) }, santas = troupe(SANTA, Array(7).fill(SJ), mats, root, area), deers = troupe(DEER, Array(2).fill(DJ), mats, root, area), [host, driver, jack, ...ring] = santas.dolls, [pal, rudolph] = deers.dolls;

  // 썰매와 고삐, 옆면 글씨. 루돌프는 같은 원 위에서 조금 앞에 선다
  const LEAD = 1.98 / RING, sg = new Geo(), lead = [-RING * (1 - cos(LEAD)), RING * sin(LEAD)]; sleigh(sg); for (const s of [-1, 1]) { const q = [lead[0] + s * 0.17, 0.52, lead[1] - 0.02]; rod(sg, [s * 0.16, 0.86, 0.32], [s * 0.2, 0.92, 0.92], 0.009, '#6b3f26'); rod(sg, [s * 0.2, 0.92, 0.92], q, 0.009, '#6b3f26'); rod(sg, [s * 0.3, 0.36, 0.95], [q[0], 0.44, q[2]], 0.014, GOLD); }
  const cart = sg.build(mats, { cast: false }), step = { a: STOP, v: 0, wait: 9, ph: 0, left: 0 }; for (const s of [-1, 1]) { const o = label(SAY.side, 0.98, 0.17, { bg: null, fg: '#ffe9ae', size: 0.78, weight: 800, px: 768 }); o.material.toneMapped = false; o.position.set(s * 0.409, 0.47, -0.08); o.rotation.y = (s * P) / 2; cart.add(o); } root.add(cart); cart.add(driver.root);
  // 산타가 튀어나오는 상자의 뚜껑. 상자는 tree.js에서 다른 선물과 함께 그린다
  const lg = new Geo(); lg.rbox('a', -0.52, 0, 0, 0.52, 0.13, 1.04, 0.03, '#1f6a4c'); lg.box('a', -0.075, -0.004, -0.006, 0.075, 0.136, 1.046, '#f1cf62'); lg.box('a', -0.526, -0.004, 0.445, 0.526, 0.136, 0.595, '#f1cf62'); for (const s of [-1, 1]) lg.ball('a', s * 0.12, 0.2, 0.52, 0.14, 0.07, 0.075, '#f1cf62', { ...LO, rz: s * 0.5 }); const lid = lg.build(mats, { cast: false }), popYaw = atan2(PLAZA[1] - POP[0], PLAZA[2] - POP[1]); lid.position.set(POP[0] - sin(popYaw) * 0.52, 0.8, POP[1] - cos(popYaw) * 0.52); lid.rotation.order = 'YXZ'; root.add(lid);

  // 발밑 그림자와 썰매 자국, 빛나는 코
  const all = [...santas.dolls, ...deers.dolls], { dark, shade } = feet(all.length + 1, root, area), at = new V3();
  const trail = new THREE.MeshBasicMaterial({ color: '#7f93ad', transparent: true, opacity: 0.3, depthWrite: false }); for (const s of [-0.31, 0.31]) { const o = new THREE.Mesh(new THREE.RingGeometry(RING + s - 0.03, RING + s + 0.03, 96).rotateX(-P / 2), trail); o.position.set(cx, 0.056, cz); o.renderOrder = 1; root.add(o); }
  const glow = glowMap([[0, 'rgba(255,120,90,.95)'], [0.22, 'rgba(255,60,36,.5)'], [0.55, 'rgba(255,40,24,.12)'], [1, 'rgba(255,30,20,0)']]), noses = deers.dolls.map(() => { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); o.renderOrder = 6; root.add(o); return o; });

  // 부딪히는 자리: 움직이는 인형을 따라다닌다. 처음에 넓게 넣어 둘레 칸에 모두 올리고 크기를 줄인다
  const body = (x, z, r, l = r) => { const b = space.box(cx, cz, 18, 18, 0, 0, 3, { see: true }); Object.assign(b, { x, z, hx: r, hz: l }); return b; }, hit = { host: body(...HELLO[0], 0.24), pal: body(...HELLO[1], 0.2, 0.34), cart: body(cx, cz, 0.44, 1), rudolph: body(cx, cz, 0.18, 0.42), pop: body(...POP, 0.55), ring: body(...SNOWMAN, 1) }, follow = (b, x, z, yaw) => { b.x = x; b.z = z; b.c = cos(yaw); b.s = -sin(yaw); }; follow(hit.pop, ...POP, popYaw); hit.ring.rad = DANCE + 0.28; hit.ring.hx = hit.ring.hz = 0.9;

  // ── 움직임 ──
  const gallop = (d, ph, k) => { [['legL', 0], ['legR', 0.5], ['backL', 3.3], ['backR', 3.8]].forEach(([n, o]) => { d[n].rotation.x = 0.85 * k * sin(ph + o); }); d.torso.rotation.x = 0.07 * k * sin(ph + 1); return 0.07 * k * abs(sin(ph / 2 + 0.6)); };
  const says = { host: bubble(root), pal: bubble(root), driver: bubble(root), jack: bubble(root) }; const tint = new THREE.Color(); let t = 0, joy = 0, pat = 0, talk = 0, trot = 0, first = true;
  const ouch = bubble(root), snow = { d: null, t: 0 }; // 눈싸움에서 맞은 산타와 맞은 뒤 지난 시간 (play/snowball.js)
  const cheer = () => { joy = 1; sound.bells(); }, stroke = () => { pat = 1; sound.jingle(0.8); };

  function tick(dt, p, near, cam) { // p: 플레이어 자리, near: 걸어 다니는 중인지
    if (!first && hypot(cam.position.x - cx, cam.position.z - cz) > 130) return; first = false; dt = min(dt, 0.1); t += dt; joy = max(0, joy - dt / 1.5); pat = max(0, pat - dt / 1.8); const N = F.value, far = (x, z) => (near ? hypot(p.x - x, p.z - z) : 99), leap = 4 * joy * (1 - joy), spin = PI2 * S(1 - joy, 0, 0.75) * (joy > 0), ux = cos(WAY), uz = sin(WAY); mats.nose.color.setScalar(1.05 + 0.35 * N + 0.6 * pat); trail.color.set('#7f93ad').multiplyScalar(1 - 0.62 * N); if (N) U.glow.value.add(tint.copy(u.uCast.value).multiplyScalar(0.62 * N * exp(-max(0, hypot(p.x - cx, p.z - cz) - 7) * 0.1))); // 플레이어도 트리 불빛을 받는다

    // 마중 산타: 좌우로 콩콩 뛰며 손을 흔든다
    { const [hx, hz] = HELLO[0], o = 0.24 * sin(t * 0.85), x = hx - uz * o, z = hz + ux * o, d = far(x, z), y = bounce(host, t) + 0.42 * leap, w = S(sin(t * 0.7), 0.1, 0.5); host.armR.rotation.z = 2.4 + 0.45 * sin(t * 10); host.armL.rotation.z = -0.45 - w * (1.95 - 0.45 * sin(t * 10)); if (joy) waveBoth(host, t); put(host, x, y, z, turn(host, d < 14 ? atan2(p.x - x, p.z - z) : atan2(ux, uz), dt) + spin); follow(hit.host, x, z, 0); }
    // 마중 루돌프: 한 바퀴 뛰고 와서 앞발을 흔든다. 사람이 바로 옆에 있으면 뛰지 않는다
    { const [hx, hz] = HELLO[1], R = 0.55, d = far(hx, hz), c = (trot % 8.5) / 3.6, on = c < 1 && d > 2.4; if (on || c >= 1) trot += dt; const a = WAY + P + PI2 * S(min(c, 1), 0, 1), run = c < 1, x = hx + ux * R + cos(a) * R, z = hz + uz * R + sin(a) * R, face = run && on ? -a : d < 14 ? atan2(p.x - x, p.z - z) : atan2(ux, uz); let y = bounce(pal, t, 0.03, 1.5);
      if (run && on) y = gallop(pal, t * 13, 0.9); else { const w = S((t * 0.22) % 1, 0.1, 0.25) * (1 - S((t * 0.22) % 1, 0.7, 0.85)); pal.legR.rotation.x = -w * (1.35 + 0.3 * sin(t * 11)); pal.torso.rotation.x = -0.14 * w; pal.head.rotation.x = 0.16 * sin(t * 4.4) * (1 - w); } pal.head.rotation.z += 0.3 * sin(t * 12) * pat; pal.tail.rotation.z = 0.7 * sin(t * 15); y += 0.3 * leap + 0.14 * abs(sin(t * 9)) * S(pat, 0, 0.5); put(pal, x, y, z, turn(pal, face, dt, 9)); follow(hit.pal, x, z, pal.yaw); }
    // 썰매: 길 앞에서 쉬며 인사하다가 트리를 한 바퀴 돈다. 앞에 사람이 있으면 기다린다
    { const s = step, [px, pz] = [p.x - cx, p.z - cz], gap = ((atan2(pz, px) - s.a) % PI2 + PI2) % PI2 * RING, stop = near && abs(hypot(px, pz) - RING) < 1.05 && gap < 3.4 + s.v * s.v * 0.25 && gap > 0.4, home = ((STOP - s.a) % PI2 + PI2) % PI2 * RING; let to = 2.9;
      if (s.wait > 0) { s.wait -= dt; to = 0; if (s.wait <= 0) s.left = 0; } else if (s.left > 3) { to = min(to, Math.sqrt(2 * 1.2 * max(0, home)) + 0.04); if (home < 0.05 || home > PI2 * RING - 0.6) { s.a = STOP; s.v = to = 0; s.wait = 9; } } if (stop) to = 0;
      s.v += max(-4.5 * dt, min(1.5 * dt, to - s.v)); s.a = (s.a + (s.v * dt) / RING) % PI2; s.left += s.v * dt; const k = min(1, s.v / 1.3), was = s.ph; s.ph += s.v * dt * 3.4; const x = cx + cos(s.a) * RING, z = cz + sin(s.a) * RING, b = s.a + LEAD, rx = cx + cos(b) * RING, rz = cz + sin(b) * RING; cart.position.set(x, 0.012 * k * abs(sin(s.ph)), z); cart.rotation.set(0.012 * k * sin(s.ph), -s.a, 0, 'YXZ'); follow(hit.cart, x, z, -s.a); follow(hit.rudolph, rx, rz, -b);
      if (near && k > 0.2 && Math.floor(was / P) !== Math.floor(s.ph / P)) sound.jingle(0.5 * k * max(0, 1 - far(rx, rz) / 13));
      let y = bounce(rudolph, t, 0.012, 1.1); if (k > 0.05) y = gallop(rudolph, s.ph, k); else { const w = S((t * 0.2) % 1, 0.3, 0.4) * (1 - S((t * 0.2) % 1, 0.6, 0.7)); rudolph.legL.rotation.x = -0.7 * w * abs(sin(t * 7)); } put(rudolph, rx, y, rz, -b); rudolph.head.rotation.y = (1 - k) * (near && far(rx, rz) < 12 ? look(rudolph, p.x, p.z, 1) : 0.75); rudolph.head.rotation.x = 0.12 * sin(k > 0.05 ? s.ph : t * 3); rudolph.tail.rotation.z = 0.5 * sin(t * 13);
      bounce(driver, t, 0, 1.7); put(driver, 0, 0.385 + 0.05 * leap, 0.03, 0); driver.legL.rotation.x = driver.legR.rotation.x = -1.4; const e = near && far(x, z) < 15 ? atan2(sin(atan2(p.x - x, p.z - z) + s.a), cos(atan2(p.x - x, p.z - z) + s.a)) : P / 2; turn(driver, max(-1.15, min(1.15, e)), dt, 5); driver.torso.rotation.y = driver.yaw * 0.62; driver.head.rotation.y = driver.yaw * 0.5; if (k > 0.3 && !joy) { driver.armR.rotation.z = 2.4 + 0.45 * sin(t * 9); driver.armL.rotation.set(-1.15 + 0.1 * sin(s.ph), 0, 0.12); } else waveBoth(driver, t);
      const up = santas.dolls.length + 1; shade(up, x, z, 1.25, 2.6, -s.a); shade(all.length, rx, rz, 0.62, 1.05, -b); }
    // 눈사람 둘레를 돌며 춤추는 산타들
    ring.forEach((d, i) => { const a = t * 0.6 + (i / ring.length) * PI2, y = bounce(d, t, 0.13, 2.1), q = S((t * 0.16) % 1, 0.72, 0.92), x = SNOWMAN[0] + cos(a) * DANCE, z = SNOWMAN[1] + sin(a) * DANCE, w = 0.55 * sin(t * 2.1 * P + 0.4); d.armR.rotation.z = 2.4 + w; d.armL.rotation.z = -2.4 + w; d.torso.rotation.z = 0.12 * sin(t * 2.1 * P); put(d, x, y + 0.4 * leap, z, -a + PI2 * q + spin); });
    // 선물 상자에서 튀어나오는 산타
    { const c = (t % 6.2) / 6.2, a = S(c, 0.2, 0.245), b = 1 - S(c, 0.8, 0.86), v = a * b + 0.22 * sin(P * min(1, max(0, (c - 0.235) / 0.06))) * b, w = c > 0.1 && c < 0.2 ? 0.05 * sin(t * 40) : 0; bounce(jack, t, 0, 1.8); waveBoth(jack, t); jack.torso.rotation.z = 0.12 * sin(t * 5); const f = 1 - (v < 0.5) * (1 - v * 2) * 0.8; jack.armL.rotation.z *= f; jack.armR.rotation.z *= f; put(jack, POP[0], -0.56 + 1.12 * v, POP[1], popYaw); lid.rotation.set(-2.05 * min(1, max(0, v * 1.25)) - abs(w), popYaw, 0); says.jack(snow.d !== jack && far(...POP) < 9 && c > 0.26 && c < 0.7 ? SAY.pop[Math.floor(t / 6.2) % SAY.pop.length] : null, jack, 1.12, dt, cam); }

    { const { d } = snow, e = (snow.t += dt); if (d) { d.torso.rotation.z += 0.36 * sin(e * 32) * max(0, 1 - e / 0.7); if (e < 0.7) d.eyes.scale.y = 0.14; if (d.armR && e > 0.6 && e < 1.3) d.armR.rotation.set(-3.6 + 2.9 * S(e, 0.85, 1.05), 0, 0.2); } ouch(!d ? null : e < 1.1 ? SAY.ouch : d.armR && e < 2.7 ? SAY.back : null, d || host, 1.12, dt, cam); if (e > 3.2) snow.d = null; } // 몸을 부르르 떨고, 산타는 되던진다
    santas.write(); deers.write(); santas.dolls.forEach((d, i) => { if (d === driver) return shade(i, cx, cz, 0, 0, 0); const { x, y, z } = d.root.position, s = d === jack ? 1.15 : 0.72 - 0.35 * min(1, max(0, y)); shade(i, x, z, s, s, 0, d === jack ? 0.804 : 0.058); }); // 상자 윗면은 산타가 나온 구멍처럼 어둡게
    shade(santas.dolls.length, pal.root.position.x, pal.root.position.z, 0.62, 1.05, pal.yaw); dark.instanceMatrix.needsUpdate = true;
    deers.dolls.forEach((d, i) => { const o = noses[i]; d.nose.getWorldPosition(o.position); at.copy(cam.position).sub(o.position).normalize(); o.position.addScaledVector(at, 0.05); o.scale.setScalar((0.3 + 0.42 * N) * (1 + 0.14 * sin(t * 3 + i)) * (1 + 0.8 * pat * (d === pal))); o.material.opacity = 0.35 + 0.65 * N; });

    // 말풍선: 마중 산타와 루돌프가 번갈아 말한다
    const hear = min(far(...HELLO[0]), far(...HELLO[1])) < 13; talk = hear ? talk + dt : 0; const n = Math.floor(talk / 7), q = talk % 7; says.host(snow.d === host ? null : joy ? SAY.joy : hear && q > 0.3 && q < 3.8 ? SAY.hello[n % SAY.hello.length] : null, host, 1.12, dt, cam); says.pal(snow.d === pal ? null : pat ? SAY.pat : hear && q > 4.2 && q < 6.6 ? SAY.deer[n % SAY.deer.length] : null, pal, 1.18, dt, cam);
    const seen = far(cart.position.x, cart.position.z), wait = near && step.wait <= 0 && step.v < 0.3 && seen < 5; says.driver(wait ? SAY.stop : seen < 9 && step.wait > 1 && step.wait < 7.5 ? SAY.ride[Math.floor(t / 20) % SAY.ride.length] : null, driver, 1.12, dt, cam);
  }
  return { root, tick, dolls: [host, jack, ...ring, pal], struck(d) { snow.d = d; snow.t = 0; }, hit: Object.values(hit), items: [spot(HELLO[0], '산타와 인사하기', cheer), spot(HELLO[1], '루돌프 쓰다듬기', stroke)], reset() { Object.assign(step, { a: STOP - 10 / RING, v: 2.9, wait: 0, left: 9 }); talk = 0; } /* 눈을 켜거나 광장에 오면 썰매가 들어오는 중이다 */, state: () => ({ ...step, trot, t }) };
}
const STOP = WAY - 0.75 / RING; // 썰매가 쉬는 자리: 썰매와 루돌프를 합친 가운데가 길 앞에 온다
