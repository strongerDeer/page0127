import {
  BookCheck,
  CalendarDays,
  ChevronRight,
  Clock3,
  FileText,
  LoaderCircle,
  Star,
} from 'lucide-react';

import {
  journeyDurationCopy,
  lifeBookCopy,
  pageLengthCopy,
  type ReadingJourney,
  readingSpanCopy,
  stackHeightCopy,
} from '@/entities/book';

type Props = {
  pending?: 'books' | 'life';
  completedTotal?: number;
  compact?: boolean;
  showIcons?: boolean;
  onSelect?: (view: 'books' | 'facts' | 'life') => void;
} & (
  | { annual?: false; data: ReadingJourney }
  | {
      annual: true;
      data: Pick<ReadingJourney, 'totalBooks' | 'totalPages' | 'lifeBookCount'>;
    }
);

/**
 * 숫자 한 칸 — 이름 · 큰 숫자(+단위) · 보조 설명.
 * 칸끼리 같은 줄에 같은 높이로 서도록 세로 순서를 고정한다(이름 → 숫자 → 설명).
 */
const JourneyStat = ({
  icon,
  label,
  value,
  unit,
  description,
  compact,
  showIcons,
  onClick,
  pending,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  unit: string;
  description: string;
  compact: boolean;
  showIcons: boolean;
  onClick?: () => void;
  pending?: boolean;
}) => (
  <div
    className={
      onClick
        ? 'relative min-w-0 hover:[&>p]:text-primary focus-within:[&>p]:text-primary'
        : 'relative min-w-0'
    }
    title={compact ? description : undefined}
  >
    <p
      className={
        compact
          ? `text-[11px] leading-snug font-medium text-text-subtle ${showIcons ? 'flex min-h-7 items-start gap-1 [&>svg]:mt-px [&>svg]:size-3 [&>svg]:shrink-0' : ''}`
          : 'flex items-center gap-1.5 whitespace-nowrap text-xs font-medium text-text-subtle sm:text-sm'
      }
    >
      {showIcons && icon}
      {onClick ? (
        <button
          type='button'
          onClick={onClick}
          aria-busy={pending}
          disabled={pending}
          className='inline-flex items-center gap-0.5 after:absolute after:inset-0 after:rounded-lg hover:text-primary focus-visible:after:ring-2 disabled:cursor-progress disabled:text-primary'
        >
          {label}
          {pending ? (
            <>
              <LoaderCircle
                className='motion-safe:animate-spin'
                size={14}
                aria-hidden
              />
              <span role='status' className='sr-only'>
                책장으로 이동 중
              </span>
            </>
          ) : (
            <ChevronRight size={14} aria-hidden />
          )}
        </button>
      ) : (
        label
      )}
    </p>
    <p
      className={
        compact
          ? 'mt-1 text-lg leading-tight font-bold tracking-tight text-text-strong tabular-nums'
          : 'mt-2 whitespace-nowrap text-2xl font-bold tracking-[-0.04em] text-text-strong tabular-nums sm:text-3xl'
      }
    >
      {value}
      <span
        className={`ml-0.5 font-medium tracking-normal text-text-subtle ${compact ? 'text-[10px]' : 'text-sm'}`}
      >
        {unit}
      </span>
    </p>
    {!compact && description && (
      <p className='mt-1 break-keep text-xs text-text-subtle'>{description}</p>
    )}
  </div>
);

/**
 * 지금까지의 기록 — 누적 완독 · 읽은 쪽수 · 인생책 · 예상 독서 시간.
 *
 * 넓은 화면은 4칸 가로 줄, 좁은 화면은 2×2(HJ 시안 J1, 2026-11-24).
 * 예전 세로 목록은 연도별 추이 옆 1/3 폭에 맞춘 모양이었다. 전체 보기를 서재·기록·취향
 * 묶음으로 나누면서(#499) 이 카드가 전체 폭이 되자, 이름은 왼쪽 끝·숫자는 오른쪽 끝으로
 * 멀어져 읽기 어려웠다 → 이름과 숫자를 한 칸 안에 붙인다.
 */
