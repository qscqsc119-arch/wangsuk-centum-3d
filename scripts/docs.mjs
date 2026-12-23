// facts.json → docs/공식자료_발췌.md  (npm run docs)
import fs from 'node:fs';
import { CATS, OPTIONS, TYPES, price, tagOf } from '../src/data/options.js';
import { LOTS, USE, area, demo, storeys } from '../src/data/around.js';
const f = JSON.parse(fs.readFileSync(new URL('../src/data/facts.json', import.meta.url)));
const { meta } = f, esc = (s) => String(s).replaceAll('|', '/');
const n = (t) => f.sections.flatMap((s) => s.items).filter((i) => i[2] === t).length;
const won = (o, v) => TYPES.map((t) => (price(o, v, t) === null ? '선택 불가' : tagOf(o, v, t) || '-')).join(' | ');
const opts = OPTIONS.filter((o) => o.cat !== 'show').flatMap((o) => (o.list || [[true, o.name, o.note]]).map(([v, name, note]) => `| ${CATS.find((c) => c[0] === o.cat)[1]} | ${o.name} | ${name} | ${note || '-'} | ${won(o, v)} |`));
const lots = LOTS.filter((l) => l.name && l.use !== 'green').map((l) => { const k = demo(l).length; return `| ${l.name}${l.note ? ` (${l.note})` : ''} | ${USE[l.use].cap} | ${l.m2 ? `${l.m2.toLocaleString('ko-KR')}㎡` : '-'} | ${Math.round(area(l.p)).toLocaleString('ko-KR')}㎡ | ${k}동, ${storeys(l)}층 |`; });
const out = [
  `# ${meta.name} 공식 자료 발췌`, '',
  `- 단지: ${meta.block}`, `- 확인한 날: ${meta.checked}`, `- ${meta.notice}`, '',
  '이 문서는 `src/data/facts.json`에서 자동으로 만들어요. 고칠 때는 JSON을 고치고 `npm run docs`를 실행하세요.', '',
  '## 구분', '', '| 표시 | 뜻 | 항목 수 |', '|---|---|---|',
  `| 확인 | 공식 자료에 적혀 있는 내용 | ${n('확인')} |`, `| 추정 | ${meta.estimate}. 공개 치수가 없는 값 | ${n('추정')} |`, `| 미확인 | 공식 자료에서 찾지 못한 내용. 화면에도 미확인으로 표시 | ${n('미확인')} |`, `| 연출 | 보기 좋게 넣은 배경과 소품 | ${n('연출')} |`, '',
  '## 출처', '', '| 기호 | 자료 | 주소 |', '|---|---|---|', ...Object.entries(meta.sources).map(([k, s]) => `| ${k} | ${s.name} | <${s.url}> |`), '',
  '## 동호수표', '', '| 동 | 최고층 | 호 라인 (타입, 층) |', '|---|---|---|',
  ...Object.entries(f.dongs).map(([d, v]) => `| ${d}동 | ${v.top}층 | ${Object.entries(v.lines).map(([l, [t, a, b]]) => `${l}호 59${t} ${a}~${b}층`).join(', ')} |`), '',
  ...f.sections.flatMap((s) => [`## ${s.title}`, '', '| 항목 | 내용 | 구분 | 근거 |', '|---|---|---|---|', ...s.items.map((i) => `| ${i.map(esc).join(' | ')} |`), '']),
  '## 옵션 금액', '', '입주자모집공고문 9~10쪽의 추가선택품목 표를 옮긴 값이에요. 부가가치세 포함, 취득세 별도. 앱의 인테리어 탭도 같은 데이터(`src/data/options.js`)를 써요.', '', '| 묶음 | 옵션 | 선택 | 구성 | 59A | 59B | 59C |', '|---|---|---|---|---|---|---|', ...opts, '',
  '## 단지 밖 용지와 예시 건물', '', '용도와 층수 상한은 확인한 값, 그림에서 잰 넓이는 추정, 예시 건물의 동 수와 층수는 연출이에요. 실제 건물의 높이와 배치는 공개된 자료가 없어요(`src/data/around.js`).', '', '| 용지 | 층수 상한 | 고시 면적 | 그림에서 잰 넓이 | 예시 건물 |', '|---|---|---|---|---|', ...lots, '',
];
fs.writeFileSync(new URL('../docs/공식자료_발췌.md', import.meta.url), out.join('\n'));
console.log('docs/공식자료_발췌.md 작성');
