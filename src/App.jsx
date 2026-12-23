import { useEffect, useRef, useState } from 'react';
import { Sim } from './engine.js';
import { get, set, toast, useStore } from './store.js';
import { sound } from './sound.js';
import { CAST } from './world/actor.js';
import * as D from './data/site.js';
import facts from './data/facts.json';

let sim;
const TYPES = ['A', 'B', 'C'];
const TIME = [['morning', '아침'], ['day', '낮'], ['sunset', '노을'], ['night', '밤']];
const OUT = [['gate', '단지 정문'], ['plaza', '중앙 광장'], ['play', '어린이 놀이터'], ['lobby', '동 1층 로비'], ['b1', '지하 1층 주차장'], ['b2', '지하 2층 주차장']];
const ROOMS = ['현관', '거실', '주방', '안방', '침실1', '침실2'];
const VIEWS = [['tp', '자유 탐험 3인칭'], ['fp', '자유 탐험 1인칭'], ['drone', '단지 조감 드론뷰'], ['top', '세대 탑뷰']];
const TABS = [['go', '이동'], ['look', '보기'], ['home', '인테리어']];

// 유상옵션 번호는 세대안내의 유상옵션 품목표 기준 (59A / 59B·59C)
const paid = (type, a, b, name) => `유상 ${type === 'A' ? a : b}번 ${name}`;
const FLOOR = [
  ['basic', '강마루', () => '기본'],
  ['vinyl', '륨카펫 6T', () => '무상옵션'],
  ['wide', '광폭강마루(전체)', (t) => paid(t, 13, 12, '마감특화1')],
  ['stone', '에디톤 스톤(거실·주방·복도)', (t) => paid(t, 13, 12, '마감특화2')],
  ['mix', '에디톤 스톤 + 침실 광폭강마루', (t) => paid(t, 13, 12, '마감특화3')],
];
const SWITCH = [
  ['cove', '우물천장 간접조명', (t) => paid(t, 8, 7, '조명특화1')],
  ['fan', '거실 실링팬', (t) => paid(t, 9, 8, '조명특화2')],
  ['mid', '현관 3연동 중문', () => '유상 1번 현관특화1'],
  ['wall', '침실1·2 사이 가변형 벽체', () => '벽을 없앤 통합형은 무상옵션'],
  ['mat', '거실 매트', () => '연출용이고 분양 옵션이 아니에요'],
];

// 동·층을 바꾸면 그 층에 있는 타입·라인으로 맞춘다. want는 마지막에 직접 고른 타입
const pick = (p) => {
  const q = { ...get().sel, ...p }, want = p.type || q.want || q.type, floor = Math.min(q.floor, facts.dongs[q.dong].top);
  const has = (t) => D.linesAt(q.dong, floor, t), type = has(want).length ? want : TYPES.find((t) => has(t).length) || want, lines = has(type);
  set({ sel: { ...q, floor, type, want, line: lines.includes(q.line) ? q.line : lines[0] || null } });
};
const selName = (q) => `${q.dong}동 ${q.line ? D.hoName(q.floor, q.line) : `${q.floor}층`}`;
// 열려 있는 것을 하나씩 닫는다 (휴대폰 뒤로 가기와 PC의 Esc). 닫을 것이 없으면 false
const shut = () => { const q = get(); if (q.notice) set({ notice: false }); else if (q.panel) set({ panel: false }); else if (q.lift.open) set({ lift: { ...q.lift, open: false } }); else if (q.view !== 'walk') sim.setView('walk'); else return false; return true; };
const sheet = () => Math.max(innerHeight * 0.56, 392); // 휴대폰 메뉴 시트의 높이 (ui.css의 .sheet와 같게)

