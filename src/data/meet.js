// 같이 걷기에서 앱과 서버(server/)가 함께 쓰는 목록. 자리와 아래 목록의 번호로 주고받는다. 직접 쓰는 채팅의 규칙은 chat.js에 있다
export const CHARS = 6; // 캐릭터 가짓수. world/actor.js의 CAST와 같은 차례
// 서로 보이는 곳: 바깥, 주차장, 클럽더휴, 29층 라운지. 로비·엘리베이터·세대는 넣지 않는다(어느 집을 보는지 남이 알 수 없어야 한다)
export const AREAS = ['site', 'park', 'club', 'sky'], SPAN = [[-5.2, 3], [-8.6, 0.6], [-5.2, -1], [85.5, 89]]; // SPAN: 그곳에서 있을 수 있는 높이. 2층 세대는 3.25m부터라 바깥이라고 잘못 보내도 걸러진다
export const fits = (a, x, y, z) => a >= 0 && y >= SPAN[a][0] && y <= (a === 0 && x < -340 && z > 370 ? 9 : SPAN[a][1]) && x > -520 && x < 260 && z > -260 && z < 500; // 단지 둘레와 왕숙역 승강장 끝까지. 왕숙역은 2층 대합실까지 보인다(단지에서 300m 넘게 떨어져 있어 세대와 헷갈리지 않는다)
export const ACT = { run: 1, lift: 2, gx: 3, aero: 4, golf: 5, brew: 6, scope: 7, drone: 8, sit: 9, swing: 10, slide: 11, saw: 12, hi: 13, cheer: 14, heart: 15, hop: 16 }; // 9~12는 앉은 자세, 13부터는 단체 사진의 자세
export const ACTS = ['', '러닝머신 달리는 중', '역기 드는 중', '체조하는 중', '에어로빅 하는 중', '골프 치는 중', '커피 내리는 중', '망원경 보는 중', '위에서 보는 중', '쉬는 중', '그네 타는 중', '미끄럼틀 타는 중', '시소 타는 중', ...Array(4).fill('사진 찍는 중')];
export const POSES = [['hi', '손 흔들기'], ['cheer', '만세'], ['heart', '하트'], ['hop', '폴짝']];
export const SAYS = ['', '안녕하세요!', '반가워요!', '같이 걸어요', '커피 한잔해요', '골프 치러 가요', '먼저 가 볼게요', '메리 크리스마스!', '새해 복 많이 받으세요!', '같이 사진 찍어요!'], CALL = 9; // CALL: 단체 사진에서 이웃을 부르는 말. 받은 사람 화면에 가는 단추가 뜬다
// 이름은 서버가 준 번호로 만든다. 직접 적게 하면 실명이나 동·호수, 욕설이 들어올 수 있다
const LOOK = ['춤추는', '졸린', '신난', '배고픈', '느긋한', '용감한', '반짝이는', '수줍은', '씩씩한', '노래하는', '달리는', '포근한'], WHO = ['루돌프', '눈사람', '고양이', '강아지', '토끼', '펭귄', '다람쥐', '너구리', '오리', '고래', '부엉이', '고슴도치'];
export const NAMES = LOOK.length * WHO.length, nameOf = (n) => `${LOOK[n % LOOK.length]} ${WHO[Math.floor(n / LOOK.length) % WHO.length]}`;
export const josa = (w, a, b) => w + ((w.charCodeAt(w.length - 1) - 44032) % 28 ? a : b); // 받침이 있으면 a, 없으면 b
export const menu = (d = new Date()) => { const m = d.getMonth(), t = d.getDate(); return [1, m === 0 || (m === 11 && t > 25) ? 8 : m === 11 && t > 14 ? 7 : 2, 3, 4, 5, 6]; }; // 화면에 내놓을 인사말. 연말연시에는 하나를 철에 맞게 바꾼다
export const GLYPHS = LOOK.join('') + WHO.join('') + ACTS.join('') + SAYS.join('') + '청홍팀 ·';
