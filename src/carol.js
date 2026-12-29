// 트리 옆 오르골 캐럴. 저작권이 끝난 옛 곡(징글벨 1857, 소나무야 1824, 고요한 밤 1818)의 멜로디만 적어 두고 코드로 연주한다
// 멜로디: 음이름:박자 (b는 반음 내림). 반주: 화음이름:박자. bpm은 1박(고요한 밤은 8분음표)의 빠르기
export const SONGS = [
  { name: '징글벨', bpm: 176, tune: 'E5:1 E5:1 E5:2 E5:1 E5:1 E5:2 E5:1 G5:1 C5:1.5 D5:.5 E5:4 F5:1 F5:1 F5:1.5 F5:.5 F5:1 E5:1 E5:1 E5:.5 E5:.5 E5:1 D5:1 D5:1 E5:1 D5:2 G5:2 E5:1 E5:1 E5:2 E5:1 E5:1 E5:2 E5:1 G5:1 C5:1.5 D5:.5 E5:4 F5:1 F5:1 F5:1.5 F5:.5 F5:1 E5:1 E5:1 E5:.5 E5:.5 G5:1 G5:1 F5:1 D5:1 C5:4', chords: 'C:4 C:4 C:4 C:4 F:4 C:4 D:4 G:4 C:4 C:4 C:4 C:4 F:4 C:4 G:4 C:4' },
  { name: '소나무야', bpm: 104, tune: 'C5:1 F5:.75 F5:.25 F5:1 G5:1 A5:.75 A5:.25 A5:1.5 A5:.5 G5:.5 A5:.5 Bb5:1 E5:1 G5:1 F5:1.5 C6:.5 C6:.5 A5:.5 D6:1.5 C6:.5 C6:.5 Bb5:.5 Bb5:1.5 Bb5:.5 Bb5:.5 G5:.5 C6:1.5 Bb5:.5 Bb5:.5 A5:.5 A5:1 C5:1 F5:.75 F5:.25 F5:1 G5:1 A5:.75 A5:.25 A5:1.5 A5:.5 G5:.5 A5:.5 Bb5:1 E5:1 G5:1 F5:2', chords: '-:1 F:3 F:3 C:3 F:3 F:3 Bb:3 C:3 F:3 F:3 F:3 C:3 F:3' },
  { name: '고요한 밤', bpm: 138, tune: 'G5:1.5 A5:.5 G5:1 E5:3 G5:1.5 A5:.5 G5:1 E5:3 D6:2 D6:1 B5:3 C6:2 C6:1 G5:3 A5:2 A5:1 C6:1.5 B5:.5 A5:1 G5:1.5 A5:.5 G5:1 E5:3 A5:2 A5:1 C6:1.5 B5:.5 A5:1 G5:1.5 A5:.5 G5:1 E5:3 D6:2 D6:1 F6:1.5 D6:.5 B5:1 C6:3 E6:3 C6:1 G5:1 E5:1 G5:1.5 F5:.5 D5:1 C5:6', chords: 'C:6 C:6 G:6 C:6 F:6 C:6 F:6 C:6 G:6 C:6 C:3 G:3 C:6' },
];
// 설날 광장의 가락: 솔라도레미 다섯 음으로 새로 지은 여덟 장단. 한 칸은 8분음표이고 장구는 자진모리(덩, 덩, 덩-덕, 쿵덕)
const GARAK = 'G4:3 C5:3 D5:2 C5:1 A4:3 C5:3 D5:2 E5:1 D5:3 C5:3 E5:3 E5:2 D5:1 C5:2 D5:1 C5:1 A4:2 G4:3 A4:2 C5:1 G4:6 C5:2 D5:1 E5:3 G5:3 E5:2 D5:1 E5:2 D5:1 C5:3 D5:2 C5:1 A4:3 G4:2 A4:1 C5:3 D5:2 E5:1 D5:2 C5:1 C5:12';
const N = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export const hz = (s) => { const m = /^([A-G])(b?)(\d)$/.exec(s); return 440 * 2 ** ((N[m[1]] - (m[2] ? 1 : 0) + m[3] * 12 - 57) / 12); };
const beats = (s) => { let t = 0; return s.split(' ').map((q) => { const [n, b] = q.split(':'), r = { n, t, b: +b }; t += +b; return r; }); };
export function garak() { // [초, 진동수, 세기]. 진동수가 1이면 장구의 북편, 2면 채편. 앞뒤 두 장단은 장구만 친다
  const q = 0.178, out = beats(GARAK).map((n) => [(n.t + 24) * q, hz(n.n), 1]); for (let i = 0; i < 12; i++) for (const [t, f, v] of [[0, 1, 1], [0, 2, 0.8], [3, 1, 0.8], [3, 2, 0.6], [6, 1, 0.9], [6, 2, 0.7], [8, 2, 0.45], [9, 1, 0.7], [10, 2, 0.6]]) out.push([(i * 12 + t) * q, f, v]);
  return { notes: out.sort((a, b) => a[0] - b[0]), len: 144 * q };
}
// 한 곡을 [초, 진동수, 세기] 목록으로 푼다. 반주는 화음 음을 한 박씩 굴린다
export function score(k) {
  const S = SONGS[k], q = 60 / S.bpm, tune = beats(S.tune), chords = beats(S.chords), out = tune.map((n) => [n.t * q, hz(n.n), 1]), last = tune[tune.length - 1];
  for (const c of chords) if (c.n !== '-') { const root = hz(c.n + 3); for (let i = 0; i < c.b; i++) out.push([(c.t + i) * q, root * (i === 0 ? 1 : 2 ** ((i % 2 ? 4 : 7) / 12) * 2), i === 0 ? 0.5 : 0.26]); }
  return { notes: out.sort((a, b) => a[0] - b[0]), len: (last.t + last.b) * q };
}
