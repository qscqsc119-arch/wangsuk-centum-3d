// 효과음. 음원 파일 없이 WebAudio로 그때그때 만든다
import { get } from './store.js';

let ac, out, hum;
const ready = () => ac && ac.state === 'running' && get().sound;
function tone(f, t, dur, vol, type = 'sine', to) { const o = ac.createOscillator(), g = ac.createGain(), s = ac.currentTime + t; o.type = type; o.frequency.setValueAtTime(f, s); if (to) o.frequency.exponentialRampToValueAtTime(to, s + dur); g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(vol, s + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, s + dur); o.connect(g).connect(out); o.start(s); o.stop(s + dur + 0.02); }
function air(t, dur, vol, f0, f1, q = 0.8) { const n = Math.floor(ac.sampleRate * dur), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), at = ac.currentTime + t; s.buffer = b; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(f0, at); f.frequency.linearRampToValueAtTime(f1, at + dur); g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(vol, at + dur * 0.25); g.gain.linearRampToValueAtTime(0.0001, at + dur); s.connect(f).connect(g).connect(out); s.start(at); }
export const sound = {
  unlock() { try { if (!ac) { ac = new AudioContext(); out = ac.createGain(); out.gain.value = 0.55; const c = ac.createDynamicsCompressor(); out.connect(c).connect(ac.destination); } ac.resume(); } catch { /* 소리를 못 쓰는 브라우저 */ } },
  button() { if (ready()) { tone(1180, 0, 0.07, 0.09, 'triangle'); tone(1760, 0.012, 0.05, 0.04); } },
  chime(up) { if (ready()) { const [a, b] = up ? [659, 880] : [880, 659]; for (const [f, t] of [[a, 0], [b, 0.34]]) { tone(f, t, 1.25, 0.2); tone(f * 2, t, 0.7, 0.05); tone(f * 3.01, t, 0.35, 0.02); } } },
  slide(open) { if (ready()) { air(0, 0.95, 0.075, open ? 380 : 620, open ? 700 : 360); tone(open ? 92 : 78, open ? 0.02 : 0.86, 0.16, 0.12); } },
  lock() { if (ready()) { [988, 1319, 1568].forEach((f, i) => tone(f, i * 0.085, 0.1, 0.07, 'triangle')); air(0.3, 0.16, 0.12, 900, 300, 1.4); } },
  latch() { if (ready()) { air(0, 0.1, 0.12, 1400, 500, 1.2); tone(120, 0.03, 0.12, 0.1); } },
  hum(dir) { // 1 올라감 / -1 내려감 / 0 멈춤
    if (hum) { const h = hum; hum = null; const t = ac.currentTime; h.g.gain.cancelScheduledValues(t); h.g.gain.setTargetAtTime(0, t, 0.22); h.o.forEach((o) => { o.frequency.setTargetAtTime(o.base * 0.86, t, 0.3); o.stop(t + 1.2); }); }
    if (!dir || !ready()) return; const g = ac.createGain(), f = ac.createBiquadFilter(), t = ac.currentTime; f.type = 'lowpass'; f.frequency.value = 420; g.gain.value = 0; g.gain.setTargetAtTime(0.13, t, 0.5); f.connect(g).connect(out);
    hum = { g, o: [58, 87.4, 116.5, 174].map((b, i) => { const o = ac.createOscillator(), v = ac.createGain(); o.type = i % 2 ? 'triangle' : 'sine'; o.base = b * (dir > 0 ? 1.1 : 0.96); v.gain.value = [0.6, 0.28, 0.3, 0.1][i]; o.frequency.setValueAtTime(o.base * 0.82, t); o.frequency.setTargetAtTime(o.base, t, 0.55); o.connect(v).connect(f); o.start(); return o; }) };
  },
};
