import type { TimeOfDay } from './timeOfDay';

/**
 * 고양이 자리 — 시간대마다 고양이가 다른 곳에 있다(HJ, 2026-12-07).
 * 고양이 그림은 아직 "웅크려 자는 모습" 한 장뿐이라, 지금은 자리·크기·방향만 바꾼다.
 * 12일에 GPT 로 앉은·기지개·그루밍 모습을 받으면 pose 를 이어 붙인다.
 *
 * 크기(scale): 화면 아래(앞)로 올수록 크게, 위(뒤)로 갈수록 작게 — 바닥 원근을 흉내 낸다.
 */
export type CatSpot = {
  x: number;
  y: number;
  scale: number;
  /** 좌우 뒤집기 — 같은 그림이어도 다른 고양이 같지 않게, 방향으로 "움직였다"는 느낌을 준다 */
  flip: boolean;
  /** 캡션·접근성용 한 줄 */
  label: string;
};

export const CAT_SPOTS: Record<TimeOfDay, CatSpot> = {
  // 새벽: 고양이집 앞에서 아직 자는 중
  dawn: { x: 96, y: 690, scale: 0.82, flip: true, label: '고양이집 앞에서 자요' },
  // 낮: 창으로 든 햇빛 무늬 위에서 볕을 쬔다(방 그림의 햇빛 자리)
  day: { x: 40, y: 806, scale: 1.2, flip: false, label: '햇볕 드는 바닥에서 낮잠 자요' },
  // 저녁: 러그 위(시안 자리)
  dusk: { x: 137, y: 712, scale: 1, flip: false, label: '러그 위에서 쉬어요' },
  // 밤: 의자 옆, 사람 곁으로
  night: { x: 318, y: 724, scale: 0.95, flip: true, label: '의자 옆에서 곁을 지켜요' },
};
