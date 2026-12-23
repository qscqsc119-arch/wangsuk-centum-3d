// 실내 빛 지도. 평면 위에서 창문·조명 빛이 벽을 돌아 퍼지는 정도를 풀어 텍스처 한 장에 담는다.
// R 자연광(욕실·복도 상시등 포함) / G 벽·가구 가까이의 그늘 / B 밤 조명 / A 우물천장 간접조명
import * as THREE from 'three';
import { U, LOW } from './kit.js';

const N = LOW ? 144 : 200, SIZE = 30;
// w: 막대(wing), [ox, oz]: 막대 안 좌표에서 지도의 왼쪽 위
export function lightMap(w, ox, oz, { walls, soft = [], day = [], lamp = [], cove = [], open = [] }) {
  const s = N / SIZE, n = N * N, X = new Uint8Array(n), Z = new Uint8Array(n), solid = new Float32Array(n); X.fill(1); Z.fill(1);
  const c = (v, o) => (v - o) * s - 0.5, lo = (v) => Math.max(0, Math.ceil(v)), hi = (v) => Math.min(N - 1, Math.floor(v));
  const raster = (list, on) => { for (const [x0, z0, x1, z1] of list) {
    const a = c(x0, ox), b = c(x1, ox), d = c(z0, oz), e = c(z1, oz);
    for (let j = lo(d); j <= hi(e); j++) for (let i = Math.max(0, Math.floor(a)); i <= hi(b); i++) X[j * N + i] = on; // 오른쪽 칸과의 통로
    for (let i = lo(a); i <= hi(b); i++) for (let j = Math.max(0, Math.floor(d)); j <= hi(e); j++) Z[j * N + i] = on; // 아래 칸과의 통로
  } };
  raster(walls, 0); raster(open, 1);
  const shade = (list, k) => { for (const [x0, z0, x1, z1] of list) for (let j = lo(c(z0, oz) - 0.3); j <= hi(c(z1, oz) + 0.3); j++) for (let i = lo(c(x0, ox) - 0.3); i <= hi(c(x1, ox) + 0.3); i++) solid[j * N + i] = Math.max(solid[j * N + i], k); };
  shade(walls, 1); shade(soft, 0.7); shade(open, 0); for (const [x0, z0, x1, z1] of open) for (let j = lo(c(z0, oz)); j <= hi(c(z1, oz)); j++) for (let i = lo(c(x0, ox)); i <= hi(c(x1, ox)); i++) solid[j * N + i] = 0;
  const solve = (src, len) => {
    const f = new Float32Array(n), fix = new Uint8Array(n), k = 1 / (len * s) ** 2, W = 1.86;
    for (const [x0, z0, x1, z1, v] of src) for (let j = Math.max(0, Math.round(c(z0, oz))); j <= Math.min(N - 1, Math.round(c(z1, oz))); j++) for (let i = Math.max(0, Math.round(c(x0, ox))); i <= Math.min(N - 1, Math.round(c(x1, ox))); i++) { const p = j * N + i; f[p] = Math.max(f[p], v); fix[p] = 1; }
    if (!src.length) return f;
    for (let it = 0; it < 64; it++) for (let q = 0; q < n; q++) { const p = it & 1 ? n - 1 - q : q; if (fix[p]) continue; const i = p % N; let a = 0, m = k; if (i < N - 1 && X[p]) { a += f[p + 1]; m++; } if (i > 0 && X[p - 1]) { a += f[p - 1]; m++; } if (p < n - N && Z[p]) { a += f[p + N]; m++; } if (p >= N && Z[p - N]) { a += f[p - N]; m++; } f[p] += W * (a / m - f[p]); }
    return f;
  };
  const R = solve(day, 3.6), B = solve(lamp, 3.4), A = solve(cove, 2.6);
  // 그늘 번짐
  let g = solid; for (let pass = 0; pass < 2; pass++) { const o = new Float32Array(n); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { let v = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) v += g[Math.min(N - 1, Math.max(0, j + b)) * N + Math.min(N - 1, Math.max(0, i + a))]; o[j * N + i] = v / 9; } g = o; }
  const d = new Uint8Array(n * 4), q = (v) => Math.max(0, Math.min(255, v * 255)); for (let p = 0; p < n; p++) { d[p * 4] = q(R[p]); d[p * 4 + 1] = q(g[p]); d[p * 4 + 2] = q(B[p]); d[p * 4 + 3] = q(A[p]); }
  const t = new THREE.DataTexture(d, N, N); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  // 세계 좌표 → 지도 uv
  const co = Math.cos(w.r), si = Math.sin(w.r), m = new THREE.Matrix3(); m.set(co / SIZE, si / SIZE, (-w.x * co - w.z * si - ox) / SIZE, -si / SIZE, co / SIZE, (w.x * si - w.z * co - oz) / SIZE, 0, 0, 1);
  return { t, m };
}
export function useLight(l, y, h = 2.3, X = U, n = N) { X.plan.value = l.t; X.planM.value.copy(l.m); X.fy.value = y; X.fh.value = h; X.tx.value = 1 / n; }
// 어디서나 고르게 밝은 기본 지도(주차장·승강기 대기 상태)
export function flatLight(r = 0.62, g = 0, b = 0.7) { const t = new THREE.DataTexture(new Uint8Array([r * 255, g * 255, b * 255, 0]), 1, 1); t.needsUpdate = true; return { t, m: new THREE.Matrix3().set(0, 0, 0.5, 0, 0, 0.5, 0, 0, 1) }; }