export const ReadingJourneyCard = (props: Props) => {
  const {
    data,
    onSelect,
    completedTotal = data.totalBooks,
    compact = false,
    showIcons = !compact,
  } = props;
  const journey = props.annual ? null : props.data;
  const hasOnlyPrivateCompletions = completedTotal > 0 && data.totalBooks === 0;
  const readingSince =
    !hasOnlyPrivateCompletions && journey?.readingSince
      ? new Date(journey.readingSince).toLocaleDateString('ko-KR', {
          year: 'numeric',
          month: 'long',
        })
      : null;

  return (
    <div>
      {/* 칸 사이 세로선은 넓은 화면(4칸)에서만 — 2×2 에서는 줄 간격으로 나눈다 */}
      <div
        className={
          compact
            ? 'grid grid-cols-4 gap-x-2'
            : 'grid grid-cols-2 gap-x-6 gap-y-6 lg:grid-cols-4 lg:gap-x-0 lg:divide-x lg:divide-line-soft [&>*]:lg:px-6 [&>*:first-child]:lg:pl-0'
        }
      >
        <JourneyStat
          compact={compact}
          showIcons={showIcons}
          icon={<BookCheck className='size-4' />}
          pending={props.pending === 'books'}
          label={props.annual ? '완독' : '누적 완독'}
          onClick={
            onSelect && completedTotal ? () => onSelect('books') : undefined
          }
          value={completedTotal.toLocaleString()}
          unit='권'
          // 첫 완독 전엔 "기록 시작 전부터"처럼 어색해지므로 날짜가 있을 때만
          description={
            stackHeightCopy(completedTotal) ??
            (props.annual
              ? completedTotal
                ? `쌓으면 ${completedTotal * 2}cm`
                : ''
              : hasOnlyPrivateCompletions
                ? '비공개 완독 포함'
                : readingSince
                  ? `${readingSince}부터`
                  : '기록 시작 전')
          }
        />
        <JourneyStat
          compact={compact}
          showIcons={showIcons}
          icon={<FileText className='size-4' />}
          label='읽은 쪽수'
          onClick={
            onSelect && data.totalPages ? () => onSelect('facts') : undefined
          }
          value={data.totalPages.toLocaleString()}
          unit='쪽'
          description={
            pageLengthCopy(data.totalPages) ??
            (journey ? `하루 평균 ${journey.averagePagesPerDay}쪽` : '')
          }
        />
        <JourneyStat
          compact={compact}
          showIcons={showIcons}
          icon={<Star className='size-4' />}
          pending={props.pending === 'life'}
          label='인생책'
          onClick={
            onSelect && data.lifeBookCount ? () => onSelect('life') : undefined
          }
          value={data.lifeBookCount.toLocaleString()}
          unit='권'
          description={
            lifeBookCopy(data.totalBooks, data.lifeBookCount) ??
            (journey ? `전체 기록의 ${journey.lifeBookRate}%` : '')
          }
        />
        <JourneyStat
          compact={compact}
          showIcons={showIcons}
          icon={<Clock3 className='size-4' />}
          label='예상 독서 시간'
          value={(
            journey?.estimatedHours ?? Math.round(data.totalPages / 60)
          ).toLocaleString()}
          unit='시간'
          description={
            readingSpanCopy(data.totalPages) ??
            (journey
              ? `약 ${journey.estimatedDays}일의 독서`
              : data.totalPages
                ? '한 쪽에 1분 기준'
                : '')
          }
        />
      </div>

      {journey && !hasOnlyPrivateCompletions && (
        <p
          className={`flex items-center gap-2 border-t border-line-soft text-xs text-text-subtle ${compact ? 'mt-3 pt-2.5' : 'mt-6 pt-4'}`}
        >
          <CalendarDays className='size-3.5' />
          {journeyDurationCopy({
            readingSince: journey.readingSince,
            readingYears: journey.readingYears,
          })}
        </p>
      )}
    </div>
  );
};
