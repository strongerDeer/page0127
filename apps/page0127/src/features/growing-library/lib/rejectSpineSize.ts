import { isSpineShaped } from '@/entities/book/model/spineShape';

/**
 * 내 서재 책장과 같은 기준으로 책등 사진을 거른다. 크기를 못 읽은 경우(디코드 실패·동시 요청 과다)는
 * 앞표지라는 증거가 없으므로 넘기지 않는다. 넘기면 저장된 제본 색 없이 대체 사진을 쓰게 되어
 * 남는 폭이 기본색(#f6f4ef)으로 칠해지고, 책 좌우에 흰 띠가 생긴다(HJ 12/24).
 */
export const rejectSpineSize = (
  size: { width: number; height: number } | null
): boolean =>
  size !== null &&
  !isSpineShaped({ naturalWidth: size.width, naturalHeight: size.height });
