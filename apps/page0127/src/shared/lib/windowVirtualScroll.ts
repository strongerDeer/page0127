import { observeWindowOffset } from '@tanstack/react-virtual';

// 서버와 브라우저가 처음엔 같은 카드를 만든다. JS가 도착하기 전에 스크롤했거나
// 뒤로가기로 위치가 복원됐다면, 구독을 시작하는 시점에 그 위치부터 이어 그린다.
// 기본 observeWindowOffset은 구독 다음에 발생한 스크롤만 통지한다.
export const observeRestoredWindowOffset: typeof observeWindowOffset = (
  instance,
  notify
) => {
  const stop = observeWindowOffset(instance, notify);
  const offset = instance.scrollElement?.scrollY;
  if (offset !== undefined) notify(offset, false);
  return stop;
};
