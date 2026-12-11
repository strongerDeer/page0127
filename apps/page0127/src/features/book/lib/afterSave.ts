import type { BookStatus } from '@/entities/book';

export type AfterSave = 'card' | 'search' | 'library';

/**
 * 등록이 끝난 뒤 어디로 갈지 — page.tsx 의 분기를 테스트할 수 있게 꺼냈다.
 *
 * - 자라는 서재(/library/room)에서 왔으면 그 흐름이 우선이다: 완독은 카드 뒤 선반 모션,
 *   읽는 중·읽고 싶은 책은 바로 서재로.
 * - 연속 등록 모드(2026-12-11 HJ B안)면 카드를 건너뛰고 검색 결과로 — 시리즈를 한 권씩
 *   담을 때 권마다 "한 권 더 기록"을 누르지 않게.
 * - 그 밖에는 결과 카드. 읽는 중도 카드로 보여 "한 권 더 기록"으로 이어 갈 수 있게 한다.
 */
export const afterSave = ({
  continuous,
  fromGrowingLibrary,
  status,
}: {
  continuous: boolean;
  fromGrowingLibrary: boolean;
  status: BookStatus;
}): AfterSave => {
  if (fromGrowingLibrary) return status === 'completed' ? 'card' : 'library';
  if (continuous) return 'search';
  return 'card';
};
