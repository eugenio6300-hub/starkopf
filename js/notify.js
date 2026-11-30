// 앱 안 알림: 보내기 + 실시간으로 받아오기 (캐릭터별)
import { db, addDoc, collection, query, where, onSnapshot, serverTimestamp } from "./firebase.js";
import { state } from "./state.js";

let stop = null;

// 알림 보내기. 실패해도 원래 하던 일(수락, 완료 등)은 막지 않음
// to: { charId, owner }  /  type: done | accepted | declined | direct | review | approved | rejected | role
export async function notify(to, type, text, requestId = null) {
  if (!to?.charId || !to?.owner) return;
  try {
    await addDoc(collection(db, 'notifications'), {
      toCharId: to.charId, toOwner: to.owner, fromOwner: state.user.uid,
      type, text, requestId, read: false, createdAt: serverTimestamp()
    });
  } catch (e) { console.warn('알림 전송 실패', e); }
}

// 내 계정으로 온 알림 전체를 실시간으로 감시 → state.notes
export function startNotes(onChange) {
  stopNotes();
  if (!state.user) return;
  const q = query(collection(db, 'notifications'), where('toOwner', '==', state.user.uid));
  stop = onSnapshot(q, snap => {
    state.notes = snap.docs.map(d => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (b.createdAt?.seconds || Infinity) - (a.createdAt?.seconds || Infinity));
    onChange();
  }, err => console.warn('알림 불러오기 실패', err));
}

export function stopNotes() {
  if (stop) { stop(); stop = null; }
  state.notes = [];
}

// 캐릭터별 안 읽은 알림 개수
export const unreadFor = charId => (state.notes || []).filter(n => n.toCharId === charId && !n.read).length;
