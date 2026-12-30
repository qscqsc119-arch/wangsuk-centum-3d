// 동별 유의사항: 드론뷰에서 동을 고르면 공고문에 나온 자리에 번호 핀이 서고, 하나를 고르면 그 자리로 날아간다. 내용은 data/care.js, 화면은 Care.jsx
import * as THREE from 'three';
import * as D from '../data/site.js';
import { CARE, careOf } from '../data/care.js';
import { label } from '../world/kit.js';
import { get, set } from '../store.js';

const PIN = { bg: '#255a4c', fg: '#ffffff', size: 0.6, weight: 800, radius: 0.5 };
export default class Care {
  static glyphs = CARE.map((q) => q.name).join('');
  constructor(sim) { this.sim = sim; sim.care = this; this.pins = []; }
  async open() { const S = this.sim, dong = S.chosen.dong; if (S.busy) return; S.sunny.close(); if (get().view !== 'drone' || get().eye || get().year !== null) await S.setView('drone'); S.around.show(false); this.dong(dong); }
  close() { if (!get().care) return; set({ care: null }); this.clear(); this.sim.around.show(get().opt.around); }
  clear() { for (const p of this.pins) { p.removeFromParent(); p.material.map.dispose(); p.material.dispose(); } this.pins = []; }
  dong(dong) { // 그 동의 핀을 모두 세우고 한눈에 보이는 자리로 간다
    const S = this.sim, L = careOf(dong), c = D.DONGS[dong], [x, z] = D.toWorld(c.wings[0], c.cores[0].u, -5), n = L.length + 1, m = (k) => (L.reduce((a, q) => a + q.at[k], 0) + (k ? z : x)) / n; set({ care: { dong, at: -1 } }); this.draw(L); const up = Math.max(...L.map((q) => q.y)) - 9; S.orb.to = { x: m(0), y: 6 + up * 0.42, z: m(1), d: (S.cam.aspect < 0.9 ? 215 : 160) + up * 0.75, az: S.orb.az, el: up > 9 ? 0.6 : 0.82 }; // 29층에도 핀이 서는 동은 더 멀리서 본다
  }
  pick(at) { // 핀 하나를 고른다. 한 번 더 고르면 다시 동 전체를 본다
    const S = this.sim, { dong, at: was } = get().care; if (at === was) return this.dong(dong); const q = careOf(dong)[at]; set({ care: { dong, at } }); this.draw(careOf(dong), at);
    S.orb.to = { x: q.at[0], y: q.y - 2, z: q.at[1], d: S.cam.aspect < 0.9 ? 105 : 82, az: S.orb.az, el: 0.62 };
  }
  draw(L, on = -1) {
    this.clear(); L.forEach((q, i) => { const me = i === on, w = me ? q.name.length * 0.62 + 1.5 : 1, m = label(me ? `${i + 1}  ${q.name}` : `${i + 1}`, w, 1, { ...PIN, ...(me && { bg: '#ffffff', fg: '#1f4a3f', size: 0.52 }), px: me ? 512 : 96 }), s = new THREE.Sprite(new THREE.SpriteMaterial({ map: m.material.map, depthTest: false, transparent: true, toneMapped: false, fog: false })); s.k = [w, me ? (this.sim.cam.aspect < 0.9 ? 0.92 : 1.2) : 1]; s.position.set(q.at[0], q.y, q.at[1]); s.renderOrder = me ? 23 : 22; this.sim.scene.add(s); this.pins.push(s); m.geometry.dispose(); m.material.dispose(); });
  }
  tap(x, y) { if (!get().care) return false; const S = this.sim, dong = S.tagAt(x, y); if (dong && S.tags.visible) return this.dong(dong), true; const h = S.ray.intersectObjects(this.pins)[0]; if (h) this.pick(this.pins.indexOf(h.object)); return true; }
  frame() {
    const s = get(); if (!s.care) return; const S = this.sim; if (!S.busy && (s.view !== 'drone' || s.year !== null || s.eye || s.sun)) return this.close();
    const c = S.cam, f = (0.058 * Math.tan((c.fov * Math.PI) / 360) * 2 * (S.cam.aspect < 0.9 ? 0.72 : 1)); for (const p of this.pins) { const h = c.position.distanceTo(p.position) * f; p.scale.set(p.k[0] * p.k[1] * h, p.k[1] * h, 1); } // 멀리서도 같은 크기로 보인다
  }
}
