// 중앙 광장 OX 퀴즈의 안내 띠, 문제 카드, O·X 단추, 결과. 진행과 채점은 play/ox.js가 맡는다
import { QUIZ, WHEN } from './data/ox.js';
import './ox.css';

const span = (n) => (n >= 60 ? `${Math.floor(n / 60)}분 ${n % 60}초` : `${n}초`);
const Mark = ({ w }) => <svg viewBox="0 0 48 48" role="img" aria-label={w}>{w === 'O' ? <circle cx="24" cy="24" r="14" /> : <path d="M12 12 36 36M36 12 12 36" />}</svg>;

export function Ox({ q, sim }) {
  const { ph, k, left, my, res } = q, item = QUIZ[k];
  if (!q.on) return !q.off && ph !== 'end' && (
    <section className="ox call card" aria-label="OX 퀴즈 안내">
      <p><b>중앙 광장 OX 퀴즈</b><span>{ph === 'wait' ? <>{WHEN} 시작 <i>{span(left)} 남음</i></> : ph === 'intro' ? '지금 시작해요!' : `지금 하는 중 (${k + 1}번 문제)`}</span></p>
      <div><button className="main" onClick={() => sim.go('ox')}>광장으로 가기</button><button onClick={() => sim.ox.close()}>닫기</button></div>
    </section>
  );
  if (ph === 'end') { const { r, of, best, top } = q.fin, alone = of < 2; return (
    <section className="ox end card" role="status">
      <h2>{q.seen ? <>{QUIZ.length}문제 중 <b>{q.mine}개</b> 맞혔어요!</> : 'OX 퀴즈가 끝났어요'}</h2>
      {!alone && <p className="big">{q.seen > 0 && <>{of}명 중 <b>{r}등</b>{r === 1 && q.mine > 0 && ' · 왕관을 썼어요'}</>}</p>}
      {best > 0 && !alone && <p>1등은 <b>{top.slice(0, 3).join(', ')}</b>{top.length > 3 ? ` 외 ${top.length - 3}명` : ''} ({best}개)</p>}
      {alone && <p>함께해 주셔서 고마워요!</p>}
    </section>
  ); }
  if (ph === 'wait' || ph === 'intro') return (
    <section className="ox card" aria-label="OX 퀴즈 안내">
      <header><small>{WHEN} OX 퀴즈</small><small>모인 사람 <b>{q.here}명</b></small></header>
      <h2>{ph === 'wait' ? <>시작까지 <b>{span(left)}</b></> : <>첫 문제까지 <b>{left}초</b></>}</h2>
      <p>맞으면 파란 O, 아니면 빨간 X 칸에 서 주세요. 모두 {QUIZ.length}문제, 1등은 왕관을 써요!</p>
    </section>
  );
  return (
    <section className={`ox card${res ? (res.my ? (res.ok ? ' yes' : ' no') : '') : ''}`} aria-label="OX 퀴즈">
      <header><small>문제 {k + 1} / {QUIZ.length}</small><small>내 점수 <b>{q.mine}</b></small></header>
      <h2 aria-live="polite">{item.q}</h2>
      {res || ph === 'show' ? <p className="why" role="status"><span className={`m ${item.a}`}><Mark w={item.a} /></span><span>{res && <b>{res.my ? (res.ok ? '맞았어요!' : '아쉬워요!') : '칸 밖에 있었어요.'}</b>} {item.why}</span></p>
        : <div className="time" data-last={left <= 3}><i key={k} style={{ animationDuration: '13s', animationDelay: `${left - 13}s` }} /><b>{ph === 'lock' ? '그만!' : left}</b></div>}
    </section>
  );
}

// 화면 아래의 큰 단추. 누르면 캐릭터가 그 칸으로 걸어간다
export function Pick({ q, sim }) {
  const { ph, my, res } = q; if (ph === 'end') return null; const off = !/wait|intro|ask/.test(ph);
  return (
    <div className="oxk" role="group" aria-label="O 또는 X 칸으로 가기">
      {['O', 'X'].map((w) => <button key={w} className={`${w}${res ? (res.a === w ? ' right' : ' wrong') : ''}`} aria-pressed={my === w} aria-label={`${w} 칸으로 가기`} disabled={off} onClick={() => sim.ox.pick(w)}><Mark w={w} />{res && <small>{res[w]}명</small>}</button>)}
    </div>
  );
}
