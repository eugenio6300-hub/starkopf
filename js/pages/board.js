// 의뢰게시판 (목록 + 필터)
import { db, getAll, collection, query, orderBy, limit } from "../firebase.js";
import { state } from "../state.js";
import { esc, statusTag, fmtDate } from "../ui.js";

const FILTERS = [
  ['all', '전체'], ['open', '공개 · 접수중'], ['direct', '지정의뢰'],
  ['accepted', '진행중'], ['done', '의뢰완료'], ['mine', '내 캐릭터 관련']
];

export default async function board(app, { params }) {
  let filter = params.get('f') || 'all';
  const all = await getAll(query(collection(db, 'requests'), orderBy('createdAt', 'desc'), limit(200)));

  const pass = r => {
    const me = state.char.id;
    switch (filter) {
      case 'open': return !r.targetCharId && r.status === 'open';
      case 'direct': return !!r.targetCharId;
      case 'accepted': return r.status === 'accepted';
      case 'done': return r.status === 'done';
      case 'mine': return [r.clientCharId, r.targetCharId, r.assigneeCharId].includes(me);
      default: return true;
    }
  };

  const draw = () => {
    const list = all.filter(pass);
    app.innerHTML = `
      <div class="wrap">
        <div class="row between" style="align-items:flex-end">
          <div><div class="eyebrow">REQUEST BOARD</div><h1>의뢰게시판</h1></div>
          <a class="btn" href="#/new">+ 의뢰 올리기</a>
        </div>
        <div class="chips">${FILTERS.map(([k, t]) => `<button class="chip ${k === filter ? 'on' : ''}" data-f="${k}">${t}</button>`).join('')}</div>
        <div class="stack">
          ${list.length ? list.map(row).join('') : '<div class="empty">해당하는 의뢰가 없어요.</div>'}
        </div>
      </div>`;
    app.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { filter = b.dataset.f; draw(); });
  };
  draw();
}

function row(r) {
  const who = r.targetCharId ? `→ ${esc(r.targetName)}` : '';
  const doing = r.assigneeName ? ` · 담당 ${esc(r.assigneeName)}` : '';
  return `
    <a class="card" href="#/req/${r.id}">
      <div class="row between">
        <div class="row" style="min-width:0">
          ${r.targetCharId ? '<span class="tag red">지정의뢰</span>' : '<span class="tag">공개</span>'}
          <strong style="font-size:17px">${esc(r.title)}</strong>
        </div>
        ${statusTag(r.status)}
      </div>
      <span class="mute" style="display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">${esc(r.body)}</span>
      <span class="small" style="color:var(--sub)">의뢰자 ${esc(r.clientName)} ${who}${doing} · ${fmtDate(r.createdAt)}${r.logCount ? ` · 로그 ${r.logCount}장` : ''}</span>
    </a>`;
}
