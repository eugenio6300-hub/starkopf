// 프로필 꾸미기: 사진 / 이름 / 한마디 / 단원 신청 / 캐릭터 삭제
import { db, getOne, doc, updateDoc, deleteDoc } from "../firebase.js";
import { state, loadMyChars, useChar, refreshChar } from "../state.js";
import { esc, ava, charTags, busy, toast, $ } from "../ui.js";
import { makeAvatar } from "../images.js";
import { redrawHeader } from "../app.js";

export default async function editProfile(app, { id }) {
  const c = await getOne('characters', id || state.char.id);
  if (!c || c.ownerUid !== state.user.uid) {
    app.innerHTML = `<div class="wrap"><div class="empty">내 캐릭터만 꾸밀 수 있어요.</div></div>`; return;
  }
  let avatar = c.avatar || '';

  app.innerHTML = `
    <div class="wrap" style="max-width:640px">
      <div><div class="eyebrow">EDIT PROFILE</div><h1>프로필 꾸미기</h1></div>
      <form id="f" class="stack">
        <div class="row" style="gap:16px">
          <span id="av">${ava({ ...c, avatar }, 'xl')}</span>
          <div class="stack">
            <label class="btn ghost sm" style="cursor:pointer">프로필 사진 바꾸기<input type="file" accept="image/*" hidden id="pic"></label>
            <button type="button" class="btn ghost sm" id="nopic">사진 지우기</button>
          </div>
        </div>
        <div class="field"><label for="nm">캐릭터 이름</label><input class="inp" id="nm" required maxlength="30" value="${esc(c.name)}"></div>
        <div class="field"><label for="bio">한마디</label><input class="inp" id="bio" maxlength="80" value="${esc(c.bio || '')}"></div>
        <button class="btn" type="submit">저장</button>
      </form>

      <div class="card">
        <div class="row between"><strong>스타코프 단원 등록</strong><span>${charTags(c)}</span></div>
        ${c.star === 'none' ? `<p class="mute small" style="margin:0">신청하면 관리자 승인 후 단원으로 활동할 수 있어요.</p><button class="btn ghost" id="apply">단원 신청</button>` : ''}
        ${c.star === 'pending' ? '<p class="mute small" style="margin:0">관리자 승인을 기다리는 중이에요.</p>' : ''}
        ${c.star === 'approved' ? '<p class="mute small" style="margin:0">승인된 단원이에요. 직책은 관리자가 부여해요.</p>' : ''}
      </div>

      <button class="btn ghost" id="del" style="align-self:flex-start">이 캐릭터 삭제</button>
      <p class="mute small" style="margin:0">이름을 바꿔도 이미 올린 의뢰에는 예전 이름이 남아 있어요.</p>
    </div>`;

  $('#pic').onchange = async e => {
    const file = e.target.files[0];
    if (!file) return;
    try { avatar = await makeAvatar(file); $('#av').innerHTML = ava({ ...c, avatar }, 'xl'); }
    catch (err) { toast(err.message); }
  };
  $('#nopic').onclick = () => { avatar = ''; $('#av').innerHTML = ava({ ...c, avatar }, 'xl'); };

  $('#f').onsubmit = e => {
    e.preventDefault();
    busy($('#f button[type=submit]'), async () => {
      await updateDoc(doc(db, 'characters', c.id), { name: $('#nm').value.trim(), bio: $('#bio').value.trim(), avatar });
      await loadMyChars(); await refreshChar(); redrawHeader();
      toast('저장했어요.');
      location.hash = `#/char/${c.id}`;
    });
  };

  const apply = $('#apply');
  if (apply) apply.onclick = () => busy(apply, async () => {
    await updateDoc(doc(db, 'characters', c.id), { star: 'pending' });
    toast('단원 신청을 보냈어요.');
    editProfile(app, { id: c.id });
  });

  $('#del').onclick = () => busy($('#del'), async () => {
    if (!confirm(`${c.name} 캐릭터를 삭제할까요? 되돌릴 수 없어요.`)) return;
    await deleteDoc(doc(db, 'characters', c.id));
    if (state.char?.id === c.id) useChar('');
    await loadMyChars(); redrawHeader();
    toast('삭제했어요.');
    location.hash = '#/login';
  });
}
