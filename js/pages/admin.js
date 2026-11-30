// 관리자 화면: 단원 승인 / 직책 부여 / 캐릭터·계정 관리
import { db, getAll, collection, doc, updateDoc, deleteDoc } from "../firebase.js";
import { loadMyChars } from "../state.js";
import { esc, ROLES, byRole, charTags, busy, toast } from "../ui.js";
import { notify } from "../notify.js";

const MENU = [['approve', '단원 등록 승인'], ['roles', '직책 부여'], ['chars', '전체 캐릭터'], ['users', '계정']];

export default async function admin(app, { params }) {
  let tab = params.get('tab') || 'approve';
  const [chars, users] = await Promise.all([getAll(collection(db, 'characters')), getAll(collection(db, 'users'))]);
  const email = uid => users.find(u => u.id === uid)?.email || '(알 수 없음)';
  const reload = () => admin(app, { params: new URLSearchParams({ tab }) });
  const pending = chars.filter(c => c.star === 'pending');

  app.innerHTML = `
    <div class="wrap">
      <div><div class="eyebrow">ADMIN</div><h1>관리자</h1></div>
      <div class="chips">${MENU.map(([k, t]) => `<button class="chip ${k === tab ? 'on' : ''}" data-m="${k}">${t}${k === 'approve' && pending.length ? ` (${pending.length})` : ''}</button>`).join('')}</div>
      <div id="body"></div>
      <p class="mute small">의뢰 삭제는 각 의뢰 상세 화면 아래 '관리자: 의뢰 삭제' 버튼으로 할 수 있어요.</p>
    </div>`;
  app.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { tab = b.dataset.m; reload(); });

  const body = app.querySelector('#body');
  // 캐릭터 정보 바꾸고, 그 캐릭터에게 알림 보내기
  const set = (id, data, msg, type, text) => async () => {
    await updateDoc(doc(db, 'characters', id), data);
    const c = chars.find(x => x.id === id);
    if (c && type) await notify({ charId: c.id, owner: c.ownerUid }, type, text);
    await loadMyChars();
    toast(msg); reload();
  };

  if (tab === 'approve') {
    body.innerHTML = pending.length ? `<div class="stack">${pending.map(c => `
      <div class="card red row between" style="flex-direction:row">
        <span><strong>${esc(c.name)}</strong> <span class="mute small">· ${esc(email(c.ownerUid))}</span></span>
        <span class="row"><button class="btn sm" data-ok="${c.id}">승인</button><button class="btn ghost sm" data-no="${c.id}">거절</button></span>
      </div>`).join('')}</div>` : '<div class="empty">승인 대기 중인 캐릭터가 없어요.</div>';
    body.querySelectorAll('[data-ok]').forEach(b => b.onclick = () => busy(b, set(b.dataset.ok, { star: 'approved' }, '승인했어요.', 'approved', '스타코프 단원 등록이 승인됐어요. 이제 의뢰를 수락할 수 있어요.')));
    body.querySelectorAll('[data-no]').forEach(b => b.onclick = () => busy(b, set(b.dataset.no, { star: 'none', role: '' }, '거절했어요.', 'rejected', '스타코프 단원 등록 신청이 거절됐어요.')));
  }

  if (tab === 'roles') {
    const stars = chars.filter(c => c.star === 'approved').sort(byRole);
    body.innerHTML = stars.length ? table(['캐릭터', '계정', '직책', ''], stars.map(c => `
      <tr><td><a href="#/char/${c.id}"><strong>${esc(c.name)}</strong></a></td><td class="mute">${esc(email(c.ownerUid))}</td>
      <td><select class="inp" data-sel="${c.id}" aria-label="${esc(c.name)} 직책">
        <option value="">직책 없음</option>${ROLES.map(r => `<option ${c.role === r ? 'selected' : ''}>${r}</option>`).join('')}
      </select></td><td><button class="btn white sm" data-role="${c.id}">적용</button></td></tr>`)) : '<div class="empty">승인된 단원이 없어요.</div>';
    body.querySelectorAll('[data-role]').forEach(b => b.onclick = () => {
      const role = body.querySelector(`[data-sel="${b.dataset.role}"]`).value;
      busy(b, set(b.dataset.role, { role }, '직책을 적용했어요.', 'role', role ? `직책이 '${role}'(으)로 정해졌어요.` : '직책이 해제됐어요.'));
    });
  }

  if (tab === 'chars') {
    body.innerHTML = table(['캐릭터', '계정', '상태', ''], chars.sort(byRole).map(c => `
      <tr><td><a href="#/char/${c.id}"><strong>${esc(c.name)}</strong></a></td><td class="mute">${esc(email(c.ownerUid))}</td>
      <td>${charTags(c)}</td>
      <td class="row">${c.star === 'approved' ? `<button class="btn ghost sm" data-off="${c.id}">단원 해제</button>` : ''}
      <button class="btn ghost sm" data-del="${c.id}">삭제</button></td></tr>`));
    body.querySelectorAll('[data-off]').forEach(b => b.onclick = () => busy(b, set(b.dataset.off, { star: 'none', role: '' }, '단원에서 해제했어요.', 'rejected', '스타코프 단원에서 해제됐어요.')));
    body.querySelectorAll('[data-del]').forEach(b => b.onclick = () => busy(b, async () => {
      if (!confirm('이 캐릭터를 삭제할까요?')) return;
      await deleteDoc(doc(db, 'characters', b.dataset.del));
      toast('삭제했어요.'); reload();
    }));
  }

  if (tab === 'users') {
    body.innerHTML = table(['이메일', '캐릭터', '관리자'], users.map(u => `
      <tr><td>${esc(u.email)}</td><td>${chars.filter(c => c.ownerUid === u.id).map(c => esc(c.name)).join(', ') || '<span class="mute">없음</span>'}</td>
      <td>${u.isAdmin ? '<span class="tag red">관리자</span>' : ''}</td></tr>`));
  }
}

function table(head, rows) {
  return `<div class="tbl-wrap"><table class="tbl"><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead>
    <tbody>${rows.join('')}</tbody></table></div>`;
}
