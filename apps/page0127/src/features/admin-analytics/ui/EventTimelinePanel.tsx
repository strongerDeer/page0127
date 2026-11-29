'use client';

import { useEffect, useRef, useState } from 'react';

import { adminInk } from '@/shared/lib/admin/adminChartColors';
import { shortDate } from '@/shared/lib/admin/dateRange';

import { heatLevel, type TimelineGroup } from '../lib/eventTimeline';

import type { GaEventTimelineResult } from '../api/getGaEventTimeline';

type View = 'daily' | 'hourly';

/** 진하기 0~4 → 브랜드 블루의 불투명도. 0 은 빈 칸(선 색) */
const LEVEL_OPACITY = [0, 0.25, 0.45, 0.7, 1] as const;

const n = (v: number) => v.toLocaleString('ko-KR');

const Cell = ({
  count,
  max,
  title,
}: {
  count: number;
  max: number;
  title: string;
}) => {
  const level = heatLevel(count, max);
  return (
    <td className='p-px'>
      <span
        title={title}
        aria-label={title}
        className='block h-3 w-full min-w-[5px] rounded-[2px] bg-line/70 sm:h-3.5'
        style={
          level > 0
            ? {
                backgroundColor: adminInk.primary,
                opacity: LEVEL_OPACITY[level],
              }
            : undefined
        }
      />
    </td>
  );
};

