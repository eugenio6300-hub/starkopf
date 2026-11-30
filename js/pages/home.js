// 메인 화면
import { db, getAll, collection, query, orderBy, limit } from "../firebase.js";
import { state } from "../state.js";
import { esc, statusTag } from "../ui.js";

export default async function home(app) {
  const loggedIn = state.user && state.char;
  app.innerHTML = `
    <img class="hero-img" src="assets/banner.png" alt="스타코프 배너">
    <div class="wrap hero">
      <div class="eyebrow">RENITEO EXTENSION · MERCENARY CORPS</div>
      <p class="title">STARKOPF</p>
      <p style="margin:0;color:var(--sub);max-width:520px">스타코프 용병단 의뢰 접수소.<br>청탁을 올리고, 단원을 지정하고, 임무의 기록을 남기세요.</p>
      <div class="row" style="justify-content:center">
        <a class="btn" href="#/${loggedIn ? 'new' : 'login'}">의뢰 접수하기</a>
        <a class="btn ghost" href="#/${loggedIn ? 'board' : 'login'}">${loggedIn ? '의뢰게시판' : '로그인'}</a>
      </div>
    </div>
    <div style="border-top:1px solid var(--line);border-bottom:1px solid var(--line);background:var(--panel)">
      <div class="wrap" style="padding-top:40px;padding-bottom:40px">
        <div class="row" style="align-items:stretch;gap:16px">
          ${feature('01 / BOARD', '의뢰게시판', '누구나 청탁을 올리고, 단원들이 열람해 수락합니다.', 'board')}
          ${feature('02 / DIRECT', '지정의뢰', '마음에 둔 단원에게 직접 의뢰를 넣을 수 있습니다.', 'members')}
          ${feature('03 / REVIEW', '단원 리뷰', '역극 로그로 완료된 의뢰의 후기가 단원 프로필에 기록됩니다.', 'members')}
        </div>
      </div>
    </div>
    <div class="wrap" id="recent"></div>`;

  const box = app.querySelector('#recent');
  if (!loggedIn) {
    box.innerHTML = `<div class="empty">로그인하고 캐릭터를 고르면 최근 의뢰가 보여요.</div>`;
    return;
  }
  const list = await getAll(query(collection(db, 'requests'), orderBy('createdAt', 'desc'), limit(5)));
  box.innerHTML = `
    <div class="row between"><h2>최근 의뢰</h2><a href="#/board" style="color:var(--red-hi)">전체 보기 →</a></div>
    ${list.length ? list.map(r => `
      <a class="card" href="#/req/${r.id}">
        <div class="row between">
          <div class="row">${r.targetCharId ? '<span class="tag red">지정의뢰</span>' : '<span class="tag">공개</span>'}<strong>${esc(r.title)}</strong></div>
          ${statusTag(r.status)}
        </div>
        <span class="mute small">의뢰자 ${esc(r.clientName)}${r.assigneeName ? ' · 담당 ' + esc(r.assigneeName) : ''}</span>
      </a>`).join('') : '<div class="empty">아직 의뢰가 없어요.</div>'}`;
}

function feature(no, title, text, href) {
  return `<a class="card feature" href="#/${href}" style="background:var(--bg)">
    <span class="eyebrow" style="font-size:12px;letter-spacing:3px">${no}</span>
    <strong style="font-size:20px">${title}</strong>
    <span class="mute">${text}</span></a>`;
}
