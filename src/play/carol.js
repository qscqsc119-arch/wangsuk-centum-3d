// 트리 가까이 가면 오르골 캐럴이 작게 들린다. 멀어지거나 소리를 끄면 멈추고, 다시 가면 다음 곡부터
import { get } from '../store.js';
import { ready, tone } from '../sound.js';
import { LAWN } from '../data/site.js';
import { SONGS, score } from '../carol.js';
import { SAY } from '../data/tree.js';

export default class Carol {
  static glyphs = Object.values(SAY).flat().join(''); // 산타와 루돌프의 말풍선(world/santa.js)
  constructor(sim) { this.sim = sim; this.k = -1; this.vol = 0; }
  frame(dt, p) {
    const g = get(), now = performance.now() / 1000, d = Math.hypot(p.x - LAWN.c[0], p.z - LAWN.c[1]), on = g.snow && g.screen === 'play' && g.view === 'walk' && this.sim.area === 'site' && !this.sim.ny?.loud;
    this.vol += ((on ? Math.max(0, Math.min(1, (36 - d) / 20)) : 0) - this.vol) * Math.min(1, dt * 2);
    if (!ready() || this.vol < 0.03) { this.s = null; return; }
    if (!this.s || now > this.t0 + this.s.len + 2.5 || now - this.last > 0.6) { this.k = (this.k + 1) % SONGS.length; this.s = score(this.k); this.t0 = now + 0.2; this.i = 0; }
    for (this.last = now; this.i < this.s.notes.length && this.t0 + this.s.notes[this.i][0] < now + 0.12; this.i++) { const [t, f, v] = this.s.notes[this.i], at = Math.max(0, this.t0 + t - now), q = v * this.vol; tone(f, at, 1.3, 0.075 * q); tone(f * 3.01, at, 0.25, 0.02 * q); }
  }
}
