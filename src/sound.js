// 효과음. 음원 파일 없이 WebAudio로 그때그때 만든다
import { get } from './store.js';

let ac, out, hum;
export const ready = () => ac && ac.state === 'running' && get().sound;
export function tone(f, t, dur, vol, type = 'sine', to) { const o = ac.createOscillator(), g = ac.createGain(), s = ac.currentTime + t; o.type = type; o.frequency.setValueAtTime(f, s); if (to) o.frequency.exponentialRampToValueAtTime(to, s + dur); g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(vol, s + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, s + dur); o.connect(g).connect(out); o.start(s); o.stop(s + dur + 0.02); }
export function air(t, dur, vol, f0, f1, q = 0.8) { const n = Math.floor(ac.sampleRate * dur), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), at = ac.currentTime + t; s.buffer = b; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(f0, at); f.frequency.linearRampToValueAtTime(f1, at + dur); g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(vol, at + dur * 0.25); g.gain.linearRampToValueAtTime(0.0001, at + dur); s.connect(f).connect(g).connect(out); s.start(at); }
export const sound = {
  unlock() { try { if (!ac) { ac = new AudioContext(); out = ac.createGain(); out.gain.value = 0.55; const c = ac.createDynamicsCompressor(); out.connect(c).connect(ac.destination); } ac.resume(); } catch { /* 소리를 못 쓰는 브라우저 */ } },
  button() { if (ready()) { tone(1180, 0, 0.07, 0.09, 'triangle'); tone(1760, 0.012, 0.05, 0.04); } },
  chime(up) { if (ready()) { const [a, b] = up ? [659, 880] : [880, 659]; for (const [f, t] of [[a, 0], [b, 0.34]]) { tone(f, t, 1.25, 0.2); tone(f * 2, t, 0.7, 0.05); tone(f * 3.01, t, 0.35, 0.02); } } },
  slide(open) { if (ready()) { air(0, 0.95, 0.075, open ? 380 : 620, open ? 700 : 360); tone(open ? 92 : 78, open ? 0.02 : 0.86, 0.16, 0.12); } },
  lock() { if (ready()) { [988, 1319, 1568].forEach((f, i) => tone(f, i * 0.085, 0.1, 0.07, 'triangle')); air(0.3, 0.16, 0.12, 900, 300, 1.4); } },
  latch() { if (ready()) { air(0, 0.1, 0.12, 1400, 500, 1.2); tone(120, 0.03, 0.12, 0.1); } },
  bells() { if (ready()) [[1568, 0], [2093, 0.09], [1760, 0.18], [2637, 0.3]].forEach(([f, t]) => { tone(f, t, 0.9, 0.09); tone(f * 2.76, t, 0.3, 0.03); }); }, // 트리 불빛을 바꿀 때 작은 종소리
  jingle(v = 1) { if (v > 0.02 && ready()) { [[4310, 0], [5270, 0.014], [6480, 0.032], [4870, 0.058]].forEach(([f, t]) => tone(f, t, 0.17, 0.045 * v, 'triangle')); air(0, 0.08, 0.06 * v, 6600, 8400, 1.6); } }, // 썰매 방울
  // 헬스장: 박자(약·강), 맞춤, 놓침, 발소리
  tick(on) { if (ready()) { if (on) { tone(150, 0, 0.16, 0.3, 'sine', 46); air(0, 0.05, 0.05, 5200, 7600, 1.2); } else air(0, 0.035, 0.035, 7000, 8200, 1.4); } },
  hit(n, iron) { if (ready()) { const f = [523, 587, 659, 784, 880][n % 5]; tone(f, 0, 0.22, 0.13, 'triangle'); tone(f * 2, 0.01, 0.12, 0.04); if (iron) { tone(1730, 0, 0.16, 0.05, 'square'); tone(2610, 0.012, 0.2, 0.035); } } },
  // 에어로빅 음악: 한 동작(두 박)을 t초 뒤부터 len초 동안. 여덟 동작(네 마디)마다 되풀이하고, 안무가 바뀔 때마다 악기가 는다. 시작 전(i < 0)에는 북과 박수만
  groove(i, t, len) {
    if (!ready()) return; const b = len / 2, k = i & 7, lv = i < 0 ? -1 : i >> 3, [r, ...ch] = [[110, 440, 523, 659], [87.3, 440, 523, 698], [130.8, 392, 523, 659], [98, 392, 494, 587]][k >> 1], mel = [[880, 0, 784, 659], [0, 784, 659, 0], [698, 0, 880, 1047], [0, 880, 698, 0], [784, 0, 659, 784], [1047, 0, 784, 0], [988, 0, 784, 587], [784, 880, 988, 0]][k];
    for (const j of [0, 1]) { const s = t + j * b; tone(150, s, 0.15, 0.5, 'sine', 44); air(s, 0.02, 0.24, 2400, 1600, 1); air(s + b / 2, 0.05, 0.14, 7600, 9000, 0.8); if (j) air(s, 0.12, 0.36, 1300, 2100, 0.8); if (lv < 0) continue;
      tone(r, s, b * 0.42, 0.28, 'triangle'); tone(r * 2, s + b / 2, b * 0.4, 0.24, 'triangle'); for (const f of ch) tone(f, s + b / 2, b * 0.38, 0.1, 'square'); if (lv > 1) for (const h of [0.25, 0.75]) air(s + b * h, 0.03, 0.07, 8600, 9600, 1); }
    if (lv > 0) mel.forEach((f, j) => f && tone(f, t + (j * b) / 2, b * 0.46, 0.34, 'triangle'));
  },
  // 스크린골프: 휘두르는 바람, 치는 소리(0 우드, 1 아이언, 2 퍼터), 떨어지는 소리, 나무, 홀컵, 물, 박수
  swing(p) { if (ready()) air(0, 0.26, 0.1 + 0.12 * p, 420, 2400, 0.7); },
  shot(k, p) { if (!ready()) return; if (k === 2) { tone(1480, 0, 0.06, 0.3, 'triangle', 880); tone(320, 0, 0.05, 0.14, 'sine', 180); air(0, 0.03, 0.18, 2200, 1200, 1); return; } const v = 0.6 + 0.4 * p; tone(k ? 1500 : 2350, 0, k ? 0.05 : 0.09, 0.26 * v, 'triangle', k ? 700 : 1500); if (!k) tone(3520, 0, 0.12, 0.07 * v, 'sine', 3300); tone(k ? 210 : 260, 0, 0.09, 0.42 * v, 'sine', 70); air(0, 0.045, 0.5 * v, 3400, 1500, 0.8); if (k) air(0.012, 0.1, 0.16 * v, 900, 380, 0.7); },
  land(on) { if (!ready()) return; if (on === 'sand') air(0, 0.2, 0.2, 1900, 600, 0.6); else { tone(120, 0, 0.1, 0.2, 'sine', 52); air(0, 0.05, 0.07, 800, 300, 0.9); } },
  knock() { if (ready()) { tone(420, 0, 0.06, 0.24, 'triangle', 240); tone(300, 0.09, 0.05, 0.12, 'triangle', 190); air(0, 0.35, 0.1, 3200, 5200, 0.6); } },
  cup(pole) { if (ready()) { if (pole) return tone(1900, 0, 0.14, 0.24, 'triangle', 1750); [[620, 0], [500, 0.07], [560, 0.13], [430, 0.18], [470, 0.22]].forEach(([f, t], i) => { tone(f, t, 0.06, 0.42 - i * 0.06, 'triangle', f * 0.8); air(t, 0.02, 0.12, 1800, 1200, 1); }); } },
  splash() { if (ready()) { air(0, 0.5, 0.34, 1100, 320, 0.5); air(0.07, 0.65, 0.16, 2800, 900, 0.6); tone(190, 0, 0.2, 0.2, 'sine', 60); for (let i = 0; i < 9; i++) { const f = 320 + Math.random() * 460; tone(f, 0.14 + i * 0.055 + Math.random() * 0.03, 0.05 + Math.random() * 0.03, 0.13 - i * 0.01, 'sine', f * 1.9); } } },
  clap(n) { // 여러 사람이 저마다의 빠르기로 치는 손뼉을 한 줄에 섞는다
    if (!ready()) return; const R = ac.sampleRate, T = 0.9 + 0.7 * n, b = ac.createBuffer(1, Math.ceil(R * T), R), d = b.getChannelData(0), s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    for (let p = 0; p < 8 * n; p++) { const w = 0.19 + Math.random() * 0.1, v = 0.25 + Math.random() * 0.5, k = 0.2 + Math.random() * 0.4, e = R * (0.005 + Math.random() * 0.008); for (let t = Math.random() * 0.25; t < T - 0.13; t += w * (0.88 + Math.random() * 0.24)) { const z = Math.floor(t * R), a = v * (1 - t / T) ** 0.7; for (let i = 0, c = 0; i < R * 0.12; i++) { c += (Math.random() * 2 - 1 - c) * k; d[z + i] += c * a * (Math.exp(-i / e) + 0.16 * Math.exp(-i / (R * 0.045))); } } }
    s.buffer = b; f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = 0.45; g.gain.value = 1.1 / Math.sqrt(n); s.connect(f).connect(g).connect(out); s.start(ac.currentTime + 0.3);
  },
  snow(v) { if (v > 0.03 && ready()) { air(0, 0.17, 0.42 * v, 1500, 480, 0.5); tone(150, 0, 0.08, 0.24 * v, 'sine', 58); } }, // 눈덩이가 퍽 부서진다
  // 설날: 가야금처럼 튕기는 소리(음 번호는 솔라도레미솔라), 널이 땅을 치는 소리
  pluck(list) { if (ready()) list.forEach((n, i) => { const f = [392, 440, 523.3, 587.3, 659.3, 784, 880][n], t = i * 0.13; tone(f * 1.02, t, 0.75, 0.13, 'triangle', f * 0.996); tone(f * 2.01, t, 0.3, 0.05, 'sawtooth'); tone(f * 3.02, t, 0.12, 0.03); }); },
  plank(v) { if (v > 0.03 && ready()) { tone(210, 0, 0.09, 0.4 * v, 'triangle', 96); tone(88, 0, 0.16, 0.5 * v, 'sine', 48); air(0, 0.05, 0.18 * v, 900, 380, 0.8); } },
  // 새해: 마지막 10초, 0시의 큰 종, 불꽃이 솟는 소리와 터지는 소리(late초 뒤, sizzle이면 자글자글)
  count(n) { if (ready()) { const f = n > 3 ? 660 : 880; tone(f, 0, 0.22, 0.22, 'triangle'); tone(f * 2, 0, 0.12, 0.06); tone(120, 0, 0.18, 0.26, 'sine', 60); } },
  gong() { if (ready()) for (const [k, v, d] of [[1, 0.42, 6.5], [2.02, 0.2, 5], [2.41, 0.12, 4], [3.03, 0.09, 3], [4.22, 0.05, 2]]) tone(104 * k, 0, d, v); },
  rise(v) { if (v > 0.03 && ready()) { tone(340, 0, 1.25, 0.05 * v, 'sine', 1500); air(0, 1.3, 0.09 * v, 900, 3600, 1.2); } },
  boom(v, late, sizzle) {
    if (v < 0.03 || !ready()) return; tone(92, late, 0.55, 0.62 * v, 'sine', 30); air(late, 0.32, 0.5 * v, 900, 140, 0.5); air(late + 0.06, 1.3, 0.13 * v, 260, 90, 0.5); if (!sizzle) return;
    const R = ac.sampleRate, T = 1.7, b = ac.createBuffer(1, R * T, R), d = b.getChannelData(0), s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); for (let i = 0; i < 150; i++) { const z = Math.floor(Math.random() ** 0.8 * (T - 0.02) * R), a = (0.3 + Math.random() * 0.7) * (1 - z / d.length); for (let j = 0; j < 160; j++) d[z + j] += (Math.random() * 2 - 1) * a * Math.exp(-j / 34); }
    s.buffer = b; f.type = 'highpass'; f.frequency.value = 2600; g.gain.value = 0.2 * v; s.connect(f).connect(g).connect(out); s.start(ac.currentTime + late + 0.35);
  },
  miss() { if (ready()) { tone(196, 0, 0.26, 0.13, 'triangle', 98); air(0, 0.16, 0.07, 520, 180, 1.1); } },
  shutter() { if (ready()) { air(0, 0.03, 0.5, 5200, 2600, 0.9); tone(1900, 0, 0.025, 0.1, 'square', 900); air(0.085, 0.05, 0.42, 3600, 1500, 0.8); tone(180, 0.085, 0.05, 0.16, 'sine', 80); } }, // 찰칵
  step() { if (ready()) air(0, 0.07, 0.055, 260, 150, 1); },
  hum(dir) { // 1 올라감 / -1 내려감 / 0 멈춤
    if (hum) { const h = hum; hum = null; const t = ac.currentTime; h.g.gain.cancelScheduledValues(t); h.g.gain.setTargetAtTime(0, t, 0.22); h.o.forEach((o) => { o.frequency.setTargetAtTime(o.base * 0.86, t, 0.3); o.stop(t + 1.2); }); }
    if (!dir || !ready()) return; const g = ac.createGain(), f = ac.createBiquadFilter(), t = ac.currentTime; f.type = 'lowpass'; f.frequency.value = 420; g.gain.value = 0; g.gain.setTargetAtTime(0.13, t, 0.5); f.connect(g).connect(out);
    hum = { g, o: [58, 87.4, 116.5, 174].map((b, i) => { const o = ac.createOscillator(), v = ac.createGain(); o.type = i % 2 ? 'triangle' : 'sine'; o.base = b * (dir > 0 ? 1.1 : 0.96); v.gain.value = [0.6, 0.28, 0.3, 0.1][i]; o.frequency.setValueAtTime(o.base * 0.82, t); o.frequency.setTargetAtTime(o.base, t, 0.55); o.connect(v).connect(f); o.start(); return o; }) };
  },
};
