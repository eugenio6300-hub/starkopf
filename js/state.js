// 로그인한 계정 / 현재 사용 중인 캐릭터 상태
import { db, getOne, getAll, collection, query, where } from "./firebase.js";

export const state = {
  user: null,       // Firebase 로그인 계정
  account: null,    // users/{uid} 문서 (isAdmin 포함)
  chars: [],        // 내 캐릭터 목록
  char: null,      // 지금 사용 중인 캐릭터
  notes: []        // 내 계정으로 온 알림 (모든 캐릭터)
};

const KEY = uid => `starkopf_char_${uid}`;

export async function loadMyChars() {
  if (!state.user) { state.chars = []; state.char = null; return; }
  state.chars = await getAll(query(collection(db, 'characters'), where('ownerUid', '==', state.user.uid)));
  state.chars.sort((a, b) => (a.createdAt?.seconds || 0) - (b.createdAt?.seconds || 0));
  const saved = localStorage.getItem(KEY(state.user.uid));
  state.char = state.chars.find(c => c.id === saved) || null;
}

export function useChar(id) {
  state.char = state.chars.find(c => c.id === id) || null;
  if (state.user) localStorage.setItem(KEY(state.user.uid), id || '');
}

export async function refreshChar() {
  if (!state.char) return;
  const fresh = await getOne('characters', state.char.id);
  state.chars = state.chars.map(c => c.id === fresh.id ? fresh : c);
  state.char = fresh;
}

export const isAdmin = () => !!state.account?.isAdmin;
export const isStar = c => c?.star === 'approved';
