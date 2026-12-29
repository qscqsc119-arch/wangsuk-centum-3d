// 카톡 안에서 열린 앱을 휴대폰의 기본 브라우저로 넘길 때 쓰는 주소. 카톡 안 창으로 보면 채팅방과 오갈 수 없어서 밖에서 따로 연다
// 카카오가 공식으로 알려 주는 방법이 아니라 널리 쓰이는 방법이다. 안 듣는 휴대폰이 있을 수 있어 안내 화면(enter.js)을 함께 둔다
const apple = (ua) => /iPhone|iPad|iPod/.test(ua);
export const inKakao = (ua) => /KAKAOTALK/i.test(ua) && !/scrap/i.test(ua); // scrap: 링크 미리보기를 만드는 카카오 서버
export const outside = (href) => `kakaotalk://web/openExternal?url=${encodeURIComponent(href)}`;
export const again = (ua, href) => (apple(ua) ? outside(href) : `intent://${href.replace(/^https?:\/\//, '')}#Intent;scheme=https;package=com.android.chrome;end`); // 저절로 안 넘어간 안드로이드는 크롬을 바로 부른다
export const closer = (ua) => (apple(ua) ? 'kakaoweb://closeBrowser' : 'kakaotalk://inappbrowser/close');

// 브라우저끼리는 저장한 것을 나눠 보지 못한다. 카톡 안에 쌓아 둔 옵션·도장·놀이 기록을 주소의 # 뒤에 실어 옮긴다. 내 가구는 길어서 빼고, 화면 안내에도 그렇게 적었다
// # 뒤는 인터넷으로 나가지 않는다. 동·호수는 저장한 적이 없어 담길 것도 없다
const KEYS = ['opt', 'stamps', 'gym', 'golf', 'range', 'play'], some = (t) => t?.length > 2, parse = (f) => { try { return JSON.parse(f()); } catch { return null; } };
const ok = (v) => typeof v === 'boolean' || Number.isFinite(v) || (typeof v === 'string' && /^[\w-]{1,12}$/.test(v)); // 누가 주소를 고쳐 보내도 숫자와 짧은 이름만 받는다
export const load = (hash, read) => { const q = {}; for (const k of KEYS) { const v = some(read(k)) && parse(() => read(k)); if (v) q[k] = v; } const t = Object.keys(q).length ? btoa(JSON.stringify(q)) : ''; return `${hash ? `${hash}&` : ''}keep=${encodeURIComponent(t.length < 4000 ? t : '')}`; }; // 옮길 것이 없어도 keep은 붙인다. 카톡에서 넘어왔다는 표시다
export const unload = (hash, read, write) => { // 실려 온 것을 이 브라우저에 적고, 남은 주소를 돌려준다. 이미 있는 기록은 덮지 않는다
  const p = new URLSearchParams(hash), t = p.get('keep'); if (t === null) return hash; const q = t.length < 4000 && parse(() => atob(t));
  for (const k of KEYS) { const v = q?.[k]; if (some(read(k)) || !v || typeof v !== 'object' || Array.isArray(v) !== (k === 'stamps')) continue; write(k, JSON.stringify(k === 'stamps' ? v.filter(ok) : Object.fromEntries(Object.entries(v).filter((e) => ok(e[1]))))); }
  p.delete('keep'); return `${p}`;
};
