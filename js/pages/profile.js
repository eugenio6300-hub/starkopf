// 캐릭터 프로필: 피드 / 단원 리뷰 / 의뢰 기록
import { db, getOne, getAll, collection, query, where, addDoc, deleteDoc, doc, serverTimestamp } from "../firebase.js";
import { state, isStar } from "../state.js";
import { esc, ava, charTags, fmtDate, starText, statusTag, busy, toast } from "../ui.js";

export default async function profile(app, { id, params }) {
  const c = await getOne('characters', id);
  if (!c) { app.innerHTML = `<div class="wrap"><div class="empty">캐릭터를 찾을 수 없어요.</div></div>`; return; }
  const mine = c.ownerUid === state.user.uid;
  const star = isStar(c);
  let tab = params.get('tab') || 'feed';

  app.innerHTML = `
    <div class="p-banner"></div>
    <div class="wrap" style="padding-top:0">
      <div class="p-head">
        ${ava(c, 'xl')}
        <div style="flex:1 1 260px;min-width:0" class="stack">
          <div class="row"><h1 style="margin:0">${esc(c.name)}</h1>${charTags(c)}</div>
          <span style="color:var(--sub)">${esc(c.bio || '')}</span>
        </div>
        ${mine ? `<a class="btn ghost" href="#/edit/${c.id}">프로필 꾸미기</a>` : (star ? `<a class="btn" href="#/new?to=${c.id}">지정의뢰 넣기</a>` : '')}
      </div>
      <div class="tabs" id="tabs">
        <button data-t="feed">피드</button>
        ${star ? '<button data-t="review">단원 리뷰</button>' : ''}
        <button data-t="history">의뢰 기록</button>
      </div>
      <div id="body" class="stack"></div>
    </div>`;

  const body = app.querySelector('#body');
  const draw = async () => {
    app.querySelectorAll('[data-t]').forEach(b => b.classList.toggle('on', b.dataset.t === tab));
    body.innerHTML = '<p class="mute">불러오는 중…</p>';
    if (tab === 'review' && star) await drawReviews(body, c);
    else if (tab === 'history') await drawHistory(body, c);
    else await drawFeed(body, c, mine);
  };
  app.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { tab = b.dataset.t; draw(); });
  draw();
}

async function drawFeed(body, c, mine) {
  const posts = (await getAll(query(collection(db, 'posts'), where('charId', '==', c.id))))
    .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
  body.innerHTML = `
    ${mine ? `<form class="card" id="pf"><textarea class="inp" id="pt" maxlength="1000" required placeholder="${esc(c.name)}의 새 글"></textarea>
      <div class="row" style="justify-content:flex-end"><button class="btn sm" type="submit">올리기</button></div></form>` : ''}
    ${posts.length ? posts.map(p => `
      <div class="card">
        <div class="row between"><span class="mute small">${fmtDate(p.createdAt)}</span>
        ${p.ownerUid === state.user.uid ? `<button class="btn ghost sm" data-del="${p.id}">삭제</button>` : ''}</div>
        <div class="pre" style="color:#e4e4ea">${esc(p.text)}</div>
      </div>`).join('') : '<div class="empty">아직 글이 없어요.</div>'}`;

  const f = body.querySelector('#pf');
  if (f) f.onsubmit = e => {
    e.preventDefault();
    busy(f.querySelector('button'), async () => {
      await addDoc(collection(db, 'posts'), {
        charId: c.id, ownerUid: state.user.uid, text: body.querySelector('#pt').value.trim(), createdAt: serverTimestamp()
      });
      toast('글을 올렸어요.');
      drawFeed(body, c, mine);
    });
  };
  body.querySelectorAll('[data-del]').forEach(b => b.onclick = () => busy(b, async () => {
    if (!confirm('글을 삭제할까요?')) return;
    await deleteDoc(doc(db, 'posts', b.dataset.del));
    drawFeed(body, c, mine);
  }));
}

async function drawReviews(body, c) {
  const list = (await getAll(query(collection(db, 'reviews'), where('starCharId', '==', c.id))))
    .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
  const avg = list.length ? (list.reduce((s, r) => s + r.rating, 0) / list.length).toFixed(1) : null;
  body.innerHTML = `
    ${avg ? `<div class="row"><span class="stars" style="font-size:18px">${starText(Math.round(avg))}</span><strong>${avg}</strong><span class="mute small">리뷰 ${list.length}개</span></div>` : ''}
    ${list.length ? list.map(r => `
      <a class="card" href="#/req/${r.requestId}" style="border-top:3px solid var(--red)">
        <div class="row between"><strong>${esc(r.title)}</strong><span class="stars">${starText(r.rating)}</span></div>
        <div class="pre" style="color:#e4e4ea">${esc(r.text)}</div>
        <span class="mute small">${esc(r.clientName)} · ${fmtDate(r.createdAt)}</span>
      </a>`).join('') : '<div class="empty">아직 리뷰가 없어요.</div>'}`;
}

async function drawHistory(body, c) {
  const col = collection(db, 'requests');
  const [a, b] = await Promise.all([
    getAll(query(col, where('clientCharId', '==', c.id))),
    getAll(query(col, where('assigneeCharId', '==', c.id)))
  ]);
  const map = new Map([...a, ...b].map(r => [r.id, r]));
  const list = [...map.values()].sort((x, y) => (y.createdAt?.seconds || 0) - (x.createdAt?.seconds || 0));
  body.innerHTML = list.length ? list.map(r => `
    <a class="card" href="#/req/${r.id}">
      <div class="row between"><strong>${esc(r.title)}</strong>${statusTag(r.status)}</div>
      <span class="mute small">${r.clientCharId === c.id ? '의뢰함' : '수행함'} · ${fmtDate(r.createdAt)}</span>
    </a>`).join('') : '<div class="empty">의뢰 기록이 없어요.</div>';
}
