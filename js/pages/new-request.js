// 의뢰 올리기 (공개 의뢰 / 지정의뢰)
import { db, getAll, addDoc, collection, query, where, serverTimestamp } from "../firebase.js";
import { state } from "../state.js";
import { esc, byRole, busy, toast, $ } from "../ui.js";
import { notify } from "../notify.js";

export default async function newRequest(app, { params }) {
  const stars = (await getAll(query(collection(db, 'characters'), where('star', '==', 'approved')))).sort(byRole);
  const to = params.get('to') || '';

  app.innerHTML = `
    <div class="wrap" style="max-width:720px">
      <div><div class="eyebrow">NEW REQUEST</div><h1>의뢰 올리기</h1></div>
      <p class="mute" style="margin:0">의뢰자: <strong style="color:#fff">${esc(state.char.name)}</strong> (현재 캐릭터)</p>
      <form id="f" class="stack">
        <div class="field">
          <label for="to">받는 사람</label>
          <select class="inp" id="to">
            <option value="">공개 의뢰 (단원 누구나 수락 가능)</option>
            ${stars.map(c => `<option value="${c.id}" ${c.id === to ? 'selected' : ''}>지정의뢰 → ${esc(c.name)}${c.role ? ` (${esc(c.role)})` : ''}</option>`).join('')}
          </select>
        </div>
        <div class="field"><label for="tt">의뢰 제목</label><input class="inp" id="tt" required maxlength="60"></div>
        <div class="field"><label for="bd">의뢰 내용</label><textarea class="inp" id="bd" required maxlength="3000" rows="8" placeholder="청탁 내용을 적어주세요"></textarea></div>
        <div class="field"><label for="rw">보수 (선택)</label><input class="inp" id="rw" maxlength="60" placeholder="예: 금화 30닢"></div>
        <button class="btn" type="submit">의뢰 등록</button>
      </form>
    </div>`;

  $('#f').onsubmit = e => {
    e.preventDefault();
    const target = stars.find(c => c.id === $('#to').value) || null;
    const title = $('#tt').value.trim();
    busy($('#f button'), async () => {
      const ref = await addDoc(collection(db, 'requests'), {
        title,
        body: $('#bd').value.trim(),
        reward: $('#rw').value.trim(),
        clientCharId: state.char.id,
        clientName: state.char.name,
        clientOwner: state.user.uid,
        targetCharId: target ? target.id : null,
        targetName: target ? target.name : '',
        assigneeCharId: null,
        assigneeName: '',
        assigneeOwner: null,
        status: 'open',
        logCount: 0,
        createdAt: serverTimestamp()
      });
      if (target) await notify({ charId: target.id, owner: target.ownerUid }, 'direct', `${state.char.name}님이 지정의뢰를 보냈어요: [${title}]`, ref.id);
      toast('의뢰를 등록했어요.');
      location.hash = `#/req/${ref.id}`;
    });
  };
}
