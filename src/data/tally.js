// 방문자 수와 오류 세기. 앱은 아래 이름만 보내고, 서버는 날짜마다 그 이름이 몇 번 왔는지만 남긴다. 여기 없는 이름은 모두 버린다
// open 연 횟수, day 그날 처음 연 기기, new 이 기기에서 처음, ios·and·pc 그날 들어온 기기 종류, ready 3D까지 다 뜸, home 홈 화면에서 엶, kakao 카톡 안에서 열림, out 카톡에서 브라우저로 넘어옴, stay 카톡 안에서 그냥 봄
const NAMES = ['open', 'day', 'new', 'ios', 'and', 'pc', 'ready', 'home', 'kakao', 'out', 'stay'];
const CHIP = /^(slow|lost|fail):[\w-]{1,24}$/, BUG = /^e:(ios|and|pc):[A-Za-z]{1,30}@[\w-]{1,40}\.js:\d{1,6}:\d{1,8}$/; // 느려서 화질을 낮춤·그래픽 메모리가 모자라 멈춤·3D를 못 띄움은 그래픽칩 이름과, 코드 오류는 종류와 우리 파일의 자리로 센다
export const marks = (raw) => (typeof raw === 'string' && raw.length < 500 ? [...new Set(raw.split(' '))].filter((k) => NAMES.includes(k) || CHIP.test(k) || BUG.test(k)).slice(0, 9) : []);
export const kst = (t = Date.now()) => new Date(t + 324e5).toISOString().slice(0, 10); // 한국 날짜
export const os = (ua, touch) => (/iPhone|iPad|iPod/.test(ua) || (/Mac/.test(ua) && touch > 1) ? 'ios' : /Android/.test(ua) ? 'and' : 'pc');
export const chip = (gpu) => (/Adreno[ ()A-Z]*\d+|(Mali|Immortalis)-\w+|Xclipse \d+|PowerVR|Apple|NVIDIA|Radeon|Intel|SwiftShader/i.exec(gpu || '')?.[0] || 'etc').replace(/\(TM\)/i, '').replace(/ +/g, '-');
export const bug = (e, where) => { const m = /\/assets\/([\w-]+\.js):(\d+):(\d+)/.exec(e?.stack || ''); return m ? `e:${where}:${/^[A-Za-z]{1,30}$/.test(e.name) ? e.name : 'Error'}@${m[1]}:${m[2]}:${m[3]}` : ''; }; // 오류 글에는 무엇이 들었을지 몰라 보내지 않는다. 브라우저에 깔린 다른 프로그램의 오류도 뺀다
