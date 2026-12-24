// 트리 옆 오르골 캐럴. 저작권이 끝난 옛 곡(징글벨 1857, 소나무야 1824, 고요한 밤 1818)의 멜로디만 적어 두고 코드로 연주한다
// 멜로디: 음이름:박자 (b는 반음 내림). 반주: 화음이름:박자. bpm은 1박(고요한 밤은 8분음표)의 빠르기
export const SONGS = [
  { name: '징글벨', bpm: 176, tune: 'E5:1 E5:1 E5:2 E5:1 E5:1 E5:2 E5:1 G5:1 C5:1.5 D5:.5 E5:4 F5:1 F5:1 F5:1.5 F5:.5 F5:1 E5:1 E5:1 E5:.5 E5:.5 E5:1 D5:1 D5:1 E5:1 D5:2 G5:2 E5:1 E5:1 E5:2 E5:1 E5:1 E5:2 E5:1 G5:1 C5:1.5 D5:.5 E5:4 F5:1 F5:1 F5:1.5 F5:.5 F5:1 E5:1 E5:1 E5:.5 E5:.5 G5:1 G5:1 F5:1 D5:1 C5:4', chords: 'C:4 C:4 C:4 C:4 F:4 C:4 D:4 G:4 C:4 C:4 C:4 C:4 F:4 C:4 G:4 C:4' },
  { name: '소나무야', bpm: 104, tune: 'C5:1 F5:.75 F5:.25 F5:1 G5:1 A5:.75 A5:.25 A5:1.5 A5:.5 G5:.5 A5:.5 Bb5:1 E5:1 G5:1 F5:1.5 C6:.5 C6:.5 A5:.5 D6:1.5 C6:.5 C6:.5 Bb5:.5 Bb5:1.5 Bb5:.5 Bb5:.5 G5:.5 C6:1.5 Bb5:.5 Bb5:.5 A5:.5 A5:1 C5:1 F5:.75 F5:.25 F5:1 G5:1 A5:.75 A5:.25 A5:1.5 A5:.5 G5:.5 A5:.5 Bb5:1 E5:1 G5:1 F5:2', chords: '-:1 F:3 F:3 C:3 F:3 F:3 Bb:3 C:3 F:3 F:3 F:3 C:3 F:3' },
  { name: '고요한 밤', bpm: 138, tune: 'G5:1.5 A5:.5 G5:1 E5:3 G5:1.5 A5:.5 G5:1 E5:3 D6:2 D6:1 B5:3 C6:2 C6:1 G5:3 A5:2 A5:1 C6:1.5 B5:.5 A5:1 G5:1.5 A5:.5 G5:1 E5:3 A5:2 A5:1 C6:1.5 B5:.5 A5:1 G5:1.5 A5:.5 G5:1 E5:3 D6:2 D6:1 F6:1.5 D6:.5 B5:1 C6:3 E6:3 C6:1 G5:1 E5:1 G5:1.5 F5:.5 D5:1 C5:6', chords: 'C:6 C:6 G:6 C:6 F:6 C:6 F:6 C:6 G:6 C:6 C:3 G:3 C:6' },
];
const N = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export const hz = (s) => { const m = /^([A-G])(b?)(\d)$/.exec(s); return 440 * 2 ** ((N[m[1]] - (m[2] ? 1 : 0) + m[3] * 12 - 57) / 12); };
const beats = (s) => { let t = 0; return s.split(' ').map((q) => { const [n, b] = q.split(':'), r = { n, t, b: +b }; t += +b; return r; }); };
// 한 곡을 [초, 진동수, 세기] 목록으로 푼다. 반주는 화음 음을 한 박씩 굴린다
export function score(k) {
  const S = SONGS[k], q = 60 / S.bpm, tune = beats(S.tune), chords = beats(S.chords), out = tune.map((n) => [n.t * q, hz(n.n), 1]), last = tune[tune.length - 1];
  for (const c of chords) if (c.n !== '-') { const root = hz(c.n + 3); for (let i = 0; i < c.b; i++) out.push([(c.t + i) * q, root * (i === 0 ? 1 : 2 ** ((i % 2 ? 4 : 7) / 12) * 2), i === 0 ? 0.5 : 0.26]); }
  return { notes: out.sort((a, b) => a[0] - b[0]), len: (last.t + last.b) * q };
}
