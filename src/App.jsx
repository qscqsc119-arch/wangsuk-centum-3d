import { useEffect, useRef, useState } from 'react';
import { Sim } from './engine.js';
import { get, keepOpt, set, toast, useStore } from './store.js';
import { sound } from './sound.js';
import { count, crash, OS } from './tally.js';
import Golf from './Golf.jsx';
import { Chip, Meet } from './Meet.jsx';
import { Ox, Pick } from './Ox.jsx';
import { Big, Cheer, NewYear, News } from './NewYear.jsx';
import { Call, Finder, Photo } from './Photo.jsx';
import Mine, { Rule } from './Mine.jsx';
import Compare from './Compare.jsx';
import Years from './Years.jsx';
import Records, { Rank } from './Records.jsx';
import Order, { Navi, Phone, Snap } from './Rider.jsx';
import Size, { SizeRule } from './Size.jsx';
import Paper from './Paper.jsx';
import { cash } from './data/rider.js';
import qr from './assets/qr.svg';
import { nameOf } from './data/meet.js';
import How, { add, CAN } from './Install.jsx';
import { CAST } from './world/actor.js';
import Pets from './Pets.jsx';
import Sun from './Sun.jsx';
import Care from './Care.jsx';
import Picks from './Picks.jsx';
import { COUNTED, vote } from './picks.js';
import * as D from './data/site.js';
import { UNTIL } from './data/seol.js';
import { HEAR } from './data/chat.js';
import { kept } from './data/mine.js';
import { BASE, bill, CATS, changed, fitOpt, OPTIONS, pack, PLAIN, price, tagOf, total, TYPES, won } from './data/options.js';
import facts from './data/facts.json';

let sim;
const TIME = [['morning', '아침'], ['day', '낮'], ['sunset', '노을'], ['night', '밤']];
const IN = [['gate', '단지 정문'], ['plaza', '중앙 광장'], ['play', '어린이 놀이터'], ['sky', '29층 스카이라운지'], ['gym', '헬스장'], ['golf', '스크린골프'], ['range', '골프연습장'], ['lobby', '1층 로비'], ['b1', '지하 1층 주차장'], ['b2', '지하 2층 주차장']];
const OUT = [['shops', '상가 거리'], ['walk', '왕숙역까지 걷기'], ['station', '왕숙역(예정)']];
const ROOMS = ['현관', '거실', '주방', '안방', '침실1', '침실2'];
const VIEWS = [['tp', '3인칭'], ['fp', '1인칭']];
const AROUND = <><span>참고용 주변 배치(실제 조망과 다를 수 있음).</span> <span>2029년 입주 단지라 실제 주변은 아직 공사 전이에요.</span></>;
const TABS = [['go', '단지'], ['unit', '세대'], ['home', '인테리어'], ['play', '놀이'], ['look', '설정']]; // 하려는 일로 묶는다: 어디로 가기, 고른 세대 보기, 옵션 고르기, 놀기, 화면 맞추기

