// 단원 소개 (승인된 스타코프 단원 목록)
import { db, getAll, collection, query, where } from "../firebase.js";
import { esc, ava, charTags, byRole } from "../ui.js";

export default async function members(app) {
  const list = (await getAll(query(collection(db, 'characters'), where('star', '==', 'approved')))).sort(byRole);
  app.innerHTML = `
    <div class="wrap">
      <div><div class="eyebrow">MEMBERS</div><h1>단원 소개</h1></div>
      <div class="row" style="align-items:stretch;gap:12px">
        ${list.length ? list.map(c => `
          <div class="card" style="flex:1 1 280px">
            <a href="#/char/${c.id}" class="row" style="flex-wrap:nowrap;gap:14px">
              ${ava(c)}
              <span style="min-width:0;flex:1">
                <strong style="display:block;font-size:17px">${esc(c.name)}</strong>
                <span class="mute small" style="display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(c.bio || '한마디가 없어요')}</span>
              </span>
            </a>
            <div class="row between">
              <span>${charTags(c)}</span>
              <a class="btn sm" href="#/new?to=${c.id}">지정의뢰</a>
            </div>
          </div>`).join('') : '<div class="empty" style="flex:1">아직 승인된 단원이 없어요.</div>'}
      </div>
    </div>`;
}
