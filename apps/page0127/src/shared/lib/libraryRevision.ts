// 책·문장·회원 정보는 저장하지 않는다. 다른 창과 뒤로 가기로 복원한 서재에
// 저장 성공만 알린다. 현재 화면의 저장 완료 처리는 기존 갱신 경로를 사용한다.
const key = 'page0127:library-revision';
let fallback = '';
const snapshots = new WeakMap<object, string>();

export function markLibraryChanged() {
  if (typeof window === 'undefined') return;
  fallback = Date.now() + '-' + Math.random();
  try {
    window.localStorage.setItem(key, fallback);
  } catch {
    // 저장소가 차단된 경우 같은 창에서만 변경을 감지한다.
  }
}

function currentRevision() {
  try {
    return window.localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
}

export function watchLibraryChanges(snapshot: object, refresh: () => void) {
  if (!snapshots.has(snapshot)) snapshots.set(snapshot, currentRevision());
  let requested = snapshots.get(snapshot);
  const check = () => {
    if (document.visibilityState === 'hidden') return;
    const revision = currentRevision();
    if (revision === requested) return;
    requested = revision;
    refresh();
  };
  const onStorage = (event: StorageEvent) => {
    if (event.key === key) check();
  };
  window.addEventListener('storage', onStorage);
  window.addEventListener('pageshow', check);
  document.addEventListener('visibilitychange', check);
  // 복원 직후 다시 교체된 화면에서는 중복 요청을 보내지 않는다.
  const restore = window.setTimeout(check, 0);
  return () => {
    window.clearTimeout(restore);
    window.removeEventListener('storage', onStorage);
    window.removeEventListener('pageshow', check);
    document.removeEventListener('visibilitychange', check);
  };
}
