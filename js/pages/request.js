// 의뢰 상세: 수락 / 거절 / 취소 + (로그 첨부·리뷰는 별도 파일)
import { db, getOne, getAll, doc, collection, updateDoc, deleteDoc, serverTimestamp } from "../firebase.js";
import { state, isAdmin, isStar } from "../state.js";
import { esc, statusTag, fmtDate, busy, toast, $ } from "../ui.js";
import { drawLogs, drawUploader } from "./request-logs.js";
import { drawReview } from "./request-review.js";
import { notify } from "../notify.js";

export default async function request(app, { id }) {
  const req = await getOne('requests', id);
  if (!req) { app.innerHTML = `<div class="wrap"><div class="empty">의뢰를 찾을 수 없어요.</div></div>`; return; }
  const logs = (await getAll(collection(db, 'requests', id, 'logs'))).sort((a, b) => a.order - b.order);
  const review = req.status === 'done' ? await getOne('reviews', id) : null;

  const uid = state.user.uid, me = state.char;
  const iAmClient = req.clientOwner === uid;
  const iAmAssignee = req.assigneeOwner === uid;
  const step = { open: 0, declined: 0, accepted: 1, done: 2 }[req.status] ?? 0;

  app.innerHTML = `
    <div class="wrap">
      <a href="#/board" class="mute small">← 의뢰게시판</a>
      <div class="steps">${['접수', '수행 중', '의뢰완료'].map((t, i) => `<span class="${i <= step ? 'on' : ''}">${t}</span>`).join('')}</div>
      <div class="cols">
        <div class="col-main">
          <div class="card">
            <div class="row">${req.targetCharId ? '<span class="tag red">지정의뢰</span>' : '<span class="tag">공개 의뢰</span>'} ${statusTag(req.status)}</div>
            <h1 style="margin:0">${esc(req.title)}</h1>
            <span class="mute small">${fmtDate(req.createdAt)}</span>
            <div class="pre" style="color:#e4e4ea;line-height:1.8">${esc(req.body)}</div>
            ${req.reward ? `<div class="small"><span class="mute">보수</span> ${esc(req.reward)}</div>` : ''}
          </div>
          <div id="logs"></div>
          <div id="review"></div>
        </div>
        <div class="col-side">
          <div class="card">
            ${person('의뢰자', req.clientCharId, req.clientName)}
            ${req.targetCharId ? person('지정 단원', req.targetCharId, req.targetName) : ''}
            ${req.assigneeCharId ? person('담당 단원', req.assigneeCharId, req.assigneeName) : ''}
          </div>
          <div id="act" class="stack"></div>
        </div>
      </div>
    </div>`;

  /* ----- 오른쪽 행동 버튼 ----- */
  const act = $('#act');
  const btn = (label, cls, fn) => {
    const b = document.createElement('button');
    b.className = `btn full ${cls}`; b.textContent = label;
    b.onclick = () => busy(b, fn);
    act.append(b);
  };
  const note = t => act.insertAdjacentHTML('beforeend', `<p class="mute small" style="margin:0">${t}</p>`);
  const reload = () => request(app, { id });
  const client = { charId: req.clientCharId, owner: req.clientOwner };

  if (req.status === 'open') {
    const canTake = isStar(me) && me.id !== req.clientCharId && (!req.targetCharId || req.targetCharId === me.id);
    if (canTake) {
      btn(`${me.name}(으)로 의뢰 수락`, '', async () => {
        await updateDoc(doc(db, 'requests', id), {
          status: 'accepted', assigneeCharId: me.id, assigneeName: me.name, assigneeOwner: uid, acceptedAt: serverTimestamp()
        });
        await notify(client, 'accepted', `[${req.title}] ${me.name} 단원이 의뢰를 수락했어요.`, id);
        toast('의뢰를 수락했어요. 수행 후 역극 로그를 첨부해주세요.'); reload();
      });
    }
    if (req.targetCharId && req.targetCharId === me.id) {
      btn('지정의뢰 거절', 'ghost', async () => {
        if (!confirm('이 지정의뢰를 거절할까요?')) return;
        await updateDoc(doc(db, 'requests', id), { status: 'declined', declinedAt: serverTimestamp() });
        await notify(client, 'declined', `[${req.title}] ${me.name} 단원이 지정의뢰를 거절했어요.`, id);
        reload();
      });
    }
    if (!canTake && !iAmClient) {
      note(req.targetCharId ? '지정된 단원만 수락할 수 있어요.' : (isStar(me) ? '' : '승인된 스타코프 단원 캐릭터로 전환하면 수락할 수 있어요.'));
    }
  }
  if (req.status === 'accepted' && !iAmAssignee) note(`${esc(req.assigneeName)} 단원이 수행 중이에요.`);
  if (req.status === 'declined') note('지정된 단원이 거절한 의뢰예요.');

  if (iAmClient && (req.status === 'open' || req.status === 'declined')) {
    btn('의뢰 취소 (삭제)', 'ghost', async () => {
      if (!confirm('의뢰를 삭제할까요?')) return;
      await deleteDoc(doc(db, 'requests', id));
      toast('삭제했어요.'); location.hash = '#/board';
    });
  }
  if (isAdmin()) {
    btn('관리자: 의뢰 삭제', 'ghost', async () => {
      if (!confirm('첨부 로그와 리뷰까지 모두 삭제할까요?')) return;
      for (const l of logs) await deleteDoc(doc(db, 'requests', id, 'logs', l.id));
      if (review) await deleteDoc(doc(db, 'reviews', id));
      await deleteDoc(doc(db, 'requests', id));
      toast('삭제했어요.'); location.hash = '#/board';
    });
  }

  /* ----- 로그 / 업로드 / 리뷰 ----- */
  drawLogs($('#logs'), logs);
  if (iAmAssignee && (req.status === 'accepted' || req.status === 'done')) {
    drawUploader($('#logs'), req, logs, reload);
  }
  if (req.status === 'done') drawReview($('#review'), req, review, iAmClient, reload);
}

function person(label, id, name) {
  return `<div class="row between"><span class="mute small">${label}</span><a href="#/char/${id}" style="font-weight:700">${esc(name)} →</a></div>`;
}
