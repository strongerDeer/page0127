import { renderOg } from '@/shared/lib/og/render';
import {
  STAGE_CENTER,
  STAGE_HEIGHT,
  StageCard,
  StageCrop,
  StageSlogan,
} from '@/shared/lib/og/StageCard';
import { OG_SIZE } from '@/shared/lib/og/theme';

import { CANDLE_PIXELS } from '@/features/typing/ui/PixelCandle';

// 온라인 필사(/typing/christmas-carol)의 공유 그림 (2026-12-01)
//
// 어린 왕자 필사와 같은 무대 틀에 문구만 바꾸고, 그림은 어린 왕자 쪽 아이 대신 도트 촛불을 둔다
// (HJ 12/1 "지금은 어린 왕자 이미지잖아"). 스크루지 그림이 오면 그 그림으로 바꾼다.
// 촛불은 그림 파일 없이 사각형 div 로 그린다(satori). 주소에 변수가 없어 빌드 때 한 번 그려진다.

export const alt = '『크리스마스 캐럴』 온라인 필사 | page0127.';
export const size = OG_SIZE;
export const contentType = 'image/png';

/** 16×16 도트 한 칸의 크기 */
const PX = 14;

const Image = () =>
  renderOg(
    <StageCard cta='온라인 필사 시작하기'>
      <StageSlogan
        lines={['『크리스마스 캐럴』을', '영어 원문으로 따라 치기']}
      />

      {/* 도트 촛불 — 받침 아랫변을 무대 바닥선에 맞춘다 */}
      <StageCrop>
        {CANDLE_PIXELS.map(([x, y, w, h, fill], i) => (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: STAGE_CENTER - 8 * PX + x * PX,
              top: STAGE_HEIGHT - 15 * PX + y * PX,
              width: w * PX,
              height: h * PX,
              background: fill,
            }}
          />
        ))}
      </StageCrop>
    </StageCard>
  );

export default Image;
