import { renderOg } from '@/shared/lib/og/render';
import {
  STAGE_CENTER,
  StageCard,
  StageCrop,
  StageSlogan,
} from '@/shared/lib/og/StageCard';
import { readTasteTypeArt } from '@/shared/lib/og/tasteTypeArt';
import { OG_SIZE } from '@/shared/lib/og/theme';

// 독서 성향 테스트(/taste-test) 공유 그림 — 물음표 그림 한 장(서재 '나는?' 배너와 같은 그림).
// satori 는 webp 를 못 읽어 PNG 사본(public/og/taste-*.png)을 data URI 로 넣는다.
// runtime 을 지정하지 않는다(= Node.js) — 이유는 app/opengraph-image.tsx 참조.

export const alt = '독서 성향 테스트 | page0127.';
export const size = OG_SIZE;
export const contentType = 'image/png';

const ART_SIZE = 310;

const Image = () =>
  renderOg(
    <StageCard cta='독서 성향 테스트' footerScale={1.6}>
      <StageSlogan lines={['책을 고르면', '내 취향이 보여요']} fontSize={56} />
      <StageCrop>
        {/* satori 는 next/image 를 렌더하지 못한다 — 이 파일은 브라우저로 나가지 않는다 */}
        <img
          src={readTasteTypeArt('how-world')}
          alt=''
          width={ART_SIZE}
          height={ART_SIZE}
          style={{
            position: 'absolute',
            left: STAGE_CENTER - ART_SIZE / 2,
            top: 199,
          }}
        />
      </StageCrop>
    </StageCard>
  );

export default Image;
