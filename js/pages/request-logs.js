// 의뢰 결과물: 역극 로그 사진 보기 + 첨부(업로드)
import { db, doc, addDoc, collection, updateDoc, deleteDoc, serverTimestamp } from "../firebase.js";
import { state } from "../state.js";
import { busy, toast } from "../ui.js";
import { makeLogSlices, previewUrl } from "../images.js";
import { notify } from "../notify.js";

const MAX_FILES = 20;

// 저장된 조각들을 이미지별로 묶어서 이어 붙여 보여줌
export function drawLogs(box, logs) {
  if (!logs.length) return;
  const groups = {};
  logs.forEach(l => (groups[l.group] ||= []).push(l));
  const keys = Object.keys(groups).map(Number).sort((a, b) => a - b);

  box.insertAdjacentHTML('beforeend', `
    <div class="card">
      <div class="row between"><h2>역극 로그</h2><span class="mute small">${keys.length}장</span></div>
      <div class="logs">
        ${keys.map((g, i) => `
          <div>
            <div class="row between small mute" style="margin-bottom:6px">
              <span>#${i + 1}</span>
              ${groups[g][0].uploaderOwner === state.user.uid ? `<button class="btn ghost sm" data-del="${g}">이 로그 삭제</button>` : ''}
            </div>
            <div class="log-img">${groups[g].sort((a, b) => a.part - b.part).map(p => `<img src="${p.img}" alt="역극 로그 ${i + 1}" loading="lazy">`).join('')}</div>
          </div>`).join('')}
      </div>
    </div>`);

  box.querySelectorAll('[data-del]').forEach(b => b.onclick = () => busy(b, async () => {
    if (!confirm('이 로그 이미지를 삭제할까요?')) return;
    const parts = groups[b.dataset.del];
    const reqId = location.hash.split('/')[2];
    for (const p of parts) await deleteDoc(doc(db, 'requests', reqId, 'logs', p.id));
    await updateDoc(doc(db, 'requests', reqId), { logCount: Math.max(0, keys.length - 1) });
    toast('삭제했어요.');
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  }));
}

// 담당 단원에게만 보이는 첨부 칸
export function drawUploader(box, req, logs, reload) {
  const first = req.status === 'accepted';
  box.insertAdjacentHTML('beforeend', `
    <div class="card red" id="up">
      <div><div class="eyebrow" style="font-size:12px;letter-spacing:4px">MISSION REPORT</div>
      <h2 style="margin-top:6px">${first ? '결과물 제출' : '로그 추가 첨부'}</h2></div>
      <p class="mute small" style="margin:0">역극 로그 캡처를 사진으로 첨부해주세요. 긴 캡처도 그대로 올리면 자동으로 나눠 저장돼요. (한 번에 최대 ${MAX_FILES}장)</p>
      <label class="btn ghost" style="cursor:pointer">사진 고르기<input type="file" accept="image/*" multiple hidden id="pick"></label>
      <div class="thumbs" id="thumbs"></div>
      <span class="mute small" id="prog"></span>
      <button class="btn full" id="send" disabled>${first ? '결과물 제출하고 의뢰 완료' : '로그 추가하기'}</button>
    </div>`);

  let files = [];
  const pick = box.querySelector('#pick'), send = box.querySelector('#send');
  pick.onchange = () => {
    files = [...pick.files].slice(0, MAX_FILES);
    if (pick.files.length > MAX_FILES) toast(`최대 ${MAX_FILES}장까지만 올릴 수 있어요.`);
    box.querySelector('#thumbs').innerHTML = files.map(f => `<img src="${previewUrl(f)}" alt="">`).join('');
    send.disabled = !files.length;
  };

  send.onclick = () => busy(send, async () => {
    const prog = box.querySelector('#prog');
    const startGroup = logs.reduce((m, l) => Math.max(m, l.group + 1), 0);
    let order = logs.reduce((m, l) => Math.max(m, l.order + 1), 0);
    const col = collection(db, 'requests', req.id, 'logs');

    for (let i = 0; i < files.length; i++) {
      prog.textContent = `${i + 1} / ${files.length}장 올리는 중…`;
      const slices = await makeLogSlices(files[i]);
      for (const s of slices) {
        await addDoc(col, {
          img: s.data, group: startGroup + i, part: s.part, order: order++,
          uploaderOwner: state.user.uid, createdAt: serverTimestamp()
        });
      }
    }
    const total = new Set(logs.map(l => l.group)).size + files.length;
    const patch = { logCount: total };
    if (first) Object.assign(patch, { status: 'done', doneAt: serverTimestamp() });
    await updateDoc(doc(db, 'requests', req.id), patch);
    if (first) await notify({ charId: req.clientCharId, owner: req.clientOwner }, 'done',
      `[${req.title}] 의뢰완료! ${req.assigneeName} 단원이 결과물(역극 로그 ${files.length}장)을 제출했어요.`, req.id);
    toast(first ? '의뢰완료! 결과물이 등록됐어요.' : '로그를 추가했어요.');
    reload();
  });
}
