// 트리 가까이 가면 오르골 캐럴이, 설날 광장에서는 가야금과 장구 소리가 작게 들린다. 멀어지거나 소리를 끄면 멈추고, 다시 가면 다음 곡부터
import { get } from '../store.js';
import { air, ready, tone } from '../sound.js';
import { LAWN } from '../data/site.js';
import { SONGS, garak, score } from '../carol.js';
import { SAY } from '../data/tree.js';
import { SAY as SEOL } from '../data/seol.js';

export default class Carol {
  static glyphs = [SAY, SEOL].flatMap((s) => Object.values(s)).flat().join('') + '복'; // 산타와 루돌프(world/santa.js), 설날 양들(world/seol.js)의 말풍선
  constructor(sim) { this.sim = sim; this.k = -1; this.vol = 0; }
  frame(dt, p) {
    const g = get(), now = performance.now() / 1000, d = Math.hypot(p.x - LAWN.c[0], p.z - LAWN.c[1]), seol = this.sim.seol.on, on = (g.snow || seol) && g.screen === 'play' && g.view === 'walk' && this.sim.area === 'site' && !this.sim.ny?.loud;
    this.vol += ((on ? Math.max(0, Math.min(1, (36 - d) / 20)) : 0) - this.vol) * Math.min(1, dt * 2);
    if (!ready() || this.vol < 0.03 || seol !== this.seol) { this.s = null; this.seol = seol; return; }
    if (!this.s || now > this.t0 + this.s.len + 2.5 || now - this.last > 0.6) { this.s = seol ? garak() : score((this.k = (this.k + 1) % SONGS.length)); this.t0 = now + 0.2; this.i = 0; }
    for (this.last = now; this.i < this.s.notes.length && this.t0 + this.s.notes[this.i][0] < now + 0.12; this.i++) { const [t, f, v] = this.s.notes[this.i], at = Math.max(0, this.t0 + t - now), q = v * this.vol; if (f === 1) tone(112, at, 0.24, 0.17 * q, 'sine', 62); else if (f === 2) { air(at, 0.045, 0.06 * q, 1900, 1100, 1.3); tone(430, at, 0.05, 0.05 * q, 'triangle', 310); } else if (seol) { tone(f * 1.012, at, 0.85, 0.085 * q, 'triangle', f * 0.998); tone(f * 2.01, at, 0.28, 0.022 * q, 'sawtooth'); } else tone(f, at, 1.3, 0.075 * q); if (seol) continue; tone(f * 3.01, at, 0.25, 0.02 * q); }
  }
}
