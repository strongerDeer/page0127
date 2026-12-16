import { loadCover } from '@/shared/lib/og/coverFit';
import { renderOg } from '@/shared/lib/og/render';
import {
  BrandStage,
  CoverRow,
  STAGE_TEXT_SOFT,
  StageCard,
  StageSlogan,
} from '@/shared/lib/og/StageCard';

import { loadRecommendationShelf } from '@/widgets/public-library/api/getRecommendedCatalog';
import {
  RECOMMENDATIONS_INTRO,
  RECOMMENDATIONS_TITLE,
} from '@/widgets/public-library/model/recommendedShelfView';

const CTA = '추천 목록 보기';
// 네 권과 사이 간격이 가운데 정사각 미리보기 안에 들어가도록 맞춘다.
const COVER_SIZE = { width: 114, height: 208 };

export const GET = async () => {
  const shelf = await loadRecommendationShelf();
  const entries = (await shelf?.entries) ?? [];
  const shareIds = new Set(shelf?.sharedIds);
  const featured = entries.filter(({ id }) => shareIds.has(id));
  const remaining = entries.filter(({ id }) => !shareIds.has(id)).reverse();
  const coverUrls = [...featured, ...remaining]
    .flatMap(({ cover_image }) => (cover_image ? [cover_image] : []))
    .slice(0, 4);
  const covers = (await Promise.all(coverUrls.map(loadCover))).filter(
    (cover) => cover !== null
  );

  if (covers.length === 0) {
    return renderOg(<BrandStage cta={CTA} slogan={[RECOMMENDATIONS_TITLE]} />);
  }

  return renderOg(
    <StageCard cta={CTA}>
      <StageSlogan lines={[RECOMMENDATIONS_TITLE]} fontSize={54} top={94} />
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: 169,
          width: '100%',
          display: 'flex',
          justifyContent: 'center',
          color: STAGE_TEXT_SOFT,
          fontSize: 28,
          fontWeight: 500,
        }}
      >
        {RECOMMENDATIONS_INTRO}
      </div>
      <CoverRow covers={covers} coverSize={COVER_SIZE} />
    </StageCard>
  );
};
