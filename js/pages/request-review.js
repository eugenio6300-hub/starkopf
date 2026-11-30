// 완료된 의뢰의 단원 리뷰 (의뢰자가 작성 → 담당 단원 프로필에 표시)
import { db, doc, setDoc, deleteDoc, serverTimestamp } from "../firebase.js";
import { esc, starText, fmtDate, busy, toast } from "../ui.js";
import { notify } from "../notify.js";

export function drawReview(box, req, review, iAmClient, reload) {
  if (review) {
    box.innerHTML = `
      <div class="card" style="border-top:3px solid var(--red)">
        <div class="row between"><h2>단원 리뷰</h2><span class="stars">${starText(review.rating)}</span></div>
        <div class="pre" style="color:#e4e4ea">${esc(review.text)}</div>
        <div class="row between">
          <span class="mute small">${esc(review.clientName)} · ${fmtDate(review.createdAt)}</span>
          ${iAmClient ? '<button class="btn ghost sm" id="rvDel">리뷰 삭제</button>' : ''}
        </div>
      </div>`;
    const del = box.querySelector('#rvDel');
    if (del) del.onclick = () => busy(del, async () => {
      if (!confirm('리뷰를 삭제할까요?')) return;
      await deleteDoc(doc(db, 'reviews', req.id));
      reload();
    });
    return;
  }
  if (!iAmClient) return;

  let rating = 5;
  box.innerHTML = `
    <form class="card" id="rv">
      <h2>단원 리뷰 남기기</h2>
      <p class="mute small" style="margin:0">${esc(req.assigneeName)} 단원의 프로필 '단원 리뷰' 칸에 표시돼요.</p>
      <div class="chips" id="rate">${[1, 2, 3, 4, 5].map(n => `<button type="button" class="chip ${n === 5 ? 'on' : ''}" data-n="${n}" aria-label="${n}점">${'★'.repeat(n)}</button>`).join('')}</div>
      <textarea class="inp" id="rvText" required maxlength="1000" placeholder="임무 후기를 적어주세요"></textarea>
      <button class="btn" type="submit">리뷰 등록</button>
    </form>`;

  box.querySelectorAll('[data-n]').forEach(b => b.onclick = () => {
    rating = +b.dataset.n;
    box.querySelectorAll('[data-n]').forEach(x => x.classList.toggle('on', x === b));
  });

  const form = box.querySelector('#rv');
  form.onsubmit = e => {
    e.preventDefault();
    busy(form.querySelector('button[type=submit]'), async () => {
      await setDoc(doc(db, 'reviews', req.id), {
        requestId: req.id, title: req.title,
        starCharId: req.assigneeCharId, starName: req.assigneeName,
        clientCharId: req.clientCharId, clientName: req.clientName, clientOwner: req.clientOwner,
        rating, text: box.querySelector('#rvText').value.trim(), createdAt: serverTimestamp()
      });
      await notify({ charId: req.assigneeCharId, owner: req.assigneeOwner }, 'review',
        `${req.clientName}님이 [${req.title}]에 리뷰를 남겼어요. ${'★'.repeat(rating)}`, req.id);
      toast('리뷰를 남겼어요.');
      reload();
    });
  };
}