const Grid = ({
  groups,
  columns,
  columnTitle,
  header,
}: {
  groups: TimelineGroup[];
  columns: number;
  /** 칸 i 의 이름(툴팁) — '11/26' · '오늘 14시' */
  columnTitle: (i: number) => string;
  /** 머리줄 칸 i 에 적을 짧은 글자 (빈 문자열이면 비움) */
  header: (i: number) => string;
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [overflows, setOverflows] = useState(false);

  // 카드보다 표가 넓을 때(폰)만 옆으로 민다. 맥은 스크롤바를 숨겨서 밀 수 있는지 안 보이고
  // 앞쪽(어제)만 보여 "잘렸다"로 읽힌다(HJ 2026-11-29) → 처음엔 오른쪽 끝(가장 최근)으로 맞추고 안내를 띄운다.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const check = () => setOverflows(el.scrollWidth > el.clientWidth + 1);
    el.scrollLeft = el.scrollWidth;
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, [columns]);

  return (
    <div>
      {overflows && (
        <p className='mb-1 text-right text-[11px] text-text-subtle'>
          ← 옆으로 밀면 앞 칸이 보여요
        </p>
      )}
      <div ref={scrollRef} className='overflow-x-auto'>
        {/* 칸 수가 적은 날짜별(7일)도 카드 폭을 꽉 채우게 칸이 늘어난다 — 왼쪽에만 붙으면 오른쪽이 비어 보인다(HJ 2026-11-26).
        칸 최소 폭은 5px — 창이 좁아도 PC 폭(약 520px 이상)에선 48칸이 한 화면에 들어간다 */}
        <table className='w-full border-separate border-spacing-0 text-sm'>
          <thead>
            <tr className='text-[10px] text-text-subtle'>
              <th className='sticky left-0 z-10 w-28 bg-background' />
              {Array.from({ length: columns }, (_, i) => (
                <th key={i} className='p-0 text-left font-normal'>
                  <span className='block min-w-[5px] overflow-visible whitespace-nowrap'>
                    {header(i)}
                  </span>
                </th>
              ))}
              {/* 합계는 오른쪽에 붙여 둔다 — 밀어도 항상 보이게 */}
              <th className='sticky right-0 z-10 w-10 bg-background pl-1.5 text-right font-normal'>
                합계
              </th>
            </tr>
          </thead>
          <tbody>
            {groups.map((g) => (
              <GroupRows
                key={g.key}
                group={g}
                columns={columns}
                columnTitle={columnTitle}
              />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

const GroupRows = ({
  group,
  columns,
  columnTitle,
}: {
  group: TimelineGroup;
  columns: number;
  columnTitle: (i: number) => string;
}) => (
  <>
    <tr>
      <td
        colSpan={columns + 2}
        className='pb-1 pt-3 text-xs font-medium text-text-subtle'
      >
        {/* 칸 전체를 덮는 td 는 sticky 가 안 먹어서, 글자만 왼쪽에 붙인다 — 밀어도 묶음 이름이 보이게 */}
        <span className='sticky left-0'>{group.label}</span>
      </td>
    </tr>
    {group.rows.map((r) => {
      const max = Math.max(0, ...r.counts);
      return (
        <tr key={r.id} className={r.total === 0 ? 'opacity-50' : undefined}>
          <td className='sticky left-0 z-10 max-w-28 bg-background py-0.5 pr-2'>
            <span className='block truncate'>{r.label}</span>
            <span
              title={r.caption}
              className='block truncate font-mono text-[10px] text-text-subtle'
            >
              {r.caption}
            </span>
          </td>
          {r.counts.slice(0, columns).map((c, i) => (
            <Cell
              key={i}
              count={c}
              max={max}
              title={`${columnTitle(i)} · ${r.label} ${n(c)}회`}
            />
          ))}
          <td className='sticky right-0 z-10 bg-background pl-1.5 text-right tabular-nums'>
            {n(r.total)}
          </td>
        </tr>
      );
    })}
  </>
);

/**
 * 이벤트 현황 — 어떤 이벤트가 언제 났나(HJ 2026-11-26 A안).
 * 칸 진하기는 줄마다 그 이벤트의 가장 많은 칸 기준이라, 큰 이벤트끼리 견주는 표가 아니라
 * "이 이벤트가 언제 몰렸나"를 보는 판이다. 숫자 비교는 합계 열로 한다.
 */
export const EventTimelinePanel = ({
  result,
}: {
  result: GaEventTimelineResult;
}) => {
  const [view, setView] = useState<View>('hourly');
  if (result.status !== 'ok') return null;

  const groups = view === 'daily' ? result.daily : result.hourly;
  const empty = groups.every((g) => g.rows.every((r) => r.total === 0));

  return (
    <div className='rounded-lg border border-line p-4'>
      <div className='mb-2 flex flex-wrap items-center justify-between gap-2'>
        <div role='group' aria-label='보기' className='flex gap-1 text-xs'>
          {(
            [
              ['hourly', '어제·오늘 시간별'],
              ['daily', '날짜별'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type='button'
              aria-pressed={view === key}
              onClick={() => setView(key)}
              className='rounded-md border border-line px-2.5 py-1 aria-pressed:border-primary aria-pressed:bg-primary/10 aria-pressed:font-medium'
            >
              {label}
            </button>
          ))}
        </div>
        <span className='text-xs text-text-subtle'>
          {view === 'daily'
            ? `${shortDate(result.days[0])} ~ ${shortDate(result.days.at(-1) ?? result.days[0])}`
            : '앞 24칸 어제 · 뒤 24칸 오늘'}{' '}
          · 진할수록 그 이벤트가 많이 난 칸 · GA는 몇 시간 늦게 채워져요
        </span>
      </div>

      {empty ? (
        <p className='py-6 text-center text-sm text-text-subtle'>
          이 기간에 기록된 이벤트가 없어요.
        </p>
      ) : view === 'daily' ? (
        <Grid
          groups={groups}
          columns={result.days.length}
          columnTitle={(i) => shortDate(result.days[i])}
          // 2주 이하면 매일, 길면 7일마다(첫 칸 포함) — 칸이 좁아 매일 적으면 겹친다
          header={(i) =>
            result.days.length <= 14 || i % 7 === 0
              ? // 날 숫자만 — 월은 위 기간 표기에 있고, 폰에서 'MM/DD' 는 칸끼리 겹친다
                String(Number(result.days[i].slice(8, 10)))
              : ''
          }
        />
      ) : (
        <Grid
          groups={groups}
          columns={48}
          columnTitle={(i) => `${i < 24 ? '어제' : '오늘'} ${i % 24}시`}
          header={(i) =>
            i === 0
              ? '어제'
              : i === 24
                ? '오늘'
                : i % 6 === 0
                  ? `${i % 24}`
                  : ''
          }
        />
      )}
    </div>
  );
};