const useMedia = (q) => {
  const [on, setOn] = useState(() => matchMedia(q).matches);
  useEffect(() => { const m = matchMedia(q), f = () => setOn(m.matches); f(); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, [q]);
  return on;
};

export default function App() {
  const cv = useRef(null), s = useStore((x) => x), play = s.screen === 'play', top = s.view === 'top';
  const touch = useMedia('(pointer: coarse)'), wide = useMedia('(min-width: 900px)') && !touch, side = useMedia('(min-width: 640px) and (orientation: landscape)') || wide, slim = useMedia('(max-width: 639px)'), flat = useMedia('(max-height: 560px) and (orientation: landscape)') && !wide; // 큰 휴대폰을 눕히거나 태블릿으로 열어도 터치 기기는 휴대폰 배치를 쓴다
  useEffect(() => {
    if (sim) return;
    const fail = (e) => { console.error(e); set({ fail: String(e?.message || e) }); };
    try { sim = window.__sim = new Sim(cv.current); sim.store = { get, set }; sim.init().catch(fail); } catch (e) { fail(e); } // __sim은 검수 스크립트가 쓴다
  }, []);
  // 카드와 패널이 가리는 만큼 3D 화면의 가운데를 옮긴다
  useEffect(() => {
    if (!sim) return;
    sim.loose = !wide; // 메뉴가 화면 위에 떠 있으면 바깥을 눌러 닫는다
    if (!play) sim.pad = side ? { l: wide ? 530 : 360 } : { b: innerHeight * 0.52 };
    else sim.pad = { ...(top && (flat ? { t: 58, b: 40 } : { t: 62, b: 150 })), ...(s.panel && (slim ? { b: sheet() } : { r: wide ? 324 : 330 })) };
  }, [play, side, wide, slim, flat, s.panel, top]);
  useEffect(() => { if (sim) Object.assign(sim, { shut, pickDong: (dong) => { pick({ dong }); sim.go('lobby'); } }); }, []);
  // 휴대폰에서 뒤로 가기를 누르면 페이지를 떠나지 않고 열려 있는 것부터 닫는다
  useEffect(() => {
    if (!play || !touch) return; let t; const arm = () => { try { history.pushState(null, ''); } catch { /* 막힌 틀 안에서는 그냥 둔다 */ } };
    const back = () => { if (shut()) return arm(); toast('한 번 더 뒤로 가면 앱에서 나가요'); t = setTimeout(arm, 3200); };
    arm(); addEventListener('popstate', back); return () => { clearTimeout(t); removeEventListener('popstate', back); };
  }, [play, touch]);
  if (s.fail) return <Fail text={s.fail} />;
  return (
    <div className={`app${play && !slim && s.panel ? ' shift' : ''}${s.lift.in ? ' car' : ''}`}>
      <canvas ref={cv} className="gl" aria-label="왕숙 한신더휴 센텀 3D 화면" />
      <div className={`fade${s.fade ? ' on' : ''}`} />
      {play ? <Hud s={s} wide={wide} touch={touch} slim={slim} /> : <Start s={s} />}
      {s.toast && <p className="toast" role="status">{s.toast}</p>}
      {s.notice && <Notice />}
    </div>
  );
}

const Fail = ({ text }) => (
  <main className="fail">
    <h1>3D 화면을 띄우지 못했어요</h1>
    <p>브라우저를 최신 버전으로 바꾸거나 다른 브라우저로 열어 주세요.</p>
    <p className="mini">{text}</p>
    <button className="main" onClick={() => location.reload()}>다시 열기</button>
  </main>
);

// 하나만 고르는 단추 묶음. 누르면 바로 움직이는 단추(.acts)와 모양을 다르게 한다
const Seg = ({ name, list, on, pick: choose, off, n = list.length }) => <div className="seg" style={{ '--n': n }} role="group" aria-label={name}>{list.map(([k, t]) => <button key={k} aria-pressed={on === k} disabled={off?.(k)} onClick={() => choose(k)}>{t}</button>)}</div>;
const Switch = ({ on, name, note, flip }) => <button role="switch" aria-checked={on} onClick={flip}><span>{name}{note && <small>{note}</small>}</span><i /></button>;

// ── 시작 화면 ──
function Start({ s }) {
  const [home, setHome] = useState(false), where = useRef(null), ok = s.ready && (!home || s.sel.line);
  useEffect(() => { if (home) where.current.scrollIntoView({ block: 'end', behavior: 'smooth' }); }, [home]);
  const start = () => { sound.unlock(); set({ screen: 'play', fade: true, help: true }); sim.go(home ? '거실' : 'gate'); };
  return (
    <main className={`start card${home ? ' home' : ''}`}>
      <div className="scroll">
        <header>
          <p className="mini">남양주왕숙 A-17BL</p>
          <h1>왕숙 한신더휴 센텀 미리 걷기</h1>
          <p>단지를 걸어 보고, 원하는 세대의 창밖 높이까지 확인해 보세요.</p>
        </header>
        <section><h2>캐릭터</h2><Cast s={s} /></section>
        <section ref={where}>
          <h2>시작 위치</h2>
          <Seg name="시작 위치" list={[[false, '단지 정문에서 시작'], [true, '내 동·호수 바로 가기']]} on={home} pick={setHome} />
          {home && <Unit s={s} />}
        </section>
      </div>
      <footer>
        <button className="main" disabled={!ok} onClick={start}>
          {!s.ready && <i style={{ width: `${s.load * 100}%` }} />}
          <span>{!s.ready ? `${s.loadText} ${Math.round(s.load * 100)}%` : !home ? '정문에서 시작하기' : s.sel.line ? `${selName(s.sel)}에서 시작하기` : '이 층에는 세대가 없어요'}</span>
        </button>
        <p className="mini">{facts.meta.notice} <button className="link" onClick={() => set({ notice: true })}>자료와 추정 부분 보기</button></p>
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
  const walk = s.view === 'walk', car = walk && s.lift.in, keys = walk && s.lift.open && !s.lift.moving, over = !wide && s.panel, free = !over && !(touch && keys); // over: 메뉴가 화면을 덮는 동안에는 다른 것을 치워 3D가 보이게 한다
  useEffect(() => { if (!s.help) return; const t = setTimeout(() => set({ help: false }), 14000); return () => clearTimeout(t); }, [s.help]);
  return (<>
    <p className="where" role="status">{s.where || '이동 중'}</p>
    <div className="left">
      {s.view !== 'top' && !over && !(touch && car) && <MiniMap s={s} />}
      {keys && !over && <Lift lift={s.lift} sel={s.sel} />}
    </div>
    <Panel s={s} wide={wide} slim={slim} />
    {!s.fade && free && (
      <div className={`low ${s.view}`}>
        {touch && s.help && walk && <p className="tip">왼쪽 동그라미로 걷고, 끝까지 밀면 달려요<br />화면을 밀면 둘러보고, 두 손가락으로 확대해요</p>}
        {s.lift.moving && s.lift.target && <p className="riding card"><Arrow up={s.lift.target > s.lift.here} />{D.floorName(s.lift.target)}으로 가는 중</p>}
        {walk && <div className="row">
          {s.hint && (s.still ? <p className="riding card">{s.hint}</p> : <button className="act" onClick={() => sim.act()}>{!touch && <kbd>E</kbd>}{s.hint}</button>)}
          {car && !keys && !s.lift.moving && <button className="act sub" onClick={() => sim.floors()}>층 버튼 보기</button>}
        </div>}
        {!walk && <><button className="act" onClick={() => sim.setView('walk')}>자유 탐험으로 돌아가기</button><p className="tip">{s.view === 'drone' ? <>{touch ? '밀면 돌고 두 손가락으로 확대해요' : '드래그로 돌리고, 휠로 확대하고, WASD로 옮겨요'}<br />동 이름을 누르면 그 동 로비로 가요</> : touch ? '밀어서 옮기고 두 손가락으로 확대해요' : '드래그로 옮기고 휠로 확대해요'}</p></>}
      </div>
    )}
    {!touch && s.help && walk && !s.lift.open && <Help />}
    {touch && free && s.view !== 'top' && <Stick />}
    {touch && free && walk && (
      <div className="thumb">
        <button onClick={() => sim.togglePov()}>{s.fp ? '3인칭' : '1인칭'}<br />보기</button>
        <button className={s.hint && !s.still ? 'on' : ''} disabled={!s.hint || s.still} onClick={() => sim.act()}>상호작용</button>
        <button onPointerDown={() => sim.jump()}>점프</button>
      </div>
    )}
    {!over && <p className="note">
      {wide ? facts.meta.notice : '비공식 시뮬레이션이고 실제 시공과 다를 수 있어요.'}
      <button className="link" onClick={() => set({ notice: true })}>자료 보기</button>
      {!touch && <button className="link" onClick={() => set({ help: !s.help })}>조작법</button>}
    </p>}
  </>);
}

function MiniMap({ s }) {
  return (
    <section className="map card" aria-label="미니맵">
      <button className="bar" aria-expanded={s.map} onClick={() => set({ map: !s.map })}>{s.mapName || '단지 배치도'}<span>{s.map ? '접기' : '펴기'}</span></button>
      {s.map && <canvas ref={(c) => { sim.map = c; }} width={460} height={330} />}
    </section>
  );
}

function Panel({ s, wide, slim }) {
  const close = () => set({ panel: false }), go = (w) => { if (!wide) close(); sim.go(w); }, view = (v) => { if (!wide) close(); sim.setView(v); };
  const type = s.inUnit?.type || s.sel.type, walk = s.view === 'walk';
  if (!s.panel) return <button className="tools" aria-expanded="false" onClick={() => set({ panel: true })}>메뉴</button>;
  return (
    <aside className={`panel card${slim ? ' sheet' : ''}`} aria-label="메뉴">
      <header>
        <nav>{TABS.map(([k, n]) => <button key={k} aria-pressed={s.tab === k} onClick={() => set({ tab: k })}>{n}</button>)}</nav>
        <button className="fold" onClick={close}>{slim ? '닫기' : '접기'}</button>
      </header>
      <div className="scroll" key={s.tab}>
        {s.tab === 'go' && <>
          <section>
            <h2>내 세대 선택</h2><Unit s={s} />
            <button className="main" disabled={!s.sel.line} onClick={() => go('거실')}>{s.sel.line ? `${selName(s.sel)} 거실로 이동` : '이 층에는 세대가 없어요'}</button>
            <p className="mini">방을 골라서 바로 갈 수도 있어요.</p>
            <div className="acts c3">{ROOMS.map((r) => <button key={r} disabled={!s.sel.line} onClick={() => go(r)}>{r}</button>)}</div>
          </section>
          <section>
            <h2>단지 빠른 이동</h2>
            <div className="acts c2">{OUT.map(([k, n]) => <button key={k} onClick={() => go(k)}>{n}</button>)}</div>
            <p className="mini">로비와 주차장은 {s.sel.dong}동 쪽으로 가요.</p>
          </section>
        </>}
        {s.tab === 'look' && <>
          <section><h2>캐릭터</h2><Cast s={s} /></section>
          <section><h2>시간대</h2><Seg name="시간대" list={TIME} on={s.time} pick={(k) => sim.setTime(k)} /></section>
          <section>
            <h2>시점</h2>
            <Seg name="시점" n={2} list={VIEWS} on={walk ? (s.fp ? 'fp' : 'tp') : s.view} off={(k) => k === 'top' && !s.inUnit && !s.sel.line} pick={(k) => { if (k !== 'fp' && k !== 'tp') return view(k); set({ fp: k === 'fp' }); if (!walk) view('walk'); }} />
          </section>
          <section>
            <h2>소리와 도움말</h2>
            <div className="list">
              <Switch name="효과음" on={s.sound} flip={() => { sound.unlock(); if (s.sound) sound.hum(0); set({ sound: !s.sound }); }} />
              <button onClick={() => { if (!wide) close(); if (!walk) sim.setView('walk'); set({ help: true }); }}>조작법 다시 보기</button>
              <button onClick={() => set({ notice: true })}>자료 출처와 추정 부분 보기</button>
            </div>
          </section>
        </>}
        {s.tab === 'home' && <>
          {!s.inUnit && <section><p className="mini">세대 안에 들어가면 바뀌는 모습이 바로 보여요.</p><button className="main" disabled={!s.sel.line} onClick={() => go('거실')}>{s.sel.line ? `${selName(s.sel)} 59${s.sel.type} 들어가기` : '이 층에는 세대가 없어요'}</button></section>}
          <section>
            <h2>바닥재</h2>
            <div className="list">{FLOOR.map(([k, n, tag]) => <button key={k} aria-pressed={s.opt.floor === k} onClick={() => sim.setOpt('floor', k)}><i data-f={k} /><span>{n}<small>{tag(type)}</small></span></button>)}</div>
          </section>
          <section>
            <h2>가구 배치</h2>
            <Seg name="가구 배치" list={[[false, '빈 집'], [true, '기본 가구']]} on={s.opt.furn} pick={(v) => sim.setOpt('furn', v)} />
          </section>
          <section>
            <h2>조명·벽·매트</h2>
            <div className="list">{SWITCH.map(([k, n, tag]) => <Switch key={k} name={n} note={tag(type)} on={s.opt[k]} flip={() => sim.setOpt(k, !s.opt[k])} />)}</div>
          </section>
        </>}
      </div>
    </aside>
  );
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
const KEYS = [['WASD, 방향키', '걷기'], ['Shift', '달리기'], ['Space', '점프'], ['마우스 드래그', '둘러보기'], ['마우스 휠', '가까이, 멀리'], ['E', '엘리베이터, 문'], ['V', '1인칭, 3인칭'], ['Esc', '열린 창 닫기']];
function Help() {
  return <section className="help card" aria-label="조작법"><header><h2>조작법</h2><button onClick={() => set({ help: false })}>닫기</button></header><dl>{KEYS.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></section>;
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
const KINDS = { 확인: '공식 자료에 적힌 내용', 추정: facts.meta.estimate, 미확인: '공식 자료에서 찾지 못한 내용', 연출: '보기 좋게 넣은 배경과 소품' };
const SRC = { N: '입주자모집공고문', M: '마감재리스트', H: '공식 홈페이지', P: '세대안내', V: 'E-모델하우스' };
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
            return rows.length > 0 && <section key={q.title}><h2>{q.title}</h2><dl>{rows.map(([a, b, k, src]) => <div key={a}><dt>{a} <Tag k={k} /></dt><dd>{b}{src !== '-' && <small>{src.replace(/\b[NMHPV]\b/g, (m) => SRC[m])}</small>}</dd></div>)}</dl></section>;
          })}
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
