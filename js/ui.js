// 화면 공용 도우미: 글자 이스케이프, 토스트, 로고, 아바타, 태그, 날짜
export const ROLES = ['단장', '부단장', '전투팀장', '의료팀장'];

export const STATUS = {
  open: { label: '접수중', cls: '' },
  accepted: { label: '진행중', cls: 'red' },
  done: { label: '의뢰완료', cls: 'line' },
  declined: { label: '거절됨', cls: 'line' }
};

// HTML 특수문자 처리 (사용자가 쓴 글은 꼭 이걸로 감싸기)
export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export function toast(msg) {
  const t = $('#toast');
  t.textContent = msg; t.hidden = false;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => { t.hidden = true; }, 2600);
}

export function logo(size = 34) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 100 100" aria-hidden="true">
    <path d="M50 4L53.4 41.7L64.4 35.6L58.3 46.6L96 50L58.3 53.4L64.4 64.4L53.4 58.3L50 96L46.6 58.3L35.6 64.4L41.7 53.4L4 50L41.7 46.6L35.6 35.6L46.6 41.7Z" fill="#0b0b0c" stroke="#d4122e" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M50 4V96M4 50H96" stroke="#d4122e" stroke-width=".6"/>
    <path d="M50 42L52 48L58 50L52 52L50 58L48 52L42 50L48 48Z" fill="#d4122e"/></svg>`;
}

// 캐릭터 아바타 (사진 없으면 이름 첫 글자)
export function ava(c, size = '') {
  const name = c?.name || '?';
  if (c?.avatar) return `<span class="ava ${size}" style="background-image:url('${c.avatar}')" role="img" aria-label="${esc(name)}"></span>`;
  return `<span class="ava ${size}" aria-hidden="true">${esc(name.slice(0, 1))}</span>`;
}

export function charTags(c) {
  let s = '';
  if (c?.star === 'approved') s += `<span class="tag red">단원</span> `;
  else if (c?.star === 'pending') s += `<span class="tag line">단원 승인 대기</span> `;
  else s += `<span class="tag line">일반</span> `;
  if (c?.role) s += `<span class="tag">${esc(c.role)}</span>`;
  return s;
}

export function statusTag(st) {
  const s = STATUS[st] || STATUS.open;
  return `<span class="tag ${s.cls}">${s.label}</span>`;
}

export function fmtDate(ts) {
  if (!ts?.seconds) return '방금';
  const d = new Date(ts.seconds * 1000);
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}.${p(d.getMonth() + 1)}.${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

export const starText = n => '★'.repeat(n) + '☆'.repeat(5 - n);

// 직책 순서대로 정렬 (단장 → 부단장 → … → 직책 없음)
export function byRole(a, b) {
  const ia = ROLES.indexOf(a.role), ib = ROLES.indexOf(b.role);
  return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || (a.name || '').localeCompare(b.name || '');
}

// 버튼 누르는 동안 잠그기
export async function busy(btn, fn) {
  const old = btn.textContent;
  btn.disabled = true; btn.textContent = '처리 중…';
  try { return await fn(); }
  catch (e) { console.error(e); toast(errMsg(e)); }
  finally { btn.disabled = false; btn.textContent = old; }
}

export function errMsg(e) {
  const c = e?.code || '';
  if (c.includes('permission')) return '권한이 없어요.';
  if (c.includes('wrong-password') || c.includes('invalid-credential')) return '이메일 또는 비밀번호가 맞지 않아요.';
  if (c.includes('email-already')) return '이미 가입된 이메일이에요.';
  if (c.includes('weak-password')) return '비밀번호는 6자 이상이어야 해요.';
  if (c.includes('invalid-email')) return '이메일 형식을 확인해주세요.';
  return e?.message || '오류가 났어요.';
}
