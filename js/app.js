// 시작 파일: 로그인 감시, 상단 메뉴, 주소(#/...)에 따라 화면 바꾸기
import { auth, onAuthStateChanged, getOne, db, doc, setDoc, serverTimestamp } from "./firebase.js";
import { state, loadMyChars, isAdmin } from "./state.js";
import { $, logo, ava, esc } from "./ui.js";
import { startNotes, stopNotes, unreadFor } from "./notify.js";

import home from "./pages/home.js";
import login from "./pages/login.js";
import board from "./pages/board.js";
import newRequest from "./pages/new-request.js";
import request from "./pages/request.js";
import members from "./pages/members.js";
import profile from "./pages/profile.js";
import editProfile from "./pages/edit-profile.js";
import admin from "./pages/admin.js";
import notes from "./pages/notes.js";

// 주소 → 화면.  need: 'char' = 캐릭터 선택 필요, 'admin' = 관리자만
const routes = {
  '': { page: home },
  'login': { page: login },
  'board': { page: board, need: 'char' },
  'new': { page: newRequest, need: 'char' },
  'req': { page: request, need: 'char' },
  'members': { page: members, need: 'char' },
  'char': { page: profile, need: 'char' },
  'edit': { page: editProfile, need: 'char' },
  'admin': { page: admin, need: 'admin' },
  'notes': { page: notes, need: 'char' }
};

let ready = false;

function parseHash() {
  const raw = location.hash.replace(/^#\/?/, '');
  const [path, qs] = raw.split('?');
  const [name, id] = path.split('/');
  return { name: name || '', id, params: new URLSearchParams(qs || '') };
}

function drawHeader(name) {
  $('#brand').innerHTML = `${logo(34)}<b>STARKOPF</b>`;
  const links = [['', '홈'], ['board', '의뢰게시판'], ['new', '의뢰 올리기'], ['members', '단원 소개']];
  if (state.char) links.push([`char/${state.char.id}`, '내 프로필']);
  if (isAdmin()) links.push(['admin', '관리자']);
  $('#nav').innerHTML = links.map(([h, t]) =>
    `<a href="#/${h}" class="${(h.split('/')[0] === name) ? 'on' : ''}">${t}</a>`).join('');

  const who = $('#who');
  if (!state.user) who.innerHTML = `<a class="btn ghost sm" href="#/login">로그인</a>`;
  else if (!state.char) who.innerHTML = `<a class="btn sm" href="#/login">캐릭터 선택</a>`;
  else {
    const n = unreadFor(state.char.id);
    const other = state.chars.some(c => c.id !== state.char.id && unreadFor(c.id) > 0);
    who.innerHTML = `<div class="row" style="flex-wrap:nowrap;gap:6px">
      <a class="bell ${name === 'notes' ? 'on' : ''}" href="#/notes" aria-label="알림${n ? ` ${n}개` : ''}">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>
        ${n ? `<span class="badge">${n > 99 ? '99+' : n}</span>` : ''}
      </a>
      <a class="who" href="#/login" title="캐릭터 전환">${ava(state.char, 's')}<span class="name">${esc(state.char.name)}</span>${other ? '<span class="dot" title="다른 캐릭터에 새 알림"></span>' : ''}<span class="mute small">전환</span></a>
    </div>`;
  }
}

export async function render() {
  if (!ready) return;
  const { name, id, params } = parseHash();
  const route = routes[name] || routes[''];
  if (route.need && !state.user) { location.hash = '#/login'; return; }
  if (route.need === 'char' && !state.char) { location.hash = '#/login'; return; }
  if (route.need === 'admin' && !isAdmin()) { location.hash = '#/'; return; }

  drawHeader(name);
  const app = $('#app');
  app.innerHTML = `<div class="wrap"><p class="mute">불러오는 중…</p></div>`;
  window.scrollTo(0, 0);
  try {
    await route.page(app, { id, params });
  } catch (e) {
    console.error(e);
    app.innerHTML = `<div class="wrap"><div class="empty">화면을 불러오지 못했어요.<br><span class="small">${esc(e.message)}</span></div></div>`;
  }
}

// 다른 화면에서 메뉴만 다시 그릴 때 (캐릭터 전환 등)
export function redrawHeader() { drawHeader(parseHash().name); }

onAuthStateChanged(auth, async user => {
  state.user = user;
  state.account = null;
  if (user) {
    state.account = await getOne('users', user.uid);
    if (!state.account) {   // 처음 로그인한 계정이면 계정 문서 만들기
      const data = { email: user.email, isAdmin: false, createdAt: serverTimestamp() };
      await setDoc(doc(db, 'users', user.uid), data);
      state.account = data;
    }
  }
  await loadMyChars();
  if (user) startNotes(onNotes); else stopNotes();
  ready = true;
  render();
});

window.addEventListener('hashchange', render);

// 알림이 새로 오거나 읽음 처리되면 종 아이콘(과 알림함 화면) 다시 그리기
function onNotes() {
  if (!ready) return;
  const { name } = parseHash();
  if (name === 'notes') render(); else redrawHeader();
}
