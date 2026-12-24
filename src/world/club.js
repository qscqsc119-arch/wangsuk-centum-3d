// 클럽더휴 지하 1층의 복도, 헬스장, GX룸, 골프 로비, 스크린골프 방(골프연습장과 퍼팅존은 range.js). 배치는 공식 안내 그림, 기구 모양과 다른 회원은 연출 (data/club.js)
// 좌표는 모두 [u, 바닥에서 높이, v]. loc 묶음이 단지 좌표로 옮긴다
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import * as C from '../data/club.js';
import { Geo, indoor, std, basic, plain, label, planSet, materials, FLOORS, FONT, LOW, canvas, tex } from './kit.js';
import { face, slabOn } from './towers.js';
import { lightMap, useLight } from './light.js';
import { makeActor } from './actor.js';
import { sound } from '../sound.js';
import { toast } from '../store.js';
import { part, cue, spot, sway } from '../beat.js';
import { buildRange, LAMPS as GLOW } from './range.js';

const { W, Y, H, IN, FRONT, HEAD, DOOR, INNER, FIT, HALL, SHELF, STAGE, PLAY, TREAD, LOBBY, BOX, BOXH, GATE, WAY, TEE, SCREEN } = C, PI = Math.PI;
const F = '#dfe2e0', K = '#2f3437', S = '#b4babb', RUB = -8.05, WHITE = '#f3f0ea', BEIGE = '#dccfb9'; // 기구 뼈대·검은 패드·쇠, 고무 바닥이 끝나는 v
const LAMPS = [[-8, -7.46, 4.4, -7.34], [-8, -10.06, 2.4, -9.94], [-8, -12.36, 4.4, -12.24], [-1.4, -15.06, 4.4, -14.94], [-1.4, -17.66, 4.4, -17.54], [-1.4, -19.86, 4.4, -19.74], [-8, -15.66, -2.7, -15.54], [-8, -17.96, -2.7, -17.84], [-6.6, -20.06, -2.7, -19.94], [7.24, -15, 7.36, -6.6], [6.94, -24, 7.06, -16.8]], SPOT = [[TEE[0] - 1.5, TEE[1] - 2.5, TEE[0] + 1.5, TEE[1] - 2.4], [TEE[0] - 1.5, TEE[1] + 0.9, TEE[0] + 1.5, TEE[1] + 0.98]]; // 천장등, 스크린골프 방의 등 [연출]
const MIR = [-7.2, 5, 0.1, 2.46], BACK = FIT[1]; // 뒷벽 거울 [u0, u1, 아래, 위]

// 두 점을 잇는 봉
const UP = new THREE.Vector3(0, 1, 0);
function bar(g, a, b, r, col, seg = LOW ? 6 : 9) {
  const d = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)), l = d.length(), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()));
  g.add('gear', new THREE.CylinderGeometry(r, r, l, seg), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, col, { rx: e.x, ry: e.y, rz: e.z });
}
const disc = (g, x, y, z, r, t, col) => g.add('gear', new THREE.CylinderGeometry(r, r, t, LOW ? 16 : 26), x, y, z, col, { rz: PI / 2 });
const pad = (g, x0, y0, z0, x1, y1, z1, col = K) => g.rbox('gear', x0, y0, z0, x1, y1, z1, 0.035, col);
const panel = (g, y, z, w, h) => { g.add('gear', new THREE.BoxGeometry(w, h, 0.05), 0, y, z, K, { rx: 0.35 }); g.add('lampOn', new THREE.PlaneGeometry(w * 0.55, h * 0.62), 0, y + 0.011, z - 0.029, '#b9dccf', { rx: 0.35, ry: PI }); }; // 계기판
const stack = (g, y1, z) => { g.box('gear', -0.2, 0.1, z, 0.2, y1, z + 0.008, '#8d9597'); for (let y = 0.14; y < y1 - 0.12; y += 0.105) g.box('gear', -0.18, y, z, 0.18, y + 0.085, z + 0.02, '#363c3f'); }; // 추

