import { isRated } from '@/entities/book';

import type { RatingDistribution } from '@/entities/book';

/**
 * 전체 통계 - 평점 분포 (간단 가로 막대)
 *
 * 학습 포인트:
 * - 카테고리는 레이더, 연도추이는 막대 차트(Recharts)를 재사용하지만
 *   평점 분포는 전체 통계용 RatingReadingData(도넛 타입)가 없어 가로 막대로 표시
 * - Recharts 없이 순수 div → 상단 요약은 인터랙션 불필요, 번들도 가벼움
 */
type OverallDistributionProps = {
  /** 전체 통계(RatingDistribution)도, 한 해 통계(RatingReadingData)도 받는다 — 권수만 쓴다 */
  ratings: Pick<RatingDistribution, 'rating' | 'is_life_book' | 'count'>[];
  showEmptyRatings?: boolean;
};

// 평점 숫자 → 라벨. isLifeBook 이 참이면 "인생책"이고, 0도 점수가 아니라 "평가 안 함"이다.
// (인생책만 이름으로 부르고 0을 `0점`으로 두면 척도가 반쪽만 고쳐진다)
const ratingLabel = (rating: number, isLifeBook: boolean) =>
  isLifeBook ? '인생책' : isRated(rating) ? `${rating}점` : '평가 안 함';

const expectedRatings = [
  { rating: 5, is_life_book: true },
  ...[5, 4, 3, 2, 1].map((rating) => ({ rating, is_life_book: false })),
];

export const OverallDistribution = ({
  ratings,
  showEmptyRatings = false,
}: OverallDistributionProps) => {
  const nonEmptyRatings = ratings.filter((row) => row.count > 0);
  const rows = showEmptyRatings
    ? [
        ...expectedRatings.map((rating) => ({
          ...rating,
          count:
            ratings.find(
              (row) =>
                row.rating === rating.rating &&
                row.is_life_book === rating.is_life_book
            )?.count ?? 0,
        })),
        ...nonEmptyRatings.filter(
          (row) => !row.is_life_book && !isRated(row.rating)
        ),
      ]
    : nonEmptyRatings;
  const max = Math.max(...rows.map((r) => r.count), 1);

  if (rows.length === 0) {
    return <p className='text-sm text-text-subtle'>아직 평점이 없어요.</p>;
  }

  return (
    <ul className='space-y-3'>
      {rows.map((r) => (
        <li
          key={`${r.rating}-${r.is_life_book}`}
          className='flex items-center gap-3'
        >
          {/* w-16: '평가 안 함'이 한 줄에 들어가야 한다 */}
          <span className='w-16 shrink-0 text-sm text-text-subtle'>
            {ratingLabel(r.rating, r.is_life_book)}
          </span>
          <div className='relative h-2.5 flex-1 overflow-hidden rounded-full bg-sunken'>
            <div
              className='h-full rounded-full bg-primary transition-[width] duration-500'
              style={{ width: `${(r.count / max) * 100}%` }}
            />
          </div>
          <span className='w-10 shrink-0 text-right text-sm font-medium text-text-strong'>
            {r.count}
          </span>
        </li>
      ))}
    </ul>
  );
};
