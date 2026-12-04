import { renderOg } from '@/shared/lib/og/render';
import {
  STAGE_CENTER,
  StageCard,
  StageCrop,
  StageSlogan,
} from '@/shared/lib/og/StageCard';
import { readTasteTypeArt } from '@/shared/lib/og/tasteTypeArt';
import { OG_SIZE } from '@/shared/lib/og/theme';

import { getTasteTestResult, TASTE_TEST_SLUGS } from '@/entities/taste-test';

// 테스트 결과(/taste-test/{타입}) 공유 그림 — "나의 독서 성향은 / {타입 이름}" + 그 타입 그림.
// 16장뿐이라 빌드 때 다 그린다(generateStaticParams). runtime 은 Node.js(app/opengraph-image.tsx 참조).

export const alt = '독서 성향 테스트 결과 | page0127.';
export const size = OG_SIZE;
export const contentType = 'image/png';

export const generateStaticParams = () =>
  TASTE_TEST_SLUGS.map((type) => ({ type }));

type Props = { params: Promise<{ type: string }> };

const ART_SIZE = 285;
const ART_TOP = 195;

const Image = async ({ params }: Props) => {
  const { type } = await params;
  const result = getTasteTestResult(type) ?? getTasteTestResult('how-world')!;
  return renderOg(
    <StageCard cta='나도 테스트 하기'>
      <StageSlogan
        lines={['나의 독서 성향은', result.name]}
        highlightLastLine
      />
      <StageCrop>
        {/* satori 는 next/image 를 렌더하지 못한다 — 이 파일은 브라우저로 나가지 않는다 */}
        <img
          src={readTasteTypeArt(result.slug)}
          alt=''
          width={ART_SIZE}
          height={ART_SIZE}
          style={{
            position: 'absolute',
            left: STAGE_CENTER - ART_SIZE / 2,
            top: ART_TOP,
          }}
        />
      </StageCrop>
    </StageCard>
  );
};

export default Image;