// 기구: 앉거나 선 사람이 +z를 본다
const GEAR = {
  tread(g) {
    pad(g, -0.4, 0.03, -0.95, 0.4, 0.16, 0.78, '#4a5155'); g.box('gear', -0.27, 0.15, -0.93, 0.27, 0.2, 0.5, '#202426', 'd'); pad(g, -0.4, 0.1, 0.48, 0.4, 0.32, 0.93);
    for (const s of [-1, 1]) { g.rbox('gear', s * 0.34 - 0.065, 0.12, -0.94, s * 0.34 + 0.065, 0.215, 0.5, 0.02, F); bar(g, [s * 0.36, 0.14, 0.66], [s * 0.36, 1.2, 0.84], 0.034, F); bar(g, [s * 0.36, 1, 0.8], [s * 0.36, 0.95, 0.28], 0.024, K); }
    panel(g, 1.24, 0.83, 0.76, 0.3);
  },
  bike(g) {
    for (const z of [-0.5, 0.5]) pad(g, -0.26, 0, z - 0.05, 0.26, 0.07, z + 0.05); bar(g, [0, 0.07, -0.5], [0, 0.07, 0.5], 0.04, F); disc(g, 0, 0.34, 0.27, 0.25, 0.07, K); pad(g, -0.06, 0.12, -0.08, 0.06, 0.6, 0.42, F);
    bar(g, [0, 0.1, -0.12], [0, 0.86, -0.3], 0.034, F); pad(g, -0.12, 0.84, -0.44, 0.12, 0.92, -0.14); bar(g, [0, 0.5, 0.36], [0, 1.08, 0.46], 0.034, F); bar(g, [-0.24, 1.08, 0.42], [0.24, 1.08, 0.42], 0.022, K); for (const s of [-1, 1]) { bar(g, [s * 0.24, 1.08, 0.42], [s * 0.24, 1.12, 0.22], 0.022, K); bar(g, [s * 0.08, 0.34, 0.1], [s * 0.18, 0.34 - s * 0.14, 0.1], 0.02, K); } panel(g, 1.17, 0.5, 0.28, 0.18);
  },
  press(g) {
    pad(g, -0.3, 0, -0.75, 0.3, 1.58, -0.46, F); stack(g, 1.2, -0.46); bar(g, [0, 0.05, -0.5], [0, 0.05, 0.62], 0.04, F); bar(g, [-0.3, 0.05, 0.6], [0.3, 0.05, 0.6], 0.035, F); bar(g, [0, 0.05, 0.05], [0, 0.42, 0.05], 0.045, F);
    pad(g, -0.21, 0.42, -0.22, 0.21, 0.52, 0.3); pad(g, -0.19, 0.58, -0.36, 0.19, 1.28, -0.25); for (const s of [-1, 1]) { bar(g, [s * 0.44, 1.42, -0.55], [s * 0.44, 1, 0.16], 0.03, F); bar(g, [s * 0.44, 1, 0.16], [s * 0.2, 1, 0.2], 0.024, K); bar(g, [s * 0.44, 1.42, -0.55], [s * 0.25, 1.42, -0.6], 0.03, F); }
  },
  cable(g) {
    for (const s of [-1, 1]) { g.at(s * 0.4, 0, 0, 0, () => { pad(g, -0.14, 0, -0.55, 0.14, 1.88, -0.24, F); }); g.box('gear', s * 0.4 - 0.08, 0.1, -0.24, s * 0.4 + 0.08, 1.2, -0.23, '#363c3f'); bar(g, [s * 0.4, 1.62, -0.22], [s * 0.2, 1.15, 0.26], 0.007, S); bar(g, [s * 0.2 - 0.08, 1.15, 0.26], [s * 0.2 + 0.08, 1.15, 0.26], 0.017, K); bar(g, [s * 0.4, 0.04, -0.4], [s * 0.4, 0.04, 0.55], 0.036, F); } bar(g, [-0.4, 1.84, -0.4], [0.4, 1.84, -0.4], 0.04, F);
  },
  pull(g) {
    pad(g, -0.28, 0, -0.65, 0.28, 1.95, -0.38, F); stack(g, 1.35, -0.38); bar(g, [0, 1.96, -0.5], [0, 2.1, 0.3], 0.042, F); bar(g, [0, 2.08, 0.28], [0, 1.74, 0.28], 0.007, S); bar(g, [-0.42, 1.74, 0.28], [0.42, 1.74, 0.28], 0.017, K); for (const s of [-1, 1]) bar(g, [s * 0.42, 1.74, 0.28], [s * 0.58, 1.64, 0.28], 0.017, K);
    bar(g, [0, 0.05, -0.5], [0, 0.05, 0.6], 0.04, F); bar(g, [0, 0.05, 0.24], [0, 0.44, 0.24], 0.045, F); pad(g, -0.2, 0.44, 0.02, 0.2, 0.53, 0.44); g.add('gear', new THREE.CylinderGeometry(0.065, 0.065, 0.42, 14), 0, 0.72, 0.5, K, { rz: PI / 2 }); bar(g, [0, 0.05, 0.52], [0, 0.72, 0.52], 0.03, F);
  },
  rack(g) {
    for (const s of [-1, 1]) { for (const z of [-0.55, 0.42]) bar(g, [s * 0.6, 0, z], [s * 0.6, 2.18, z], 0.036, K); for (const y of [0.04, 2.16]) bar(g, [s * 0.6, y, -0.55], [s * 0.6, y, 0.42], 0.034, K); bar(g, [s * 0.6, 0.72, -0.55], [s * 0.6, 0.72, 0.42], 0.022, '#7fb5a2'); for (const x of [0.78, 0.84]) disc(g, s * x, 1.36, 0.5, 0.21, 0.045, x > 0.8 ? '#7fb5a2' : K); }
    for (const z of [-0.55, 0.42]) bar(g, [-0.6, 2.16, z], [0.6, 2.16, z], 0.034, K); bar(g, [-0.98, 1.36, 0.5], [0.98, 1.36, 0.5], 0.015, S);
  },
  bench(g) { pad(g, -0.15, 0.4, -0.62, 0.15, 0.5, 0.62); for (const z of [-0.45, 0.45]) { bar(g, [-0.24, 0.025, z], [0.24, 0.025, z], 0.026, F); bar(g, [0, 0.025, z], [0, 0.4, z], 0.032, F); } bar(g, [0, 0.2, -0.45], [0, 0.2, 0.45], 0.026, F); },
  bells(g) {
    for (const s of [-1, 1]) g.box('gear', s * 1.12 - 0.03, 0, -0.28, s * 1.12 + 0.03, 0.98, 0.26, F);
    [[0.28, 0.1], [0.58, 0], [0.88, -0.1]].forEach(([y, z], j) => { g.box('gear', -1.09, y - 0.025, z - 0.16, 1.09, y, z + 0.16, '#8b9396'); for (let i = 0; i < 9; i++) { const x = -0.96 + i * 0.24, r = 0.052 + 0.0045 * (8 - i) - j * 0.008; for (const q of [-0.085, 0.085]) g.add('gear', new THREE.CylinderGeometry(r, r, 0.07, LOW ? 6 : 8), x, y + r, z + q, K, { rx: PI / 2 }); bar(g, [x, y + r, z - 0.06], [x, y + r, z + 0.06], 0.014, S, 6); } });
  },
};
// 다른 회원 [캐릭터, 옷, u, v, 높이, 바라보는 쪽(v 방향), 하는 일, 에어로빅 때 서는 자리]. 하는 일이 없는 사람은 에어로빅 할 때만 온다
const CREW = [
  ['woman', { top: '#6f9a86', legs: '#3f4a52', shoe: '#f3efe8', hair: '#3b2f28', skirt: false }, TREAD[1], -6.95, PLAY.run.up, 1, 'run'],
  ['man', { top: '#d8604d', legs: '#2f3336', shoe: '#ffffff', hair: '#2b2422', band: '#ffffff' }, ...C.MATS[1].slice(0, 2), 0.012, -1, 'gx', C.CLASS[0]],
  ['senior', { top: '#8fa9b8', band: '#f0c75e' }, ...C.MATS[4].slice(0, 2), 0.012, -1, 'gx', C.CLASS[1]], // 체조하는 내 뒤 카메라에 걸리지 않는 매트
  ['woman', { top: '#e58fa6', legs: '#4a4f6b', shoe: '#ffffff', hair: '#3b2f28', skirt: false, band: '#8fd3c4' }, 0, 0, 0, -1, '', C.CLASS[2]],
  ['kid', { top: '#7fb5a2', legs: '#e0ab43', shoe: '#ffffff' }, 0, 0, 0, -1, '', C.CLASS[3]],
  ['woman', { top: '#f0c75e', legs: '#3f4a52', shoe: '#ffffff', hair: '#7a5438', skirt: false, band: '#d8604d' }, 0, 0, 0, -1, '', C.CLASS[4]],
  ['man', { top: '#e9e4da', legs: '#5f7f9e', hair: '#5b4031' }, 3.35, -18, 0, -1, 'curl'],
];