// 동·층을 바꾸면 그 층에 있는 타입·라인으로 맞춘다. want는 마지막에 직접 고른 타입
const pick = (p) => {
  const q = { ...get().sel, ...p }, want = p.type || q.want || q.type, floor = Math.min(q.floor, facts.dongs[q.dong].top);
  const has = (t) => D.linesAt(q.dong, floor, t), type = has(want).length ? want : TYPES.find((t) => has(t).length) || want, lines = has(type);
  set({ sel: { ...q, floor, type, want, line: lines.includes(q.line) ? q.line : lines[0] || null } });
};
const selName = (q) => `${q.dong}동 ${q.line ? D.hoName(q.floor, q.line) : `${q.floor}층`}`;
// 열려 있는 것을 하나씩 닫는다 (휴대폰 뒤로 가기와 PC의 Esc). 닫을 것이 없으면 false
const shut = () => { const q = get(); if (q.notice) set({ notice: false }); else if (q.recs) set({ recs: '' }); else if (q.pets) set({ pets: false }); else if (q.pop) set({ pop: false }); else if (q.how) set({ how: false }); else if (q.talk) set({ talk: false }); else if (q.panel) set({ panel: false }); else if (q.lift.open) set({ lift: { ...q.lift, open: false } }); else if (q.paper) sim.paper.shut(); else if (q.fit?.at >= 0) sim.own.pick(-1); else if (q.fun?.shot) sim.photo.again(); else if (q.year !== null) sim.years.close(); else if (q.sun) sim.sunny.close(); else if (q.care) sim.care.close(); else if (q.view !== 'walk') sim.setView('walk'); else return false; return true; };
// 링크로 받은 옵션 보기. 내 옵션은 따로 두었다가 돌아갈 때 되살린다
const see = () => { const { got, mine, opt } = get(); set({ mine: mine || opt, cat: OPTIONS.find((o) => o.id in got.opt && got.opt[o.id] !== BASE[o.id])?.cat || 'floor' }); sim.setOpt(got.opt); };
const sum = (rows, type) => `59${type} ${rows.length ? `유상옵션 ${rows.length}개, 합계 ${won(total(rows))}` : '기본 그대로, 유상옵션 없음'}`;
const SHARE = matchMedia('(pointer: coarse)').matches && !!navigator.share; // 휴대폰은 공유 창을, PC는 주소 복사를 쓴다
const send = async (opt, type) => {
  const url = `${location.origin}${location.pathname}#${pack(opt, type)}`, title = '왕숙 한신더휴 센텀 미리 걷기';
  if (SHARE) try { return await navigator.share({ title, text: `${title}\n${sum(bill(opt, type), type)}`, url }); } catch (e) { if (e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(url); toast('링크를 복사했어요. 카톡에 붙여 넣어 보내세요'); } catch { prompt('아래 주소를 복사해서 보내세요', url); }
};
const sheet = () => Math.max(innerHeight * 0.56, 392), FIT = 338; // 휴대폰 메뉴 시트의 높이 (ui.css의 .sheet, mine.css의 .sheet.mine과 같게)

const useMedia = (q) => {
  const [on, setOn] = useState(() => matchMedia(q).matches);
  useEffect(() => { const m = matchMedia(q), f = () => setOn(m.matches); f(); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, [q]);
  return on;
};

export default function App() {
  const cv = useRef(null), s = useStore((x) => x), play = s.screen === 'play', top = s.view === 'top', win = s.view === 'win', gym = s.view === 'gym', done = gym && !!s.gym?.end, fun = s.view === 'fun', quiz = s.view === 'walk' && !!s.ox?.on, golf = s.view === 'golf' && (s.golf?.end ? 'end' : /aim|up|down/.test(s.golf?.ph) ? 'tee' : 'fly');
  const touch = useMedia('(pointer: coarse)'), wide = useMedia('(min-width: 900px)') && !touch, side = useMedia('(min-width: 640px) and (orientation: landscape)') || wide, slim = useMedia('(max-width: 639px)'), flat = useMedia('(max-height: 560px) and (orientation: landscape)') && !wide; // 큰 휴대폰을 눕히거나 태블릿으로 열어도 터치 기기는 휴대폰 배치를 쓴다
  useEffect(() => {
    if (sim) return;
    const fail = (e) => { console.error(e); if (e?.why) count(`fail:${e.why}-${OS}`); else { count(`fail:${sim?.gpu || 'etc'}`); crash(e); } set({ fail: e?.why || 'etc' }); };
    const boot = (n) => { try { sim = window.__sim = new Sim(cv.current); sim.store = { get, set }; sim.init().then(() => count('ready')).catch(fail); } catch (e) { if (e?.why && e.why !== 'old' && n < 2) setTimeout(boot, 800, n + 1); else fail(e); } }; boot(0); // 휴대폰은 다른 앱에 화면을 내주느라 잠깐 못 줄 때가 있어 두 번 더 해 본다. __sim은 검수 스크립트가 쓴다
  }, []);
  // 카드와 패널이 가리는 만큼 3D 화면의 가운데를 옮긴다
  const pad = !play ? (side ? { l: wide ? 530 : 360 } : { b: innerHeight * 0.52 }) : { ...((top || s.fit) && (s.fit ? (slim ? { t: 60, b: FIT } : { t: flat ? 8 : 62, b: flat ? 8 : 40, r: wide ? 324 : 330 }) : flat ? { t: 58, b: 40 } : { t: 62, b: 150 })), ...(win && { b: slim ? 236 : 120 }), ...(gym && (flat ? { t: 56, b: 30, r: done || s.gym?.k === 'aero' ? 290 : 150 } : { t: slim ? 128 : 124, b: done ? 236 : 196 })), ...(fun && (flat ? { t: 56, b: 30, r: s.fun?.cmp ? 336 : 260, l: s.fun?.photo ? 190 : 0 } : { t: s.fun?.cmp ? 60 : slim ? 128 : 124, b: s.fun?.b ?? 196 })), ...(quiz && (flat ? { t: 118, b: 78 } : { t: slim ? 176 : 90, b: slim ? 262 : 60 })), ...(golf && (flat ? { r: golf === 'fly' ? 0 : 330 } : { t: slim ? 122 : wide ? 64 : 124, b: wide ? 24 : { tee: 256, fly: 70, end: 300 }[golf] })), ...(s.year !== null && (flat ? { t: 50, l: 350 } : { t: 60, b: 230 })), ...((s.sun || s.care) && s.view === 'drone' && (slim ? { t: 60, b: s.sun ? 372 : 400 } : { t: 50, l: 380 })), ...(s.panel && (slim ? { b: sheet() } : { r: wide ? 324 : 330 })) };
  useEffect(() => { if (sim) { sim.loose = !wide; sim.pad = pad; } }); // loose: 메뉴가 화면 위에 떠 있으면 바깥을 눌러 닫는다
  useEffect(() => { if (sim) Object.assign(sim, { shut, pick, pickDong: (dong) => { pick({ dong }); sim.go('lobby'); } }); }, []);
  // 휴대폰에서 뒤로 가기를 누르면 페이지를 떠나지 않고 열려 있는 것부터 닫는다
  useEffect(() => {
    if (!play || !touch) return; let t; const arm = () => { try { history.pushState(null, ''); } catch { /* 막힌 틀 안에서는 그냥 둔다 */ } };
    const back = () => { if (shut()) return arm(); toast('한 번 더 뒤로 가면 앱에서 나가요'); t = setTimeout(arm, 3200); };
    arm(); addEventListener('popstate', back); return () => { clearTimeout(t); removeEventListener('popstate', back); };
  }, [play, touch]);
  useEffect(() => { const f = () => location.reload(); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []); // 켜 둔 화면에서 다른 옵션 링크를 열었을 때
  if (s.fail) return <Fail why={s.fail} />;
  return (
    <div className={`app${play && !slim && (s.panel || s.fit) ? ' shift' : ''}${s.lift.in ? ' car' : ''}${golf ? ' golfing' : ''}${quiz ? ' quiz' : ''}${s.fun?.cmp ? ' cmp' : ''}${s.ride && !s.ride.idle && s.view === 'walk' && !s.fade ? ' riding-out' : ''}`}>
      <canvas ref={cv} className={s.ready ? 'gl on' : 'gl'} aria-label="왕숙 한신더휴 센텀 3D 화면" />{win && s.win?.tele && <i className="lens" />}{play && s.splat > 0 && <i className="splat" key={s.splat} />}{fun && s.fun?.photo && <Finder f={s.fun} pad={pad} />}
      <div className={`fade${s.fade ? ' on' : ''}`} />
      {play ? <Hud s={s} wide={wide} touch={touch} slim={slim} /> : <Start s={s} />}
      {s.toast && <p className="toast" role="status">{s.toast}</p>}
      {s.notice && <Notice />}{s.how && <How />}{s.recs && <Records s={s} sim={sim} />}{s.pets && <Pets s={s} sim={sim} />}{s.pop && <Picks s={s} type={s.inUnit?.type || s.sel.type} />}{s.lost && <Lost />}
    </div>
  );
}

const Lost = () => (
  <div className="lost" role="status"><div className="fail">
    <h1>화면을 다시 그리고 있어요</h1>
    <p>다른 앱에 오래 다녀오면 휴대폰이 화면을 지울 때가 있어요. 보던 자리에서 그대로 이어져요.</p>
    <button onClick={() => location.reload()}>오래 걸리네요. 다시 열기</button>
  </div></div>
);

// 까닭마다 할 수 있는 일을 알려 준다. 방문 기록을 보면 그래픽 가속이 꺼졌거나 막힌 PC에서 가장 자주 못 뜬다. 메뉴 이름은 크롬과 엣지 159의 한국어판에서 확인했고, 다른 브라우저는 뭉뚱그려 적는다
const Fail = ({ why }) => {
  const [done, setDone] = useState(false), ua = navigator.userAgent, phone = OS !== 'pc', name = /Edg\//.test(ua) ? '사용 가능한 경우 그래픽 가속 사용' : /Chrome\//.test(ua) && !/Whale|OPR/.test(ua) ? '가능한 경우 그래픽 가속 사용' : '';
  const copy = async () => { const url = location.origin + location.pathname; try { await navigator.clipboard.writeText(url); setDone(true); } catch { prompt('아래 주소를 복사하세요', url); } };
  return (
    <main className="fail">
      <h1>3D 화면을 띄우지 못했어요</h1>
      {why === 'etc' ? <p>다시 열어도 안 되면 브라우저를 최신 버전으로 바꾸거나 다른 브라우저로 열어 주세요.</p> : why === 'old' ? <p>이 브라우저는 오래돼서 3D를 그리지 못해요. 최신 버전으로 바꾸거나 다른 브라우저로 열어 주세요.</p> : phone || why === 'many' || why === 'mem' ? <>
        <p>{phone ? '휴대폰' : 'PC'}에 남은 그래픽 메모리가 모자라면 3D가 안 떠요.</p>
        <ol><li>열어 둔 다른 탭과 앱을 닫아요.</li><li>아래 ‘다시 열기’를 눌러요.</li><li>그래도 안 되면 {phone ? '휴대폰을' : 'PC를'} 껐다 켜고 열어요.</li></ol>
      </> : <>
        <p>PC 브라우저의 그래픽 가속이 꺼져 있으면 3D가 안 떠요. 이렇게 켤 수 있어요.</p>
        <ol><li>브라우저 설정의 검색 칸에 ‘그래픽 가속’을 적어요.</li><li>{name ? `‘${name}’을 켜요.` : '그래픽 가속이나 하드웨어 가속이라고 적힌 것을 켜요.'}</li><li>브라우저를 모두 닫았다가 다시 열어요.</li></ol>
      </>}
      <button className="main" onClick={() => location.reload()}>다시 열기</button>
      <button onClick={copy}>{done ? '주소를 복사했어요' : '주소 복사하기'}</button>
      {!phone && <p className="scan"><img src={qr} alt="이 앱의 주소가 담긴 QR 코드" /><span><b>휴대폰으로 열기</b>카메라로 비추면 바로 열려요. 회사 PC나 원격으로 연결한 PC는 3D가 막혀 있을 수 있어요.</span></p>}
    </main>
  );
};

// 하나만 고르는 단추 묶음. 누르면 바로 움직이는 단추(.acts)와 모양을 다르게 한다
const Seg = ({ name, list, on, pick: choose, off, n = list.length }) => <div className={`seg${list.length > n && list.length % n === 1 ? ' odd' : ''}`} style={{ '--n': n }} role="group" aria-label={name}>{list.map(([k, t]) => <button key={k} aria-pressed={on === k} disabled={off?.(k)} onClick={() => choose(k)}>{t}</button>)}</div>;
const Switch = ({ on, name, note, cost, off, flip }) => <button role="switch" aria-checked={on} disabled={off} onClick={flip}><span>{name}{note && <small>{note}</small>}</span>{cost && <b>{cost}</b>}<i /></button>;

// ── 시작 화면 ──
function Start({ s }) {
  const { got } = s, [home, setHome] = useState(got ? 'got' : false), where = useRef(null), ok = s.ready && (home !== true || s.sel.line);
  useEffect(() => { if (home === true) where.current.scrollIntoView({ block: 'end', behavior: 'smooth' }); }, [home]);
  const start = () => { const gift = home === 'got'; sound.unlock(); set({ screen: 'play', fade: true, help: !gift }); if (gift) { pick({ dong: '1703', floor: 9, type: got.type }); see(); set({ panel: true, tab: 'home' }); } sim.go(home ? '거실' : 'gate'); }; // 받은 옵션은 예시 세대에서 보여 준다
  return (
    <main className={`start card${home ? ' home' : ''}`}>
      <div className="scroll">
        <header>
          <p className="mini">남양주왕숙 A-17BL</p>
          <h1>왕숙 한신더휴 센텀 미리 걷기</h1>
          <p>단지를 걸어 보고, 원하는 세대의 창밖 높이까지 확인해 보세요.</p>
          {got ? <p className="news gift"><small>링크로 받은 인테리어 옵션</small><b>{sum(bill(got.opt, got.type), got.type)}</b>{bill(got.opt, got.type).map((q) => q[0]).join(', ')}</p> : <News />}
        </header>
        <section><h2>캐릭터</h2><Cast s={s} /></section>
        <section ref={where}>
          <h2>시작 위치</h2>
          <Seg name="시작 위치" n={2} list={[[false, '단지 정문에서 시작'], [true, '내 동·호수 바로 가기'], ...(got ? [['got', '받은 옵션으로 집 보기']] : [])]} on={home} pick={setHome} />
          {home === true && <Unit s={s} />}
        </section>
        {s.net && <p className="mini">지금 접속한 이웃과 서로 보이고 채팅도 해요. 집 안은 안 보여요.</p>}
      </div>
      <footer>
        <button className="main" disabled={!ok} onClick={start}>
          {!s.ready && <i style={{ width: `${s.load * 100}%` }} />}
          <span>{!s.ready ? `${s.loadText} ${Math.round(s.load * 100)}%` : !home ? '정문에서 시작하기' : home === 'got' ? '받은 옵션으로 집 보기' : s.sel.line ? `${selName(s.sel)}에서 시작하기` : '이 층에는 세대가 없어요'}</span>
        </button>
        <p className="mini">{facts.meta.notice} <button className="link" onClick={() => set({ notice: true })}>자료와 추정 부분 보기</button></p>
        {CAN && <p className="mini"><button className="link" onClick={add}>홈 화면에 앱처럼 넣기</button></p>}
      </footer>
    </main>
  );
}

function Cast({ s }) {
  return (
    <div className="cast">
      {CAST.map((c) => (
        <button key={c.id} aria-pressed={s.char === c.id} disabled={!s.ready} onClick={() => sim.setChar(c.id)}>
          {s.thumbs[c.id] ? <img src={s.thumbs[c.id]} alt="" /> : <span className="ph" />}
          <b>{c.name}</b><small>{c.note}</small>
        </button>
      ))}
    </div>
  );
}

// 동·층·타입·호수 고르기 (시작 화면과 오른쪽 메뉴가 같이 쓴다)
function Unit({ s }) {
  const { dong, floor, type, line } = s.sel, top = facts.dongs[dong].top;
  const have = TYPES.filter((t) => D.linesAt(dong, floor, t).length), lines = line ? D.linesAt(dong, floor, type) : [];
  let why = '';
  if (!have.length) why = floor === 1 ? `${dong}동 1층은 부대시설이라 세대가 없어요.` : `${dong}동 ${floor}층은 스카이라운지 층이라 세대가 없어요.`;
  else if (have.length < 3) why = `${dong}동 ${floor}층에는 ${have.map((t) => `59${t}`).join('·')}만 있어요.`;
  return (
    <div className="unit">
      <span>동</span>
      <Seg name="동" list={D.DONG_IDS.map((d) => [d, `${d}동`])} on={dong} pick={(d) => pick({ dong: d })} />
      <label htmlFor="floor">층</label>
      <div className="floor">
        <button aria-label="한 층 아래" disabled={floor <= 1} onClick={() => pick({ floor: floor - 1 })}>−</button>
        <input id="floor" type="range" min="1" max={top} value={floor} aria-valuetext={`${floor}층`} onChange={(e) => pick({ floor: +e.target.value })} />
        <button aria-label="한 층 위" disabled={floor >= top} onClick={() => pick({ floor: floor + 1 })}>+</button>
        <output htmlFor="floor">{floor}층</output>
      </div>
      <span>타입</span>
      <Seg name="타입" list={TYPES.map((t) => [t, `59${t}`])} on={line && type} pick={(t) => pick({ type: t })} off={(t) => !have.includes(t)} />
      {line && <><span>호수</span><Seg name="호수" n={Math.max(3, lines.length)} list={lines.map((l) => [l, D.hoName(floor, l)])} on={line} pick={(l) => pick({ line: l })} /></>}
      <p className="mini">{why || `${dong}동은 최고 ${top}층이에요.`}</p>
    </div>
  );
}

// ── 게임 화면 ──
function Hud({ s, wide, touch, slim }) {
  const walk = s.view === 'walk', gym = s.view === 'gym', golf = s.view === 'golf', fun = s.view === 'fun', car = walk && s.lift.in, aid = s.view === 'drone' && (s.sun || s.care), lit = walk && s.sun, keys = walk && s.lift.open && !s.lift.moving, over = !wide && s.panel, free = !over && !(touch && keys), chat = s.net && (walk || (s.fun?.yut && s.net.st === 'on' && s.net.n > 1)) && !over && !(touch && (car || lit)), talk = chat && s.talk, quiz = walk && !over && !s.fade && s.ox, ny = !over && !s.fade && s.ny; // over: 메뉴가 화면을 덮는 동안에는 다른 것을 치워 3D가 보이게 한다
  useEffect(() => { if (!s.help) return; const t = setTimeout(() => set({ help: false }), 14000); return () => clearTimeout(t); }, [s.help]);
  return (<>
    {s.fit && !s.fade && (s.fit.mode === 'size' ? <SizeRule sim={sim} /> : <Rule f={s.fit} sim={sim} />)}
    <p className="where" role="status">{s.where || '이동 중'}</p>
    <div className={`left${talk ? ' talk' : ''}`}>
      {s.view !== 'top' && s.year === null && !s.eye && !aid && !s.fun?.cmp && !over && !(touch && (lit || car || gym || fun || talk || quiz?.on || s.fit)) && !golf && (walk && s.ride?.tk && !s.fade ? <Navi r={s.ride} sim={sim} /> : <MiniMap s={s} />)}
      {chat && (talk ? <Meet net={s.net} sim={sim} touch={touch} /> : <Chip net={s.net} />)}
      {keys && !over && <Lift lift={s.lift} sel={sim.rider.dest || s.sel} />}
    </div>
    {s.fun?.cmp ? <Compare f={s.fun} night={s.time === 'night'} sim={sim} /> : s.fit ? (s.fit.mode === 'size' ? <Size f={s.fit} sim={sim} slim={slim} /> : <Mine f={s.fit} sim={sim} slim={slim} touch={touch} />) : <Panel s={s} wide={wide} slim={slim} />}
    {quiz && !(quiz.on ? car : car || keys || (touch && talk)) && <Ox q={quiz} sim={sim} />}{quiz?.on && !(touch && talk) && <Pick q={quiz} sim={sim} />}
    {ny && <Big q={ny} />}{ny && walk && !quiz && !(car || keys) && !(touch && talk) && <NewYear q={ny} sim={sim} />}
    {gym && s.gym && free && <Gym g={s.gym} touch={touch} />}
    {golf && s.golf && free && <Golf g={s.golf} sim={sim} touch={touch} />}
    {fun && s.fun && !s.fun.cmp && free && (s.fun.photo ? <Photo f={s.fun} net={s.net} sim={sim} snow={s.snow} touch={touch} /> : s.fun.food ? <Snap f={s.fun} sim={sim} touch={touch} pad={sim.pad} /> : <Fun f={s.fun} touch={touch} />)}
    {s.call && walk && !s.fade && !quiz && !ny && !over && !(car || keys) && !(touch && talk) && <Call q={s.call} sim={sim} />}
    {s.paper && <Paper q={s.paper} sim={sim} touch={touch} />}
    {lit && !s.fade && !over && <Sun s={s} sim={sim} room />}
    {s.ride && walk && !s.fit && !s.fade && !over && !(touch && talk) && <Order r={s.ride} sim={sim} />}{s.ride?.phone && walk && !s.fit && !s.fade && !over && !s.recs && !(touch && talk) && <Phone r={s.ride} sim={sim} touch={touch} />}
    {!s.fade && free && !gym && !golf && !fun && !s.fit && !quiz?.on && (
      <div className={`low ${s.view}${s.year !== null ? ' year' : aid ? ' aids' : ''}`}>
        {touch && s.help && walk && <p className="tip">왼쪽 동그라미로 걷고, 끝까지 밀면 달려요<br />화면을 밀면 둘러보고, 두 손가락으로 확대해요<br />지도를 누르면 그곳으로 가요</p>}
        {s.lift.moving && s.lift.target && <p className="riding card"><Arrow up={s.lift.target > s.lift.here} />{D.floorName(s.lift.target)}으로 가는 중</p>}
        {walk && s.hurt > 0 && <p className="riding card">부상 · {s.hurt}초 뒤에 나아요</p>}
        {walk && <div className="row">
          {s.hint && (s.still ? <p className="riding card">{s.hint}</p> : <button className="act" onClick={() => sim.act()}>{!touch && <kbd>E</kbd>}{s.hint}</button>)}
          {car && !keys && !s.lift.moving && <button className="act sub" onClick={() => sim.floors()}>층 버튼 보기</button>}
          {s.home && !touch && <button className="act sub" onClick={() => sim.look()}>창밖 보기</button>}
          {s.toss && !touch && <button className="act sub" onClick={() => sim.snowball.toss()}><kbd>F</kbd>눈 던지기</button>}
          {ny?.on && ny.ph === 'show' && !ny.big && <Cheer sim={sim} net={s.net} />}
        </div>}
        {s.view === 'win' && s.win && <Window win={s.win} />}
        {s.year !== null && <Years i={s.year} tour={s.tour} sim={sim} />}
        {aid && (s.sun ? <Sun s={s} sim={sim} /> : <Care q={s.care} sim={sim} />)}
        {!walk && s.view !== 'win' && s.year === null && !aid && <><button className="act" onClick={() => sim.setView('walk')}>걷기로 돌아가기</button>{s.view === 'drone' && <button className="act sub" onClick={() => sim.years.open()}>연도별로 보기</button>}{s.view === 'top' && <button className="act sub" onClick={() => sim.own.open(true)}>치수 재기</button>}{s.view === 'top' && <button className="act sub" onClick={() => sim.own.open()}>내 가구 놓기</button>}<p className="tip brief">{s.view === 'drone' ? <>{touch ? '밀면 돌고 두 손가락으로 확대해요' : '드래그로 돌리고, 휠로 확대하고, WASD로 옮겨요'}<br />동 이름을 누르면 그 동 로비로 가요</> : touch ? '밀어서 옮기고 두 손가락으로 확대해요' : '드래그로 옮기고 휠로 확대해요'}</p></>}
      </div>
    )}
    {!touch && s.help && walk && !s.lift.open && <Help />}
    {touch && free && !s.fit && (walk || (s.view === 'drone' && s.year === null && !aid)) && <Stick />}
    {touch && free && walk && !s.fit && (
      <div className="thumb">
        <button onClick={() => sim.togglePov()}>{s.fp ? '3인칭' : '1인칭'}<br />보기</button>
        <button className={s.hint && !s.still ? 'on' : ''} disabled={!s.hint || s.still} onClick={() => sim.act()}>상호작용</button>
        <button onPointerDown={() => sim.jump()}>{s.ride?.seat ? '빵빵' : '점프'}</button>
        {s.ride?.seat && <button className={`gas${s.ride.kmh > 30 ? ' on' : ''}`} onPointerDown={(e) => { sim.rider.gas = true; const off = () => { sim.rider.gas = false; removeEventListener('pointerup', off); removeEventListener('pointercancel', off); }; addEventListener('pointerup', off); addEventListener('pointercancel', off); }}>가속</button>}
        {s.home && <button className="look" onClick={() => sim.look()}>창밖<br />보기</button>}
        {s.toss && <button className="look" onPointerDown={() => sim.snowball.toss()}>눈<br />던지기</button>}
      </div>
    )}
    {!over && !(s.fit && !wide) && <p className={`note${s.view === 'drone' ? ' long' : ''}`}>
      {s.year !== null ? '공고와 언론 보도에 나온 목표 시기라 바뀔 수 있어요. 공사 모습과 건물 모양은 실제와 다를 수 있어요.' : lit ? '우리 단지 네 동만 따진 어림값이에요.' : s.sun ? '배치도에서 잰 어림값이에요. 우리 단지 네 동만 따졌고 주변 건물과 나무는 뺐어요.' : s.care ? '공고문 46~49쪽을 줄여 적었어요. 계약하기 전에는 원문을 확인해 주세요.' : s.view === 'drone' ? AROUND : fun && s.fun?.note ? s.fun.note : golf ? s.golf?.note || '코스와 클럽 거리, 바람은 놀이용으로 꾸민 거예요.' : s.ride || s.where.startsWith('상가 거리') ? (wide ? '상가와 가게 이름은 꾸민 거예요. 실제로 들어올 가게는 정해지지 않았어요.' : '상가와 가게 이름은 꾸민 거예요.') : s.sky && s.view !== 'win' ? '안쪽은 공개된 도면이 없어 꾸민 모습이에요.' : s.club ? (wide ? '공식 홈페이지의 클럽더휴 안내 그림을 참고한 예시예요. 실제 구조와 기구는 다를 수 있어요.' : '공식 그림을 참고한 예시라 실제와 다를 수 있어요.') : wide ? facts.meta.notice : '비공식 시뮬레이션이고 실제 시공과 다를 수 있어요.'}
      <button className="link" onClick={() => set({ notice: true })}>자료 보기</button>
      {!touch && walk && <button className="link" onClick={() => set({ help: !s.help })}>조작법</button>}
    </p>}
  </>);
}

// 헬스장 박자 놀이. 고리의 크기는 엔진이 매 장면 바로 바꾼다 (engine.js의 train)
const PLAY = { run: ['러닝머신', (n) => `${n * 10}m`], lift: ['역기', (n) => `${n}회`], gx: ['체조', (n) => `${n}회`], aero: ['에어로빅', (n) => `${n}동작`] };
const WAYS = [[-1, '왼쪽', '←'], [0, '점프', '↑'], [1, '오른쪽', '→']];
function Gym({ g, touch }) {
  const [name, unit] = PLAY[g.k], aero = g.k === 'aero', more = useRef(null), t0 = useRef(0), out = () => sim.setView('walk');
  useEffect(() => { if (!g.end) return; t0.current = performance.now(); const t = setTimeout(() => more.current?.focus(), 700); return () => clearTimeout(t); }, [g.end]);
  if (g.end) return (
    <section className="result card" aria-label="운동 결과" onClickCapture={(e) => performance.now() - t0.current < 600 && e.stopPropagation() /* 박자를 맞추던 손가락이 결과 버튼을 잘못 누르지 않게 */}>
      <p role="status"><small>{name}</small><b>{unit(g.n)}</b><span className={g.first ? 'new' : ''}>{g.first ? '새 기록이에요!' : g.best ? `내 최고 기록 ${unit(g.best)}` : '천천히 다시 맞춰 보세요'}</span></p>
      <Rank q={g.rank} at="헬스장" />
      <div className="acts c2"><button onClick={out}>끝내기</button><button ref={more} className="act" onClick={() => sim.again()}>다시 하기</button></div>
    </section>
  );
  return (<>
    <section className="score card" aria-label="운동 기록">
      <p><small>{name}</small><b>{unit(g.n)}</b></p>
      <p><small>{g.goal[0]}</small><b>{unit(g.goal[1])}</b></p>
      <span className="lives" role="img" aria-label={`남은 기회 ${3 - g.miss}번`}>{[2, 1, 0].map((i) => <i key={i} className={i < g.miss ? 'off' : ''} />)}</span>
      <button onClick={out}>끝내기</button>
    </section>
    <div className="pulse">
      {g.n + g.miss < 3 ? <p className="tip">{aero ? '초록 버튼에 흰 고리가 겹칠 때 누르세요' : '흰 고리가 버튼에 겹칠 때 누르세요'}<br />세 번 놓치면 끝나요</p> : <p key={g.id} className={`say${/놓쳤|달라/.test(g.say) ? ' bad' : ''}`}>{g.say}</p>}
      {aero ? <div className="steps">{WAYS.map(([w, n, k]) => <button key={w} data-way={w} className={`beat${g.cue === w ? ' on' : ''}`} onPointerDown={() => sim.beat(w)} onClick={(e) => e.detail === 0 && sim.beat(w)}><i ref={(e) => { sim.rings[w] = e; }} /><span>{n}<b aria-hidden="true">{k}</b></span></button>)}</div>
        : <button className="beat" onPointerDown={() => sim.beat()} onClick={(e) => e.detail === 0 && sim.beat()}><i ref={(e) => { sim.rings[0] = e; }} /><span>누르기{!touch && <kbd>Space</kbd>}</span></button>}
    </div>
  </>);
}

// 규칙이 간단한 놀이가 같이 쓰는 화면. 글과 단추는 play/*.js가 set({ fun })으로 채운다. 단추: [이름표, 글, 'beat' 큰 동그라미 | 'sub' 흰색 | 없으면 초록, 못 누름]
function Fun({ f, touch }) {
  const tap = (id) => (e) => sim.fun?.tap?.(id, e);
  return (<>
    <section className={`score card${f.yut ? ' yut' : ''}`} aria-label={`${f.name} 상태`}>
      <p><small>{f.name}</small>{f.main != null && <b>{f.main}</b>}</p>
      {(f.stats || []).map(([n, v]) => <p key={n}><small>{n}</small><b>{v}</b></p>)}
      <button onClick={() => sim.setView('walk')}>{f.quit || '끝내기'}</button>
    </section>
    <div className="pulse fun">
      {f.say ? <p key={f.id} className="say">{f.say}</p> : f.tip && <p className="tip">{f.tip}</p>}
      {(f.opts || []).map(([name, list, on]) => <div className="pick card" key={name}><Seg name={name} list={list} on={on} pick={(k) => sim.fun?.tap?.(name, k)} /></div>)}
      <div className="row">{(f.btns || []).map(([id, name, kind, off]) => (kind === 'beat'
        ? <button key={id} className="beat" disabled={off} onPointerDown={tap(id)} onClick={(e) => e.detail === 0 && tap(id)(e)}><i ref={(e) => { sim.rings[0] = e; }} /><span>{name}{!touch && <kbd>Space</kbd>}</span></button>
        : <button key={id} className={`act${kind === 'sub' ? ' sub' : ''}`} disabled={off} onClick={tap(id)}>{name}</button>))}</div>
    </div>
  </>);
}

// 창밖 보기: 창 고르기, 좌우 둘러보기, 시야각
function Window({ win }) {
  return (
    <div className={`view card${win.tele ? ' tele' : ''}`}>
      <Seg name={win.tele ? '겨냥할 곳' : '창'} n={win.tele ? 3 : undefined} list={win.list.map((n) => [n, n])} on={win.n} pick={(n) => sim.look(n)} />
      <button className="out" onClick={() => sim.setView('walk')}>나가기</button>
      {!win.tele && <div className="acts c3" role="group" aria-label="둘러보기">{[[-1, '왼쪽'], [0, '정면'], [1, '오른쪽']].map(([k, n]) => <button key={k} onClick={() => sim.turnTo(k)}>{n}</button>)}</div>}
      <label>{win.tele ? '확대' : '시야각'}<input type="range" min={win.min} max={win.max} value={win.fov} aria-valuetext={`${win.fov}도`} onChange={(e) => sim.wide(+e.target.value)} /><output>{win.fov}°</output></label>
      <p className="mini">{AROUND}</p>
    </div>
  );
}

function MiniMap({ s }) {
  return (
    <section className="map card" aria-label="미니맵">
      <button className="bar" aria-expanded={s.map} onClick={() => set({ map: !s.map })}>{s.mapName || '단지 배치도'}<span>{s.map ? '접기' : '펴기'}</span></button>
      {s.map && <canvas ref={(c) => { sim.map = c; }} width={460} height={330} onClick={(e) => sim.tapMap(e)} />}
    </section>
  );
}

function Panel({ s, wide, slim }) {
  const close = () => set({ panel: false }), go = (w) => { if (!wide) close(); if (w === 'photo') sim.photo.open(); else sim.go(w); }, view = (v) => { if (!wide) close(); sim.setView(v); };
  const walk = s.view === 'walk', shut = () => { if (!wide) close(); };
  if (!s.panel) return <><button className="tools" aria-expanded="false" onClick={() => set({ panel: true, talk: false })}>메뉴</button>{walk && !s.lift.in && !s.sun && !s.ride && <button className="tools recs-open" onClick={() => set({ panel: true, tab: 'play', talk: false })}>놀이</button>}{walk && s.yard && !s.ride && <button className="tools pet-open" onClick={() => set({ pets: true })}>{s.pet && <img src={s.thumbs[s.pet]} alt="" />}펫</button>}{walk && !s.yard && !s.fade && !s.lift.in && !s.sun && sim.area !== 'site' && <button className="tools pet-open" onClick={() => sim.go('out')}>밖으로</button>}</>;
  return (
    <aside className={`panel card${slim ? ' sheet' : ''}`} aria-label="메뉴">
      <header>
        <nav>{TABS.map(([k, n]) => <button key={k} aria-pressed={s.tab === k} onClick={() => set({ tab: k })}>{n}</button>)}</nav>
        <button className="fold" onClick={close}>{slim ? '닫기' : '접기'}</button>
      </header>
      {s.tab === 'home' ? <Interior s={s} /> : <div className="scroll" key={s.tab}>
        {s.tab === 'go' && <>
          <section>
            <h2>단지 안</h2>
            <div className="acts c2">{IN.map(([k, n]) => <button key={k} onClick={() => go(k)}>{n}</button>)}</div>
            <p className="mini">로비와 주차장은 {s.sel.dong}동 쪽으로 가요. 지도를 눌러도 그곳으로 가요.</p>
          </section>
          <section>
            <h2>단지 밖</h2>
            <div className="acts c3">{OUT.map(([k, n]) => <button key={k} onClick={() => go(k)}>{n}</button>)}</div>
          </section>
          <section>
            <h2>하늘에서 보기</h2>
            <div className="acts c2">
              <button aria-pressed={s.view === 'drone' && !s.eye && !s.care && !s.sun && s.year === null} onClick={() => { shut(); sim.care.close(); sim.sunny.close(); sim.years.close(); sim.setView('drone'); }}>단지 드론뷰</button>
              <button onClick={() => { shut(); sim.care.open(); }}>동별 유의사항</button>
            </div>
            <div className="acts c3">{[['kid', '왕숙7유'], ['ele', '왕숙11초'], ['station', '왕숙역']].map(([k, n]) => <button key={k} aria-pressed={s.eye === k} onClick={() => { shut(); sim.eye(k); }}>{n}</button>)}</div>
            <div className="acts"><button onClick={() => { shut(); sim.years.open(); }}>연도별로 보기</button></div>
          </section>
        </>}
        {s.tab === 'unit' && <>
          <section>
            <h2>세대 고르기</h2><Unit s={s} />
            <button className="main" disabled={!s.sel.line} onClick={() => go('거실')}>{s.sel.line ? `${selName(s.sel)}로 들어가기` : '이 층에는 세대가 없어요'}</button>
          </section>
          <section>
            <h2>방으로 바로 가기</h2>
            <div className="acts c3">{ROOMS.map((r) => <button key={r} disabled={!s.sel.line} onClick={() => go(r)}>{r}</button>)}</div>
          </section>
          <section>
            <h2>창밖과 햇빛, 평면</h2>
            <div className="acts c2">{['거실', '안방'].map((r) => <button key={r} disabled={!s.sel.line} onClick={() => { shut(); sim.look(r, s.sel); }}>{r} 창밖 보기</button>)}<button disabled={!s.sel.line} onClick={() => { shut(); sim.sunny.open(); }}>해 드는 시간</button><button disabled={!s.inUnit && !s.sel.line} onClick={() => view('top')}>위에서 평면 보기</button><button disabled={!s.inUnit && !s.sel.line} onClick={() => sim.own.open(true)}>방 치수와 줄자</button></div>
          </section>
        </>}
        {s.tab === 'play' && <>
          <section>
            <h2>배달하고 돈 벌기</h2>
            <p className="mini">{s.pay?.t.length ? `이번 달 1등은 ${s.pay.me?.[0] === 1 ? '나' : nameOf(s.pay.t[0][0])}, ${cash(s.pay.t[0][1])}이에요.` : '콜을 받아 음식을 집 앞까지 가져다줘요.'}{s.pay?.won > 0 && ` 내 수입은 ${cash(s.pay.won)}이에요.`}</p>
            <div className="acts c2">{s.ride ? <button onClick={shut}>이어서 배달하기</button> : <button onClick={() => go('shops')}>배달하러 가기</button>}<button onClick={() => { shut(); set({ recs: '배달' }); }}>이번 달 순위</button></div>
          </section>
          <section>
            <h2>기록 깨기</h2>
            <div className="acts c3">{['헬스장', '골프', '놀이터'].map((k) => <button key={k} onClick={() => { shut(); set({ recs: k }); }}>{k}</button>)}</div>
          </section>
          <section>
            <h2>광장에서 같이 놀기</h2>
            <div className="acts c2"><button onClick={() => go('photo')}>단체 사진</button>{Date.now() < UNTIL ? <button onClick={() => go('yut')}>윷놀이</button> : <button onClick={() => go('plaza')}>중앙 광장</button>}</div>
          </section>
          <section><h2>펫</h2><div className="acts"><button disabled={!s.yard || !!s.ride} onClick={() => { shut(); if (!walk) sim.setView('walk'); set({ pets: true }); }}>{s.pet ? '펫 바꾸거나 들여보내기' : '펫 부르기'}</button></div><p className="mini">{s.ride ? '배달을 마치면 부를 수 있어요.' : s.yard ? '타고 다니면 걸음이 빨라져요.' : '펫은 바깥에 나가면 부를 수 있어요.'}</p></section>
        </>}
        {s.tab === 'look' && <>
          <section><h2>캐릭터</h2><Cast s={s} /></section>
          <section><h2>시간대</h2><Seg name="시간대" list={TIME} on={s.time} pick={(k) => { sim.sunny.close(); sim.setTime(k); }} /></section>
          <section><h2>날씨</h2><Seg name="날씨" list={[[false, '맑음'], [true, '눈 오는 날']]} on={s.snow} pick={(k) => sim.setSnow(k)} />{Date.now() < UNTIL && <p className="mini">{s.snow ? '맑음으로 바꾸면 중앙 광장에 설날 장식이 나와요.' : '대보름까지 중앙 광장에 설날 장식이 서 있어요. 눈 오는 날로 바꾸면 트리와 산타가 나오고 눈싸움도 할 수 있어요.'}</p>}</section>
          <section>
            <h2>시점</h2>
            <Seg name="시점" list={VIEWS} on={walk ? (s.fp ? 'fp' : 'tp') : ''} pick={(k) => { sim.setPov(k === 'fp'); if (!walk) view('walk'); }} />
          </section>
          <section>
            <h2>소리와 도움말</h2>
            <div className="list">
              <Switch name="효과음" on={s.sound} flip={() => { sound.unlock(); if (s.sound) sound.hum(0); set({ sound: !s.sound }); }} />
              <button onClick={() => { if (!wide) close(); if (!walk) sim.setView('walk'); set({ help: true }); }}>조작법 다시 보기</button>
              <button onClick={() => set({ notice: true })}>자료 출처와 추정 부분 보기</button>
              {CAN && <button onClick={add}>홈 화면에 앱처럼 넣기</button>}
            </div>
          </section>
        </>}
      </div>}
    </aside>
  );
}

// ── 인테리어 옵션 ── 묶음마다 옵션을 접어 두고, 마지막에 만진 옵션을 아래 초록 버튼으로 보러 간다
function Interior({ s }) {
  const type = s.inUnit?.type || s.sel.type, opt = fitOpt(s.opt, type), list = OPTIONS.filter((o) => o.cat === s.cat), rows = bill(opt, type);
  const [id, setId] = useState(''), aim = list.find((o) => o.id === id) || list[0], put = (o, v) => { setId(o.id); sim.setOpt(o.id, v); };
  return <>
    <div className="cats"><Seg name="옵션 묶음" list={CATS} on={s.cat} pick={(cat) => set({ cat })} /></div>
    <div className="scroll" key={s.cat}>
      {s.got && <section className="gift">
        <p><small>{s.mine ? '링크로 받은 옵션을 보고 있어요' : '링크로 받은 옵션이 있어요'}</small><b>{sum(bill(s.got.opt, s.got.type), s.got.type)}</b></p>
        {s.mine ? <div className="acts c2"><button onClick={() => { sim.setOpt(s.mine); set({ mine: null }); }}>내 옵션으로 돌아가기</button><button onClick={() => { set({ mine: null, got: null }); keepOpt(); vote(); toast('내 옵션으로 저장했어요'); }}>내 옵션으로 저장</button></div> : <div className="acts"><button onClick={see}>받은 옵션 보기</button></div>}
      </section>}
      <section className="gift"><div className="acts c2">
        <button disabled={!s.inUnit && !s.sel.line} onClick={() => sim.compare.open(id)}>전후 비교</button>
        <button disabled={!s.inUnit && !s.sel.line} onClick={() => sim.paper.open()}>한 장 정리</button>
        {COUNTED && <button onClick={() => set({ pop: true })}>인기 옵션</button>}
        <button disabled={!s.inUnit && !s.sel.line} onClick={() => sim.own.open()}>{kept[type].length ? `내 가구 ${kept[type].length}개` : '내 가구 놓기'}</button>
      </div><p className="mini">{changed(opt, type).length ? '기본 집과 고른 옵션을 한 화면에서 밀어 보고' : '기본 집과 유상옵션을 다 넣은 집을 밀어 보고'}, 우리 집 가구가 들어가는지도 봐요.</p></section>
      {!s.inUnit && <p className="mini into">{s.sel.line ? `보러 가기를 누르면 ${selName(s.sel)}로 들어가요. 세대는 세대 탭에서 바꿀 수 있어요.` : '고른 층에 세대가 없어요. 이동 탭에서 다른 층을 골라 주세요.'}</p>}
      {list.map((o, i) => {
        const v = opt[o.id]; if (!o.list) { const off = price(o, true, type) === null; return <div className="list one" key={o.id}><Switch name={o.name} note={off ? '59A에만 있는 옵션이에요' : o.id === 'furn' && kept[type].length ? '내가 놓은 가구예요. 모두 빼면 예시 가구가 나와요' : o.note} cost={off ? '' : tagOf(o, true, type)} on={v} off={off} flip={() => put(o, !v)} /></div>; }
        return (
          <details key={o.id} open={!i}>
            <summary onClick={() => setId(o.id)}><span>{o.name}<small>{o.list.find((q) => q[0] === v)[1]}</small></span><b>{tagOf(o, v, type)}</b></summary>
            <div className="list" role="group" aria-label={o.name}>{o.list.filter((q) => price(o, q[0], type) !== null).map(([k, n, note]) => <button key={k} aria-pressed={v === k} onClick={() => put(o, k)}>{o.id === 'floor' && <i data-f={k} />}<span>{n}{note && <small>{note}</small>}</span><b>{tagOf(o, k, type)}</b></button>)}</div>
          </details>
        );
      })}
      {rows.length > 0 && (
        <section>
          <h2>고른 유상옵션</h2>
          <ul className="picked">{rows.map(([n, c]) => <li key={n}><span>{n}</span><b>{won(c)}</b></li>)}</ul>
          <div className="acts"><button onClick={() => sim.setOpt(PLAIN)}>모두 기본으로 되돌리기</button></div>
        </section>
      )}
      <p className="mini into">금액은 입주자모집공고문의 추가선택품목 표를 옮긴 것이고, 부가가치세 포함·취득세 별도예요. 모습은 공식 사진과 도면을 보고 그린 예시라 실제와 다를 수 있어요. 고른 옵션은 이 기기에 저장돼서 다음에 들어와도 그대로예요.{COUNTED && ' 옵션을 고르면 인기 옵션을 세려고 타입과 고른 옵션만 서버로 보내요. 이름이나 동·호수는 보내지 않아요.'} 보내는 링크에는 타입과 옵션만 담기고 동·호수는 들어가지 않아요.</p>
    </div>
    <footer className="bill">
      <p aria-live="polite"><small>59{type} <i>유상옵션 </i>{rows.length}개 합계</small><b>{rows.length ? won(total(rows)) : '0원'}</b></p>
      <div><button onClick={() => send(s.opt, type)}>{SHARE ? '보내기' : '링크 복사'}</button><button className="main" disabled={!s.inUnit && !s.sel.line} onClick={() => sim.see(aim.id)}>{aim.name} 보러 가기</button></div>
    </footer>
  </>;
}

// ── 엘리베이터 ──
const Arrow = ({ up }) => <svg width="12" height="12" viewBox="0 0 10 10" aria-hidden="true"><path d={up ? 'M5 1.5 9 8.5H1z' : 'M5 8.5 1 1.5h8z'} fill="currentColor" /></svg>;
const short = (f) => (f < 0 ? `B${-f}` : f);
function Lift({ lift, sel }) {
  const mine = sel.dong === lift.dong && lift.lines.includes(sel.line) && sel.floor !== lift.here && sel.floor;
  return (
    <section className="lift card" aria-label="엘리베이터 층 버튼">
      <header><span className="led">{short(lift.here)}</span><p><b>갈 층을 눌러 주세요</b><small>{lift.target ? `${D.floorName(lift.target)}으로 갈게요` : mine ? `${D.hoName(sel.floor, sel.line)}는 ${mine}층이에요` : `${lift.dong}동 엘리베이터`}</small></p></header>
      <div className="keys">{[...lift.floors].reverse().map((f) => <button key={f} className={f === mine ? 'mine' : undefined} aria-current={f === lift.here || undefined} aria-pressed={f === lift.target} aria-label={D.floorName(f)} onClick={() => sim.pickFloor(f)}>{short(f)}</button>)}</div>
      <footer><button onClick={() => sim.closeDoor()}>문 닫기</button><button onClick={() => set({ lift: { ...get().lift, open: false } })}>버튼판 접기</button></footer>
    </section>
  );
}

// ── 조작 ──
const KEYS = [['WASD, 방향키', '걷기'], ['Shift', '달리기, 오토바이 가속'], ['Space', '점프, 운동 박자, 스윙'], ['← → ↑ ↓', '에어로빅, 골프 방향과 클럽'], ['마우스 드래그', '둘러보기'], ['마우스 휠', '가까이, 멀리'], ['E', '엘리베이터, 문, 운동'], ['V', '1인칭, 3인칭'], ['Esc', '열린 창 닫기']];
function Help() {
  return <section className="help card" aria-label="조작법"><header><h2>조작법</h2><button onClick={() => set({ help: false })}>닫기</button></header><dl>{KEYS.concat(get().snow ? [['F', '눈 던지기']] : [], [['P', get().pet ? '펫 들여보내기' : '펫 부르기']], get().net ? [['Enter', '이웃과 채팅하기'], ['H', '이웃에게 인사하기']] : []).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></section>;
}
function Stick() {
  const box = useRef(null), id = useRef(null), [k, setK] = useState([0, 0]);
  const put = (x, y) => { setK([x, y]); sim.joy = { x, y: -y }; };
  const move = (e) => {
    if (e.pointerId !== id.current) return;
    const b = box.current.getBoundingClientRect(), r = b.width / 2, x = (e.clientX - b.left - r) / (r * 0.7), y = (e.clientY - b.top - r) / (r * 0.7), l = Math.max(1, Math.hypot(x, y));
    put(x / l, y / l);
  };
  const end = (e) => { if (e.pointerId === id.current) { id.current = null; put(0, 0); set({ help: false }); } }; // 한 번 걸어 보면 조작법 안내를 닫는다
  useEffect(() => () => { sim.joy = { x: 0, y: 0 }; }, []);
  return (
    <div className="stick" ref={box} role="application" aria-label="이동 조이스틱" onPointerDown={(e) => { id.current = e.pointerId; e.currentTarget.setPointerCapture(e.pointerId); move(e); }} onPointerMove={move} onPointerUp={end} onPointerCancel={end}>
      <i style={{ transform: `translate(${k[0] * 36}px, ${k[1] * 36}px)` }} />
    </div>
  );
}

// ── 자료 안내 ──
const KINDS = { 확인: '공식 자료에 적힌 내용(연도별 일정은 언론 보도 포함)', 추정: facts.meta.estimate, 미확인: '공식 자료에서 찾지 못한 내용', 연출: '보기 좋게 넣은 배경과 소품' };
const SRC = { N: '입주자모집공고문', M: '마감재리스트', H: '공식 홈페이지', P: '세대안내', V: 'E-모델하우스', G: '국토교통부고시 제2025-940호', R: '국토교통부고시 제2024-678호', Y: '남양주시청 토지이용계획', L: 'LH 토지이용계획도', C: '클럽더휴 안내 그림' };
const Tag = ({ k }) => <span className="tag" data-k={k}>{k}</span>;
function Notice() {
  const box = useRef(null), [only, setOnly] = useState(''), all = facts.sections.flatMap((q) => q.items), close = () => set({ notice: false });
  useEffect(() => { box.current.showModal(); }, []);
  return (
    <dialog ref={box} aria-labelledby="notice" onClose={close} onClick={(e) => e.target === box.current && close()}>
      <div className="doc">
        <header><h1 id="notice">자료 출처와 추정 안내</h1><button onClick={close}>닫기</button></header>
        <div className="scroll">
          <p>{facts.meta.notice} 정확한 내용은 공식 자료와 견본주택에서 확인해 주세요.</p>
          <div className="kinds">{Object.entries(KINDS).map(([k, v]) => <button key={k} aria-pressed={only === k} onClick={() => setOnly(only === k ? '' : k)}><span><Tag k={k} /> {all.filter((r) => r[2] === k).length}개</span><small>{v}</small></button>)}</div>
          {facts.sections.map((q) => {
            const rows = q.items.filter((r) => !only || r[2] === only);
            return rows.length > 0 && <section key={q.title}><h2>{q.title}</h2><dl>{rows.map(([a, b, k, src]) => <div key={a}><dt>{a} <Tag k={k} /></dt><dd>{b}{src !== '-' && <small>{src.replace(/\b[NMHPVGRYLC]\b/g, (m) => SRC[m])}</small>}</dd></div>)}</dl></section>;
          })}
          {get().net && <section>
            <h2>함께 접속한 이웃</h2>
            <p>같은 때 들어온 사람은 서로 보여요. 캐릭터와 펫의 종류, 단지 안 자리, 하는 일, 고른 인사말, 직접 쓴 채팅, 던진 눈, 윷놀이에서 누른 단추, 게임 기록만 서버(Cloudflare)를 거쳐 다른 사람 화면에 전해져요. 이름은 자동으로 붙어요. 로비, 엘리베이터, 집 안에 들어가면 남에게 보이지 않고 채팅도 멈추며, 동·호수도 전하지 않아요. 다만 동 앞까지 걸어가는 모습은 보이니, 그것도 싫으면 메뉴에서 바로 이동해 주세요. 자리와 채팅, 윷판은 서버에 저장하지 않아요.</p>
            <p>채팅은 같은 곳에서 {HEAR}m 안에 있는 이웃에게만 들려요. 동·호수나 전화번호 같은 숫자, 연락처, 욕설은 보내지 못하게 거르지만 모두 막지는 못해요. 불편한 말을 하는 이웃은 채팅 창의 말 숨기기로 안 보이게 할 수 있고, 새로고침하면 풀려요.</p>
          </section>}
          <section>
            <h2>저장과 보내기</h2>
            <p>놓아 본 내 가구와 부른 펫은 이 기기에만 저장돼요. 고른 인테리어 옵션도 이 기기에 저장되고, 옵션을 바꾸면 인기 옵션을 세려고 타입과 고른 옵션만 서버로 가요. 서버에는 옵션마다 몇 명이 골랐는지 숫자만 남고, 누가 골랐는지와 동·호수는 남지 않아요. 게임을 하면 자동으로 붙은 이름과 기록이 서버로 가서, 게임마다 이번 주 다섯 등까지 기록판에 남아요. 다음 주에는 지난주 1등만 보여 주고, 그다음 주에 지워요. 배달로 번 돈은 이번 달 순위를 매기려고 자동으로 붙은 이름과 함께 서버로 가고, 달이 바뀌면 1등만 남기고 지워요. 옵션을 보내는 링크에는 타입과 고른 옵션만 담기고 동·호수는 들어가지 않아요. 배달 주문의 동·호수는 난수로 뽑은 자리라 실제 주문이 아니고, 서버로 보내거나 남기지 않아요. 단체 사진과 배달 사진, 한 장 정리 그림도 이 기기에서만 만들고 서버로 보내지 않아요. 카톡에서 열면 휴대폰의 기본 브라우저로 넘어가면서, 카톡 안에 남아 있던 옵션과 놀이 기록도 휴대폰 안에서 같이 옮겨요. 놓아 본 가구는 옮기지 않아요.</p>
            {get().net && <p>앱을 고치는 데 쓰려고 하루에 몇 기기가 들어왔는지, 기기와 그래픽칩 종류, 느리거나 오류가 난 횟수를 서버에서 숫자로 세요. 동·호수나 인터넷 주소(IP)는 남기지 않아요.</p>}
          </section>
          <section>
            <h2>참고한 공식 자료</h2>
            <ul>{Object.values(facts.meta.sources).map((v) => <li key={v.url}><a href={v.url} target="_blank" rel="noreferrer">{v.name}</a></li>)}</ul>
            <p className="mini">자료 확인일 {facts.meta.checked}. 공식 이미지는 앱에 넣지 않았고, 건물과 평면은 자료를 보고 새로 그렸어요.</p>
          </section>
        </div>
      </div>
    </dialog>
  );
}
