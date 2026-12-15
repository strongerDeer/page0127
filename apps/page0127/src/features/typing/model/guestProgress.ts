import type { TypingMode } from './typingResume';

type Completion = {
  workId: string;
  mode: TypingMode;
  pageKey: string;
  nextKey: string;
  durationMs: number;
  typed: string;
  at: number;
};

const KEY = 'page0127:typing:resume';
const TTL = 30 * 60 * 1000;
let latest: Completion | undefined;

// 같은 화면의 결과 창과 진행도 카드가 공유한다. 오타로 입력한 문자는 보관하지 않는다.
export function rememberCompletion(
  input: Omit<Completion, 'at' | 'typed'> & { typed: string; text: string }
) {
  const { text, typed, ...info } = input;
  latest = {
    ...info,
    typed: typed
      .split('')
      .map((ch, i) => (ch === text[i] ? ch : '�'))
      .join(''),
    at: Date.now(),
  };
}

// 이어 쓰기를 직접 눌렀을 때만 탭에 보관한다. URL에는 방식과 다음 쪽만 보낸다.
export function prepareResume(workId: string) {
  const item = latest;
  if (!item || item.workId !== workId || Date.now() - item.at > TTL)
    return null;
  try {
    sessionStorage.setItem(KEY, JSON.stringify(item));
  } catch {
    // 저장소가 차단돼도 다음 쪽으로는 이동한다.
  }
  return item;
}

export function takeCompletion(
  workId: string,
  mode: TypingMode,
  nextKey: string
) {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const item: Completion = JSON.parse(raw);
    if (
      !item ||
      item.workId !== workId ||
      item.mode !== mode ||
      item.nextKey !== nextKey
    )
      return null;
    sessionStorage.removeItem(KEY);
    const age = Date.now() - item.at;
    if (
      !(age >= 0 && age <= TTL) ||
      typeof item.pageKey !== 'string' ||
      typeof item.typed !== 'string' ||
      !Number.isFinite(item.durationMs)
    )
      return null;
    latest = undefined;
    return item;
  } catch {
    return null;
  }
}