export function buildClub(space, { start, mirror }) {
  const light = planSet(), m = (o) => indoor(std(o), false, light), root = new THREE.Group(), loc = new THREE.Group(), g = new Geo(), cover = new Geo(), { O, I } = materials(); loc.position.set(W.x, Y, W.z); loc.rotation.y = -W.r; root.add(loc);
  const M = { oak: m({ map: FLOORS.wide(), roughness: 0.5, envMapIntensity: 0.3 }), tile: m({ map: I.lobby.map, roughness: 0.34, envMapIntensity: 0.3 }), paint: m({ map: plain('#ffffff', 0.05, 3) }), gear: m({ roughness: 0.42, metalness: 0.12, envMapIntensity: 0.45 }), turf: m({ map: plain('#ffffff', 0.3, 0.35), roughness: 1, envMapIntensity: 0.1 }), lampOn: basic({ toneMapped: false }), glass: new THREE.MeshStandardMaterial({ color: '#e6eff0', roughness: 0.05, transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide }) }; M.glass.noCast = true;
  const hit = (a, b, c, d, h, o) => space.local(W, a, b, c, d, Y, Y + h, o);

  // ── 바닥과 천장 ──
  const lay = (k, [a, b, c, d], col, y = 0) => g.box(k, a, y - 0.1, b, c, y, d, col, 'dsnew');
  lay('oak', [FIT[0], FIT[1], FIT[2], RUB]); lay('oak', [FIT[2], INNER[0], HALL[0], INNER[1]]); lay('paint', [FIT[0], RUB, FIT[2], IN], '#4b5154'); lay('tile', HALL); lay('tile', [DOOR[0], IN, DOOR[1], FRONT]);
  lay('tile', LOBBY, '#747a7d'); lay('tile', [GATE[0], -16.2, GATE[1], -16], '#747a7d'); lay('tile', [8.6, WAY[0], 8.8, WAY[1]], '#747a7d'); lay('tile', [BOX[0], BOX[1], BOX[2], TEE[1] - 1.05], '#5d6366'); lay('turf', [BOX[0], TEE[1] - 1.05, BOX[2], BOX[3]], '#4d7a42');
  g.box('paint', 5.2, H, -24.8, 8.8, H + 0.1, -16.2, '#f8f6f2', 'usnew'); g.box('paint', 8.6, BOXH, -24.8, 13.9, BOXH + 0.1, -16.2, '#4a5053', 'usnew'); for (const [a, b, c, d] of SPOT) g.box('lampOn', a, BOXH - 0.012, b, c, BOXH, d, '#fff3dc', 'u');
  { const [x, z] = C.toWorld(9.5, -20.4); space.floor(x, z, 4.4, 4.4, W.r, Y, Y); }
  g.box('paint', -8.8, H, -21, 5.3, H + 0.1, IN, '#f8f6f2', 'usnew'); g.box('paint', 5.3, H, -16.2, 9.6, H + 0.1, IN, '#f8f6f2', 'usnew'); for (const [a, b, c, d] of LAMPS) g.box('lampOn', a, H - 0.012, b, c, H, d, '#fffaf0', 'u');
  { const [a, b, c, d] = [-8.8, -21, 9.6, FRONT], [x, z] = C.toWorld((a + c) / 2, (b + d) / 2); space.floor(x, z, (c - a) / 2, (d - b) / 2, W.r, Y, Y); space.local(W, a, b, c, d, Y + H, Y + H + 0.3, { ghost: true }); }

  // ── 벽 ──
  const skin = (s, at, a, b, y0 = 0, y1 = H, col = WHITE) => { face(g, 'paint', s, at, a, b, y0, y1, col); if (!y0) face(g, 'paint', s, at + (s === 's' || s === 'e' ? 0.005 : -0.005), a, b, 0, 0.09, '#bdb5a8'); };
  C.WALLS.forEach(([a, b, c, d, s, t], i) => { for (const k of s) { const dark = t ? t === 'dark' : a >= 8.6 && !(k === 'w' && a === 8.6) && b < -16.1 && !(k === 's' && d === -16), col = i === 7 || t === 'panel' ? BEIGE : dark ? '#474e52' : WHITE, h = dark ? BOXH : H; k === 's' ? skin(k, d, a, c, 0, h, col) : k === 'n' ? skin(k, b, a, i === 9 ? 8.6 : c, 0, h, i === 9 ? WHITE : col) : k === 'e' ? skin(k, c, b, d, 0, h, col) : skin(k, a, b, d, 0, h, col); } hit(a, b, c, d, BOXH); }); // 스크린골프 방 안쪽은 어둡게
  g.box('paint', GATE[0], HEAD, -16.2, GATE[1], H, -16, WHITE, 'uew'); g.box('paint', 8.6, HEAD, WAY[0], 8.8, BOXH, WAY[1], WHITE, 'usne'); face(g, 'paint', 'e', 8.8, WAY[0], WAY[1], HEAD, BOXH, '#474e52'); for (const [a, b, c, d] of [[GATE[0], -16.21, GATE[0] + 0.05, -15.99], [GATE[1] - 0.05, -16.21, GATE[1], -15.99], [8.59, WAY[0], 8.81, WAY[0] + 0.05], [8.59, WAY[1] - 0.05, 8.81, WAY[1]]]) g.box('gear', a, 0, b, c, HEAD, d, '#5a5f61'); g.box('gear', GATE[0], HEAD - 0.05, -16.21, GATE[1], HEAD, -15.99, '#5a5f61'); g.box('gear', 8.59, HEAD - 0.05, WAY[0], 8.81, HEAD, WAY[1], '#5a5f61');
  for (const [a, b, y0, y1] of C.front(-8.8, 9.6, H)) skin('n', IN - 0.012, a, b, y0, y1); // 앞벽 안쪽 마감. 벽 자체는 site.js의 선큰 벽
  g.box('paint', FIT[2], HEAD, INNER[0], HALL[0], H, INNER[1], WHITE, 'usn'); hit(-8.8, IN, -7.95, FRONT, H + 0.3); hit(7.95, IN, 9.6, FRONT, H + 0.3);
  for (const [a, b, n] of [...C.WIN, [...DOOR, 0]]) { cover.quad('shop', [a, 0, FRONT - 0.1], [b, 0, FRONT - 0.1], [b, HEAD, FRONT - 0.1], [a, HEAD, FRONT - 0.1], [0, 0, 1]); if (n) g.box('glass', a, C.SILL, FRONT - 0.17, b, HEAD, FRONT - 0.16); }

  // ── 거울 ──
  face(g, 'gear', 's', BACK + 0.004, MIR[0], MIR[1], MIR[2], MIR[3], '#cfd8da'); for (let u = MIR[0] + 1.22; u < MIR[1] - 0.1; u += 1.22) g.box('gear', u - 0.004, MIR[2], BACK + 0.012, u + 0.004, MIR[3], BACK + 0.018, '#8f999b', 'n');
  const glassWall = new Reflector(new THREE.PlaneGeometry(MIR[1] - MIR[0], MIR[3] - MIR[2]), { multisample: LOW ? 2 : 4, color: new THREE.Color(0.48, 0.49, 0.485) }), shine = glassWall.onBeforeRender, SIZE = new THREE.Vector2();
  glassWall.position.set((MIR[0] + MIR[1]) / 2, (MIR[2] + MIR[3]) / 2, BACK + 0.01); glassWall.onBeforeRender = function (r, ...a) { const { x, y } = r.getDrawingBufferSize(SIZE), k = Math.min(1, (LOW ? 960 : 1600) / Math.max(x, y)), back = mirror(); this.getRenderTarget().setSize(Math.round(x * k), Math.round(y * k)); shine.call(this, r, ...a); back(); }; loc.add(glassWall); // 거울 그림은 화면과 같은 비율로 그려야 휴대폰에서 계단처럼 깨지지 않는다. mirror(): 거울 속에서는 단지 바깥을 빼고 내 캐릭터는 늘 보이게 한다

  // ── GX룸 유리 칸막이: 가운데는 접어서 열어 두었다 ──
  g.box('gear', -2.04, 2.46, BACK, -1.96, 2.54, -13.9, '#5a5f61'); g.box('paint', -2.04, 2.54, BACK, -1.96, H, -13.9, WHITE, 'u');
  { const [a, b, c, d] = C.GLASS[0], n = 5; g.box('glass', -2.005, 0.05, b, -1.995, 2.46, d); g.box('gear', a, 0, b, c, 0.05, d, '#5a5f61', 'd'); for (let i = 1; i <= n; i++) { const v = b + ((d - b) * i) / n; g.box('gear', a, 0.05, v - 0.025, c, 2.46, v + 0.025, '#5a5f61'); } hit(a, b, c, d, H, { see: true }); }
  for (const v of [-14.24, -14.14, -14.04]) { g.box('glass', -2.4, 0.05, v, -1.6, 2.44, v + 0.01); for (const u of [-2.42, -1.62]) g.box('gear', u, 0.03, v - 0.015, u + 0.04, 2.46, v + 0.025, '#5a5f61'); } hit(-2.42, -14.27, -1.58, -13.9, H, { see: true });

  // ── 수납벽: 가운데 칸에 수건 ──
  { const [a, b, c, d] = SHELF, n0 = -6.4, n1 = -4.2, box = (x0, y0, x1, y1) => g.box('paint', x0, y0, b, x1, y1, d, BEIGE, 'dn');
    box(a, 0, n0, 2.3); box(n1, 0, c, 2.3); box(n0, 0, n1, 0.95); box(n0, 1.78, n1, 2.3); g.box('paint', n0, 0.95, b, n1, 1.78, b + 0.06, '#c9b899', 'n'); g.box('paint', n0, 1.35, b + 0.06, n1, 1.375, d - 0.04, '#efe6d6'); g.box('paint', a, 2.3, b, c, H, d - 0.25, WHITE, 'un');
    for (let u = a + 0.55; u < c - 0.1; u += 0.55) for (const [y0, y1] of u > n0 && u < n1 ? [[0.05, 0.92], [1.8, 2.27]] : [[0.05, 2.27]]) g.box('gear', u - 0.004, y0, d - 0.001, u + 0.004, y1, d + 0.003, '#a99b84');
    for (const y of [0.95, 1.375]) for (let i = 0; i < 15; i++) g.add('paint', new THREE.CylinderGeometry(0.058, 0.058, 0.3, 10), n0 + 0.14 + i * 0.137, y + 0.058, d - 0.22, i % 5 > 2 ? '#a9cbbd' : '#ffffff', { rx: PI / 2 }); hit(a, b, c, d, 2.3); }

  // ── 기구와 매트 ──
  for (const [k, u, v, a, hx, hz, h] of C.GEAR) { g.at(u, 0, v, a, () => GEAR[k](g)); const [x, z] = C.toWorld(u, v); space.box(x, z, hx, hz, W.r - a, Y, Y + h); }
  const mg = new Geo(); C.MATS.forEach(([u, v, a], i) => mg.at(u, 0, v, a, () => mg.rbox('paint', -0.31, 0, -0.88, 0.31, 0.012, 0.88, 0.005, i ? '#8f989b' : '#6fae97'))); const mats = mg.build(M, { cast: false }); loc.add(mats); // 에어로빅 할 때는 치운다
  g.box('paint', STAGE[0] - 1.25, 0, STAGE[1] - 0.75, STAGE[0] + 1.25, 0.025, STAGE[1] + 0.85, '#3f4548', 'd'); g.box('oak', STAGE[0] - 0.6, 0.001, STAGE[1] - 0.72, STAGE[0] + 0.6, 0.027, STAGE[1] + 0.82, '#d9c6a4', 'dsnew'); hit(STAGE[0] - 1.25, STAGE[1] - 0.75, STAGE[0] + 1.25, STAGE[1] + 0.85, 0.025); hit(STAGE[0] - 0.9, STAGE[1] + 0.3, STAGE[0] + 0.9, STAGE[1] + 0.6, 0.42, { see: true });
  for (const [u, v, r, col] of [[-8.15, -18.55, 0.32, '#8fbfae'], [-8.2, -14.35, 0.29, '#d9c3a0']]) { g.ball('gear', u, r, v, r, r, r, col, { d: 3 }); hit(u - r * 0.7, v - r * 0.7, u + r * 0.7, v + r * 0.7, r * 2); }

  // ── 복도: 닫힌 문과 이름표 ──
  const sign = (t, w, h, u, y, v, ry, o) => { const q = label(t, w, h, { bg: '#2f6f5e', fg: '#ffffff', size: 0.6, radius: 0.2, ...o }); q.position.set(u, y, v); q.rotation.y = ry; loc.add(q); };
  for (const [t, u, v, s] of C.SHUT) { const hz = s === 's', at = hz ? v : u, a = hz ? u : v, on = (x0, x1, y0, y1, d, col) => slabOn(g, 'paint', s, at, a + x0, a + x1, y0, y1, 0, d, col); on(-0.92, 0.92, 0, 2.2, 0.02, '#8d7f69'); for (const e of [-1, 1]) { on(Math.min(e * 0.01, e * 0.86), Math.max(e * 0.01, e * 0.86), 0.02, 2.14, 0.04, '#cdbb9d'); slabOn(g, 'gear', s, at, a + e * 0.12 - 0.012, a + e * 0.12 + 0.012, 0.8, 1.35, 0.06, 0.085, '#5a5f61'); } const e0 = s === 'e'; sign(t, t.length > 8 ? 2.7 : 1.5, 0.24, hz ? u : u + (e0 ? 0.02 : -0.02), 2.4, hz ? v + 0.02 : v, hz ? 0 : e0 ? PI / 2 : -PI / 2, { bg: '#ffffff', fg: '#3a4245', px: 768 }); }
  sign('헬스장 · GX룸', 1.5, 0.3, HALL[0] + 0.02, 1.85, -11.9, PI / 2); sign('GX룸', 0.8, 0.22, -1.94, 2.3, -14.9 + 0.15, PI / 2); sign('스크린골프', 1.1, 0.26, 8.76, 1.85, -15.98, 0); sign('스크린골프', 1.1, 0.26, 8.58, 1.85, WAY[1] + 0.75, -PI / 2);

  // ── 골프 로비와 스크린골프 방 ──
  let bag; { const [bu, bv] = TEE, top = SCREEN.y + SCREEN.h, a = bu - SCREEN.w / 2, b = bu + SCREEN.w / 2, v = SCREEN.v, dark = '#23282b', pole = (u, w, y0, y1, r, col) => g.cyl('gear', u, y0, w, r, r, y1 - y0, col, LOW ? 8 : 12);
    // 안내대와 골프백
    pad(g, 5.42, 0, -18.9, 6.1, 1.02, -17.2, BEIGE); g.box('paint', 5.4, 1.02, -18.95, 6.16, 1.06, -17.15, '#f4f1ea'); hit(5.4, -18.95, 6.16, -17.15, 1.06);
    bag = (u, w, col) => { g.cyl('gear', u, 0, w, 0.13, 0.15, 0.82, col, 14); g.cyl('gear', u, 0.8, w, 0.155, 0.155, 0.06, K, 14); for (let i = 0; i < 5; i++) { const q = i * 1.3, x = u + Math.cos(q) * 0.07, z = w + Math.sin(q) * 0.07; pole(x, z, 0.8, 1.02 + (i % 3) * 0.05, 0.007, S); pad(g, x - 0.045, 1.0 + (i % 3) * 0.05, z - 0.025, x + 0.045, 1.06 + (i % 3) * 0.05, z + 0.025, i < 2 ? K : S); } hit(u - 0.16, w - 0.16, u + 0.16, w + 0.16, 1.1); };
    bag(8.25, -19.2, '#7fb5a2'); bag(8.25, -18.7, '#d8604d'); bag(13.3, -23.5, '#5f7f9e');
    // 화면과 테두리, 옆 커튼
    g.box('gear', a - 0.12, 0, v - 0.02, b + 0.12, SCREEN.y, v + 0.1, dark, 's'); g.box('gear', a - 0.12, top, v - 0.02, b + 0.12, BOXH, v + 0.1, dark, 's'); for (const [x0, x1] of [[a - 0.12, a], [b, b + 0.12]]) g.box('gear', x0, SCREEN.y, v - 0.02, x1, top, v + 0.1, dark, 's');
    for (const x of [BOX[0], BOX[2] - 0.06]) for (let i = 0; i < 7; i++) g.box('gear', x, 0, v - 0.25 - i * 0.26, x + 0.06, BOXH, v - 0.03 - i * 0.26, i % 2 ? '#2c3235' : '#30373a', 'u');
    // 타석 매트: 가운데는 치는 매트, 양옆은 서는 매트
    g.box('turf', bu - 1.75, 0, bv - 0.9, bu + 1.75, 0.02, bv + 0.75, '#3f6a37', 'd'); g.box('turf', bu - 0.34, 0.001, bv - 0.72, bu + 0.34, 0.026, bv + 0.6, '#76a95c', 'd'); g.box('paint', bu - 0.36, 0.001, bv - 0.74, bu - 0.34, 0.024, bv + 0.62, '#f4f1ea', 'd'); g.box('paint', bu + 0.34, 0.001, bv - 0.74, bu + 0.36, 0.024, bv + 0.62, '#f4f1ea', 'd'); hit(bu - 1.75, bv - 0.9, bu + 1.75, bv + 0.75, 0.02);
    // 양옆 공 나오는 기계, 천장의 빔프로젝터
    for (const e of [-1, 1]) { const x = bu + e * 2.02; pad(g, x - 0.16, 0, bv - 0.35, x + 0.16, 0.86, bv + 0.1, '#e9e6df'); g.add('gear', new THREE.BoxGeometry(0.3, 0.22, 0.04), x, 0.98, bv - 0.1, K, { rx: -0.5 }); g.add('lampOn', new THREE.PlaneGeometry(0.26, 0.18), x, 0.99, bv - 0.122, '#8fd0b8', { ry: PI, rx: 0.5 }); hit(x - 0.16, bv - 0.35, x + 0.16, bv + 0.1, 1.1); }
    pad(g, bu - 0.2, BOXH - 0.3, bv - 0.3, bu + 0.2, BOXH - 0.12, bv + 0.12, '#e9e6df'); g.box('gear', bu - 0.03, BOXH - 0.13, bv - 0.12, bu + 0.03, BOXH, bv - 0.06, S);
    // 긴 의자와 수납
    g.box('paint', BOX[0], 0, BOX[1], BOX[2], 0.4, BOX[1] + 0.5, BEIGE, 'nwd'); pad(g, BOX[0] + 0.03, 0.4, BOX[1] + 0.02, BOX[2] - 0.03, 0.48, BOX[1] + 0.52, '#6d6257'); pad(g, BOX[0] + 0.03, 0.55, BOX[1], BOX[2] - 0.03, 0.95, BOX[1] + 0.1, '#7a6e62'); hit(BOX[0], BOX[1], BOX[2], BOX[1] + 0.52, 0.48);
  }

  // ── 스크린골프 화면, 골프채, 공 (움직임은 round.js) ──
  const idle = tex(canvas(1024, 624, (x, w, h) => { // 치는 사람이 없을 때 화면에 띄워 두는 그림
    const s = x.createLinearGradient(0, 0, 0, h * 0.62); s.addColorStop(0, '#5f9fd8'); s.addColorStop(1, '#e3f0f5'); x.fillStyle = s; x.fillRect(0, 0, w, h); const wave = (y, a, f, c) => { x.fillStyle = c; x.beginPath(); x.moveTo(0, h); for (let i = 0; i <= w; i += 8) x.lineTo(i, y + Math.sin(i * f + y) * a + Math.sin(i * f * 2.7) * a * 0.4); x.lineTo(w, h); x.fill(); };
    wave(h * 0.52, 20, 0.007, '#9fb9a4'); wave(h * 0.58, 12, 0.012, '#6f9a58'); wave(h * 0.64, 5, 0.006, '#86b257'); x.fillStyle = '#a6d077'; x.beginPath(); x.moveTo(w * 0.3, h); x.quadraticCurveTo(w * 0.5, h * 0.78, w * 0.6, h * 0.66); x.lineTo(w * 0.7, h * 0.66); x.quadraticCurveTo(w * 0.66, h * 0.8, w * 0.82, h); x.fill(); x.fillStyle = '#c3e397'; x.beginPath(); x.ellipse(w * 0.65, h * 0.66, 92, 13, 0, 0, 7); x.fill();
    x.fillStyle = '#f7f7f2'; x.fillRect(w * 0.66, h * 0.44, 5, h * 0.22); x.fillStyle = '#e2583e'; x.beginPath(); x.moveTo(w * 0.66 + 5, h * 0.44); x.lineTo(w * 0.66 + 70, h * 0.475); x.lineTo(w * 0.66 + 5, h * 0.51); x.fill(); x.fillStyle = '#1f4a3d'; x.textAlign = 'center'; x.font = `800 92px ${FONT}`; x.fillText('스크린골프', w * 0.5, h * 0.24); x.font = `600 38px ${FONT}`; x.fillText('타석 앞에 서면 칠 수 있어요', w * 0.5, h * 0.34);
  }), 1, 1, false), view = new THREE.Mesh(new THREE.PlaneGeometry(SCREEN.w, SCREEN.h), new THREE.MeshBasicMaterial({ map: idle })); view.position.set(TEE[0], SCREEN.y + SCREEN.h / 2, SCREEN.v); view.rotation.y = PI; loc.add(view);
  const kit = new THREE.Group(), shaft = new THREE.Group(), heads = ['wood', 'iron', 'putt'].map((k) => { const q = new Geo(); if (k === 'wood') { q.ball('gear', -0.035, 0.02, 0.045, 0.056, 0.034, 0.058, '#2f3437', { d: 3 }); q.box('gear', 0.004, -0.004, 0.005, 0.018, 0.046, 0.086, '#c9d0d1'); } else if (k === 'iron') q.add('gear', new THREE.BoxGeometry(0.013, 0.055, 0.085), 0, 0.022, 0.036, '#c9d0d1', { rz: 0.4 }); else { q.box('gear', -0.022, 0, -0.03, 0.008, 0.026, 0.082, '#c9d0d1'); q.box('gear', -0.008, 0.026, 0.02, -0.004, 0.027, 0.03, '#d8604d'); } return q.build(M, { cast: false }); }); { const q = new Geo(); q.cyl('gear', 0, -1, 0, 0.0055, 0.0075, 1, '#aeb6b8', 8); q.cyl('gear', 0, -0.24, 0, 0.0105, 0.0125, 0.3, '#2b3033', 8); q.build(M, { cast: false, group: shaft }); } kit.add(shaft, ...heads); kit.visible = false; loc.add(kit);
  // 골프채를 손 자리에 맞춘다(p 발 자리와 도는 각도, s actor.swing이 준 손과 채의 방향, y 발밑 높이)
  const hold = (o) => (k, a, s, u, v, ry, y = 0.02) => { o.visible = !!s; if (!s) return; const [shaft, ...heads] = o.children; heads.forEach((h, i) => { h.visible = i === k; }); const z = a.k / 1.76, X = s.X, Yv = s.D.clone().negate(), m = new THREE.Matrix4().makeBasis(X, Yv, new THREE.Vector3().crossVectors(X, Yv)); o.quaternion.setFromRotationMatrix(m).premultiply(new THREE.Quaternion().setFromAxisAngle(UP, ry)); o.position.copy(s.G).applyAxisAngle(UP, ry).add(new THREE.Vector3(u, y, v)); shaft.scale.set(z, s.len, z); for (const h of heads) { h.scale.setScalar(z * 1.15); h.position.y = -s.len; } };
  const pill = new THREE.Mesh(new THREE.SphereGeometry(0.0214, 16, 12), new THREE.MeshBasicMaterial({ color: '#fbfbf8' })); pill.position.set(TEE[0], 0.047, TEE[1]); loc.add(pill); // 매트 위의 공
  const range = buildRange({ g, M, m, loc, hit, lay, pad, bag, sign, kit, hold, pill, space, W, Y });

  // ── 자동문 ──
  const leaf = [0, 1].map((i) => { const q = new Geo(), w = (DOOR[1] - DOOR[0]) / 2, x = DOOR[0] + i * w; q.box('glass', x + 0.03, 0.05, -5.462, x + w - 0.03, HEAD - 0.05, -5.452); for (const [a, b, c, d] of [[x, 0, x + 0.045, HEAD], [x + w - 0.045, 0, x + w, HEAD], [x, 0, x + w, 0.06], [x, HEAD - 0.06, x + w, HEAD]]) q.box('gear', a, b, -5.48, c, d, -5.434, '#5a5f61'); const o = q.build(M, { cast: false }); loc.add(o); return o; }), bolt = hit(DOOR[0], -5.5, DOOR[1], -5.42, HEAD); let t0 = 0;

  // ── 벨트가 도는 러닝머신, 역기, 다른 회원 ──
  const belts = [0, 1].map(() => { const t = tex(canvas(4, 64, (x) => { x.fillStyle = '#23282a'; x.fillRect(0, 0, 4, 64); x.fillStyle = '#4a5357'; x.fillRect(0, 0, 4, 6); })); t.repeat.set(1, 4); const o = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 1.4).rotateX(-PI / 2), m({ map: t, vertexColors: false, roughness: 0.9 })); o.position.set(TREAD[1], 0.203, -7.08); loc.add(o); return o; });
  const iron = new THREE.Group(), plates = []; { const q = new Geo(); bar(q, [-0.92, 0, 0], [0.92, 0, 0], 0.014, S, 10); q.build(M, { cast: false, group: iron }); [[0.2, K], [0.2, '#d8604d'], [0.18, '#e0ab43'], [0.16, '#5f7f9e'], [0.14, '#7fb5a2']].forEach(([r, col], i) => { const p = new Geo(); for (const s of [-1, 1]) disc(p, s * (0.6 + i * 0.055), 0, 0, r, 0.048, col); plates.push(p.build(M, { cast: false })); }); iron.add(...plates); loc.add(iron); }
  const crew = CREW.map(([id, look, u, v, y, d, job, row]) => { const a = makeActor(id, look); a.root.traverse((o) => { o.castShadow = false; }); loc.add(a.root); const q = { a, u, v, y, ry: d > 0 ? 0 : PI, job, row, ph: u }; if (job && job !== 'run') hit(u - 0.2, v - 0.2, u + 0.2, v + 0.2, 1.7); return q; });

  g.build(M, { cast: false, group: loc }); const lid = cover.build(O, { cast: false }); lid.position.copy(loc.position); lid.rotation.copy(loc.rotation);
  { const walls = [...C.WALLS.map((q) => q.slice(0, 4)), ...C.front(-8.8, 9.6, H).filter((q) => !q[2] && q[3] === H).map(([a, b]) => [a, IN, b, FRONT])], dim = (v) => SPOT.map((q) => [...q, v]), side = (q) => (Math.abs(q[3]) > 1 ? [q[5], q[4]] : [q[4], q[5]]), glow = (v) => [...LAMPS, ...GLOW].map((q) => [...q.slice(0, 4), v]);
    useLight(lightMap(W, -14.6, -31.75, { walls, soft: [...C.GEAR.map((q) => { const [x, z] = side(q); return [q[1] - x, q[2] - z, q[1] + x, q[2] + z]; }), SHELF], day: [...C.WIN.map(([a, b]) => [a, IN, b, IN + 0.15, 1]), [DOOR[0], IN, DOOR[1], IN + 0.15, 1], ...glow(0.74), ...dim(0.6), [TEE[0] - 2.2, SCREEN.v - 0.2, TEE[0] + 2.2, SCREEN.v - 0.1, 0.55]], lamp: [...glow(0.86), ...dim(0.7), [TEE[0] - 2.2, SCREEN.v - 0.2, TEE[0] + 2.2, SCREEN.v - 0.1, 0.6]] }), Y, H, light); }

  const at = (u, v, r, text, act, o) => { const [x, z] = C.toWorld(u, v); return { p: [x, Y, z], r, text, act, ...o }; }, P1 = new THREE.Vector3(), P2 = new THREE.Vector3(); let T = 0;
  const api = {
    root, cover: lid, light, items: [
      ...TREAD.filter((u) => u !== TREAD[1]).map((u) => at(u, -7.9, 1.3, PLAY.run.go, () => start('run', [u, PLAY.run.at[1]], [u, PLAY.run.out[1]]))), at(...STAGE, 1.9, PLAY.lift.go, () => start('lift')), at(...PLAY.gx.at, 2.3, PLAY.gx.go, () => start('gx')), at(-4.6, -15.6, 2.2, PLAY.aero.go, () => start('aero')), at(TEE[0], TEE[1] - 0.6, 2.6, '스크린골프 치기', () => start('golf')),
      ...C.SHUT.map(([t, u, v, s]) => at(s === 's' ? u : u + (s === 'e' ? 0.3 : -0.3), s === 's' ? v + 0.3 : v, 1.7, `${t} 문`, () => { sound.latch(); toast(`${t}${(t.charCodeAt(t.length - 1) - 0xac00) % 28 ? '은' : '는'} 아직 문까지만 만들었어요`); })),
    ],
    show(on) { root.visible = on; lid.visible = !on; },
    title: (x, z) => { const [u, v] = C.toLocal(x, z); return `클럽더휴 ${C.within(BOX, u, v, 0.1) ? '스크린골프' : C.within(C.RANGE, u, v, 0.1) ? '골프연습장' : C.within(C.GREEN, u, v, 0.1) ? '퍼팅존' : C.within(LOBBY, u, v, 0.15) ? '골프 로비' : C.within(HALL, u, v, 0.15) || v > IN ? '복도' : C.within(C.GX, u, v) ? 'GX룸' : '헬스장'}`; },
    rest() { iron.scale.setScalar(1); iron.position.set(STAGE[0], 0.227, STAGE[1] + 0.45); iron.rotation.set(0, 0, 0); plates.forEach((p, i) => { p.visible = i < 2; }); belts[1].visible = false; },
    // 역기를 두 손에 맞춰 든다. n번 성공할수록 원판이 늘어난다
    hold(a, n) { const s = a.c.pet ? a.c.h * 0.8 : a.c.h / 1.76; a.hand(0, P1); a.hand(1, P2); loc.worldToLocal(P1); loc.worldToLocal(P2); iron.scale.setScalar(s); iron.position.addVectors(P1, P2).multiplyScalar(0.5); plates.forEach((p, i) => { p.visible = i <= n; }); },
    belt(u, dy) { belts[1].visible = true; belts[1].position.x = u; belts[1].material.map.offset.y -= dy; },
    // 문과 다른 회원. G: 내가 하고 있는 체조나 에어로빅이 있으면 다 같이 맞춰서 한다
    tick(dt, p, G) {
      const [u, v] = C.toLocal(p.x, p.z), near = Math.hypot(u - (DOOR[0] + DOOR[1]) / 2, v - FRONT) < 2.4 && Math.abs(p.y - Y) < 1.4; if (near && !t0 && root.visible) sound.slide(true); t0 = Math.min(1, Math.max(0, t0 + (near ? dt : -dt) / 0.55)); const s = t0 * t0 * (3 - 2 * t0) * 0.84; leaf[0].position.x = -s; leaf[1].position.x = s; bolt.off = t0 > 0.45; if (!root.visible) return; range.tick(dt, u, v);
      const D = G?.k === 'aero' && G; mats.visible = !D;
      T += dt; belts[0].material.map.offset.y -= dt * 4.2; for (const q of crew) { const o = q.a.root; o.visible = D && q.row ? q.row[3] !== D.cam : !!q.job; if (!o.visible) continue;
        if (D && q.row) { const [ru, rv, rd] = q.row, { i, e, len, sg, b } = D, w = i < 0 ? 0 : cue(i), [k, x] = i < 0 ? [0, 0] : sway(e, len); o.position.set(ru + (spot(i) + w * x) * C.PACE * sg, 0, rv); o.rotation.set(0, rd > 0 ? 0 : PI, 0); q.a.act(w ? part(i)[1] : 'jack', k, w * sg * rd, T, b); continue; }
        o.position.set(q.u, q.y, q.v); o.rotation.set(0, q.ry, 0); if (q.job === 'run') q.a.move((q.ph += dt * 9.4), 0.9, false, T); else if (q.job === 'curl') q.a.act('curl', (1 - Math.cos(T * 2.6)) / 2, Math.floor((T * 2.6) / (2 * PI)) % 2 ? 1 : -1); else if (G?.k === 'gx') q.a.act(G.move, G.v, G.f); else q.a.act('squat', (1 - Math.cos(T * 1.9 + q.v)) * 0.36); }
    },
    reflect: (on) => { glassWall.visible = on; },
    range, golf: { ball: pill, show(t) { view.material.map = t || idle; }, stick: hold(kit) }, // 스크린골프. show: 화면에 코스를 띄운다(없으면 대기 그림)
  };
  api.rest(); api.show(false); return api;
}
