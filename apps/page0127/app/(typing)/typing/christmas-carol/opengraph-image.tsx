import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { renderOg } from '@/shared/lib/og/render';
import {
  STAGE_CENTER,
  STAGE_HEIGHT,
  StageCard,
  StageCrop,
  StageSlogan,
} from '@/shared/lib/og/StageCard';
import { OG_SIZE } from '@/shared/lib/og/theme';

// 온라인 필사(/typing/christmas-carol)의 공유 그림 (2026-12-01)
//
// 어린 왕자 필사와 같은 무대 틀에 문구와 그림만 바꾼다. 그림은 페이지 표지와 같은
// "촛불 아래 타자 치는 스크루지"(HJ 12/1). satori 는 webp 를 못 읽어 PNG 사본
// (public/og/typing-carol-hero.png)을 data URI 로 넣는다. 주소에 변수가 없어 빌드 때 한 번 그려진다.

export const alt = '『크리스마스 캐럴』 온라인 필사 | page0127.';
export const size = OG_SIZE;
export const contentType = 'image/png';

/** 원본 1080×337 을 0.8배로 — 무대 폭 안에 책상 전체가 들어온다 */
const SCALE = 0.8;
const HERO = { width: 1080 * SCALE, height: 337 * SCALE } as const;

/**
 * 무대 배경 — 표지 그림 바탕(#172b1e)과 같은 초록이라 그림 가장자리가 무대에 녹아든다.
 * 위쪽에 촛불 같은 금빛을 옅게 번지게 한다(satori: 빛은 같은 색 알파 0 으로 끝낸다 — StageCard 참조).
 */
const DICKENS_STAGE = [
  'radial-gradient(50% 42% at 50% 0%, rgba(226, 183, 90, 0.2) 0%, rgba(226, 183, 90, 0) 100%)',
  'linear-gradient(#172b1e, #172b1e)',
].join(', ');

const readHero = () =>
  `data:image/png;base64,${readFileSync(
    join(process.cwd(), 'public/og/typing-carol-hero.png')
  ).toString('base64')}`;

const Image = () =>
  renderOg(
    <StageCard cta='온라인 필사 시작하기' stageBackground={DICKENS_STAGE}>
      <StageSlogan
        lines={['『크리스마스 캐럴』을', '영어 원문으로 따라 치기']}
      />

      {/* 타자 치는 스크루지 — 그림 아랫변을 무대 바닥선에 맞춘다 */}
      <StageCrop>
        {/* satori 는 next/image 를 렌더하지 못한다 — 이 파일은 브라우저로 나가지 않는다 */}
        <img
          src={readHero()}
          alt=''
          width={HERO.width}
          height={HERO.height}
          style={{
            position: 'absolute',
            left: STAGE_CENTER - HERO.width / 2,
            top: STAGE_HEIGHT - HERO.height,
          }}
        />
      </StageCrop>
    </StageCard>
  );

export default Image;
