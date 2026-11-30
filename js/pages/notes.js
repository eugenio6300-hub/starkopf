// 알림함: 지금 캐릭터에게 온 알림 + 다른 캐릭터 알림 개수
import { db, doc, updateDoc, deleteDoc } from "../firebase.js";
import { state, useChar } from "../state.js";
import { unreadFor } from "../notify.js";
import { esc, fmtDate, busy, toast } from "../ui.js";
import { redrawHeader } from "../app.js";

const ICON = { done: '✔', accepted: '▶', declined: '✕', direct: '✦', review: '★', approved: '✦', rejected: '✕', role: '✦' };

export default async function notes(app) {
  const me = state.char;
  const list = state.notes.filter(n => n.toCharId === me.id);
  const others = state.chars.filter(c => c.id !== me.id && unreadFor(c.id) > 0);

  app.innerHTML = `
    <div class="wrap" style="max-width:720px">
      <div class="row between" style="align-items:flex-end">
        <div><div class="eyebrow">NOTIFICATIONS</div><h1>${esc(me.name)}의 알림</h1></div>
        <div class="row">
          ${list.some(n => !n.read) ? '<button class="btn ghost sm" id="allRead">모두 읽음</button>' : ''}
          ${list.some(n => n.read) ? '<button class="btn ghost sm" id="clean">읽은 알림 지우기</button>' : ''}
        </div>
      </div>

      ${others.length ? `<div class="card dash">
        <strong class="small">다른 캐릭터에도 새 알림이 있어요</strong>
        <div class="row">${others.map(c => `<button class="btn ghost sm" data-sw="${c.id}">${esc(c.name)} <span class="badge">${unreadFor(c.id)}</span></button>`).join('')}</div>
      </div>` : ''}

      <div class="stack">
        ${list.length ? list.map(n => `
          <button class="card note ${n.read ? '' : 'new'}" data-id="${n.id}">
            <span class="note-ico" aria-hidden="true">${ICON[n.type] || '•'}</span>
            <span style="flex:1;min-width:0">
              <span style="display:block">${esc(n.text)}</span>
              <span class="mute small">${fmtDate(n.createdAt)}${n.read ? '' : ' · 새 알림'}</span>
            </span>
          </button>`).join('') : '<div class="empty">아직 알림이 없어요.</div>'}
      </div>
    </div>`;

  // 알림 누르기 → 읽음 처리 후 해당 의뢰로
  app.querySelectorAll('[data-id]').forEach(b => b.onclick = async () => {
    const n = list.find(x => x.id === b.dataset.id);
    if (!n.read) await updateDoc(doc(db, 'notifications', n.id), { read: true }).catch(console.warn);
    if (n.requestId) location.hash = `#/req/${n.requestId}`;
    else if (['approved', 'rejected', 'role'].includes(n.type)) location.hash = `#/char/${me.id}`;
  });

  const allRead = app.querySelector('#allRead');
  if (allRead) allRead.onclick = () => busy(allRead, async () => {
    for (const n of list.filter(x => !x.read)) await updateDoc(doc(db, 'notifications', n.id), { read: true });
  });

  const clean = app.querySelector('#clean');
  if (clean) clean.onclick = () => busy(clean, async () => {
    for (const n of list.filter(x => x.read)) await deleteDoc(doc(db, 'notifications', n.id));
    toast('읽은 알림을 지웠어요.');
  });

  app.querySelectorAll('[data-sw]').forEach(b => b.onclick = () => {
    useChar(b.dataset.sw);
    redrawHeader();
    notes(app);
  });
}
