// 로그인 화면 + 내 캐릭터 고르기/만들기
import {
  auth, db, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut,
  sendPasswordResetEmail, addDoc, collection, serverTimestamp
} from "../firebase.js";
import { state, loadMyChars, useChar } from "../state.js";
import { esc, ava, charTags, toast, busy, errMsg, $ } from "../ui.js";
import { redrawHeader } from "../app.js";
import { unreadFor } from "../notify.js";

export default async function login(app) {
  if (!state.user) return drawLogin(app);
  drawChars(app);
}

/* ---------- 1단계: 이메일 로그인 ---------- */
function drawLogin(app) {
  let signup = false;
  const draw = () => {
    app.innerHTML = `
      <div class="wrap" style="max-width:520px">
        <div><div class="eyebrow">STEP 1 · ACCOUNT</div><h1>${signup ? '회원가입' : '이메일 로그인'}</h1></div>
        <form id="f" class="stack">
          <div class="field"><label for="em">이메일</label><input class="inp" id="em" type="email" required autocomplete="email"></div>
          <div class="field"><label for="pw">비밀번호 ${signup ? '(6자 이상)' : ''}</label><input class="inp" id="pw" type="password" required minlength="6" autocomplete="${signup ? 'new-password' : 'current-password'}"></div>
          <button class="btn full" type="submit">${signup ? '가입하기' : '로그인'}</button>
        </form>
        <div class="row between small">
          <button class="btn ghost sm" id="sw" type="button">${signup ? '이미 계정이 있어요' : '회원가입'}</button>
          ${signup ? '' : '<button class="btn ghost sm" id="rs" type="button">비밀번호 재설정</button>'}
        </div>
        <p class="mute small">계정 하나로 단원 캐릭터와 일반 캐릭터를 함께 만들고 번갈아 사용할 수 있어요.</p>
      </div>`;
    $('#sw').onclick = () => { signup = !signup; draw(); };
    if ($('#rs')) $('#rs').onclick = async () => {
      const em = $('#em').value.trim();
      if (!em) return toast('이메일 칸에 주소를 먼저 적어주세요.');
      try { await sendPasswordResetEmail(auth, em); toast('재설정 메일을 보냈어요.'); } catch (e) { toast(errMsg(e)); }
    };
    $('#f').onsubmit = e => {
      e.preventDefault();
      const em = $('#em').value.trim(), pw = $('#pw').value;
      busy(e.submitter || $('#f button'), async () => {
        if (signup) await createUserWithEmailAndPassword(auth, em, pw);
        else await signInWithEmailAndPassword(auth, em, pw);
        // 로그인되면 app.js가 알아서 화면을 다시 그림
      });
    };
  };
  draw();
}

/* ---------- 2단계: 캐릭터 고르기 ---------- */
function drawChars(app) {
  let type = 'none';
  app.innerHTML = `
    <div class="wrap" style="max-width:640px">
      <div class="row between">
        <div><div class="eyebrow">STEP 2 · CHARACTER</div><h1>내 캐릭터</h1></div>
        <button class="btn ghost sm" id="out">로그아웃</button>
      </div>
      <p class="mute small" style="margin:0">${esc(state.user.email)}</p>
      <div class="stack" id="list"></div>
      <form class="card dash" id="mk">
        <strong>+ 새 캐릭터 만들기</strong>
        <div class="field"><label for="cn">캐릭터 이름</label><input class="inp" id="cn" required maxlength="30"></div>
        <div class="field">
          <label>유형</label>
          <div class="chips">
            <button type="button" class="chip on" data-t="none">일반 (의뢰자)</button>
            <button type="button" class="chip" data-t="pending">스타코프 단원</button>
          </div>
          <span class="mute small" id="note">의뢰를 올리고 지정의뢰를 보낼 수 있어요.</span>
        </div>
        <button class="btn white" type="submit">캐릭터 만들기</button>
      </form>
    </div>`;

  const list = $('#list');
  list.innerHTML = state.chars.length ? state.chars.map(c => `
    <button class="card" data-id="${c.id}" style="flex-direction:row;align-items:center;gap:14px;text-align:left;color:#fff;cursor:pointer;${state.char?.id === c.id ? 'border-color:var(--red)' : ''}">
      ${ava(c)}
      <span style="flex:1;min-width:0"><strong style="display:block;font-size:17px">${esc(c.name)}</strong><span class="mute small">${state.char?.id === c.id ? '사용 중' : '눌러서 입장'}${unreadFor(c.id) ? ` · <span style="color:var(--red-hi)">새 알림 ${unreadFor(c.id)}</span>` : ''}</span></span>
      <span>${charTags(c)}</span>
    </button>`).join('') : '<div class="empty">아직 캐릭터가 없어요. 아래에서 만들어주세요.</div>';

  list.onclick = e => {
    const b = e.target.closest('[data-id]');
    if (!b) return;
    useChar(b.dataset.id);
    redrawHeader();
    toast(`${state.char.name}(으)로 입장했어요.`);
    location.hash = '#/board';
  };

  app.querySelectorAll('[data-t]').forEach(b => b.onclick = () => {
    type = b.dataset.t;
    app.querySelectorAll('[data-t]').forEach(x => x.classList.toggle('on', x === b));
    $('#note').textContent = type === 'pending'
      ? '단원 캐릭터는 관리자가 승인하면 단원으로 활동할 수 있어요.'
      : '의뢰를 올리고 지정의뢰를 보낼 수 있어요.';
  });

  $('#mk').onsubmit = e => {
    e.preventDefault();
    const name = $('#cn').value.trim();
    if (!name) return;
    busy($('#mk button[type=submit]'), async () => {
      const ref = await addDoc(collection(db, 'characters'), {
        ownerUid: state.user.uid, name, bio: '', avatar: '', star: type, role: '', createdAt: serverTimestamp()
      });
      await loadMyChars();
      useChar(ref.id);
      redrawHeader();
      toast(type === 'pending' ? '캐릭터를 만들었어요. 단원 승인을 기다려주세요.' : '캐릭터를 만들었어요.');
      drawChars(app);
    });
  };

  $('#out').onclick = async () => { useChar(''); await signOut(auth); location.hash = '#/'; };
}
