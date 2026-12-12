'use client';

import { useState, useTransition } from 'react';

import { useRouter } from 'next/navigation';

import { SegmentedControl, SegmentedControlItem, Switch } from '@repo/ui';

import { CtaLink } from '@/shared/lib/analytics/CtaLink';
import { withAuthEntry } from '@/shared/lib/attribution/authEntry';

import { setTypingRankOptInAction } from '../api/typingActions';
import { rankLines } from '../model/rankRows';

import type { TypingBoard, TypingRankRow } from '@/entities/typing';

const BOARDS: {
  key: TypingBoard;
  label: string;
  unit: string;
  note: string;
}[] = [
  {
    key: 'speed',
    label: '타수',
    unit: '타',
    // 한 사람당 최고 기록 한 줄만 보인다는 걸 먼저 알린다 — 안내는 한 줄로(HJ 2026-11-26 "텍스트 너무 많아")
    note: '한 사람당 최고 기록만, 정확도 95% 이상일 때 올라가요.',
  },
  {
    key: 'steady',
    label: '누적 필사',
    unit: '쪽',
    note: '지금까지 끝까지 쓴 쪽 수예요.',
  },
];

/**
 * 필사 랭킹 — 탭 두 개(타수·누적 필사).
 * 순위에는 참여를 켠 사람만, 닉네임 첫 글자만 보이게("책**") 나온다. 내 이름만 그대로. 기본은 꺼짐.
 * 타수 탭에는 비회원(닉네임만)도 섞이고 "비회원" 표시가 붙는다. 그 타수를 낸 쪽도 함께 보인다(HJ 2026-11-26).
 */
export const TypingRankingCard = ({
  sheetTitles,
  memberId,
  rankOptIn,
  rankings,
  loginHref,
}: {
  /** 쪽 열쇠 → "2장 10쪽" / "명문장 · 21장 여우의 비밀" — 타수 탭에서 어느 쪽을 쳤는지 보여 준다(작품마다 다르다) */
  sheetTitles: Record<string, string>;
  memberId: string | null;
  rankOptIn: boolean;
  rankings: Record<TypingBoard, TypingRankRow[]>;
  loginHref: string;
}) => {
  const router = useRouter();
  const [board, setBoard] = useState<TypingBoard>('speed');
  const [optIn, setOptIn] = useState(rankOptIn);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const current = BOARDS.find((b) => b.key === board)!;
  const lines = rankLines(rankings[board]);

  const toggle = (next: boolean) => {
    setOptIn(next);
    setError(null);
    startTransition(async () => {
      const res = await setTypingRankOptInAction(next);
      if (!res.ok) {
        setOptIn(!next);
        setError(res.message);
        return;
      }
      router.refresh();
    });
  };

  return (
    <section
      id='typing-ranking'
      className='flex scroll-mt-6 flex-col gap-4 rounded-2xl border border-line-soft bg-card p-5 sm:p-6'
    >
      <div className='flex items-center justify-between gap-3'>
        <h2 className='text-lg font-bold text-text-strong'>필사 랭킹</h2>
        <SegmentedControl aria-label='랭킹 기준'>
          {BOARDS.map((b) => (
            <SegmentedControlItem
              key={b.key}
              aria-pressed={board === b.key}
              onClick={() => setBoard(b.key)}
            >
              {b.label}
            </SegmentedControlItem>
          ))}
        </SegmentedControl>
      </div>

      {lines.length === 0 ? (
        <p className='rounded-xl bg-sunken px-4 py-6 text-center text-sm text-text-subtle'>
          아직 순위에 오른 사람이 없어요. 첫 번째가 되어 보세요!
        </p>
      ) : (
        <ol className='flex flex-col'>
          {lines.map((line, i) =>
            line.type === 'gap' ? (
              <li
                key={`gap-${i}`}
                aria-hidden
                className='py-1 text-center text-text-subtle'
              >
                ⋯
              </li>
            ) : (
              <li
                key={line.index}
                className={`grid grid-cols-[2rem_1fr_auto] items-center gap-2 rounded-lg px-3 py-2 text-sm ${
                  line.isMe ? 'bg-accent font-bold text-text-strong' : ''
                }`}
              >
                <span
                  className={`font-bold tabular-nums ${
                    line.rank <= 3 ? 'text-primary' : 'text-text-subtle'
                  }`}
                >
                  {line.rank}
                </span>
                <span className='flex min-w-0 flex-col'>
                  <span className='flex min-w-0 items-center gap-1.5'>
                    <span className='truncate text-text-body'>
                      {line.row.nickname}
                      {line.isMe && ' (나)'}
                    </span>
                    {line.row.isMobile && (
                      <span className='shrink-0 rounded bg-sunken px-1.5 py-0.5 text-[0.6875rem] font-normal text-text-subtle'>
                        모바일
                      </span>
                    )}
                    {line.row.isGuest && (
                      <span className='shrink-0 rounded bg-sunken px-1.5 py-0.5 text-[0.6875rem] font-normal text-text-subtle'>
                        비회원
                      </span>
                    )}
                  </span>
                  {line.row.pageKey && sheetTitles[line.row.pageKey] && (
                    <span className='truncate text-xs font-normal text-text-subtle'>
                      {sheetTitles[line.row.pageKey]}
                    </span>
                  )}
                </span>
                <span className='font-bold tabular-nums text-text-strong'>
                  {line.row.value.toLocaleString()}
                  {current.unit}
                </span>
              </li>
            )
          )}
        </ol>
      )}
      <p className='text-xs text-text-subtle'>{current.note}</p>

      <div className='border-t border-line-soft pt-4'>
        {memberId ? (
          <div className='flex items-center justify-between gap-3'>
            <div>
              <p className='text-sm font-bold text-text-strong'>
                순위에 참여하기
              </p>
              <p className='text-xs text-text-subtle'>
                다른 사람에게는 닉네임 첫 글자만 보여요(책**).
              </p>
            </div>
            <Switch
              aria-label='순위에 참여하기'
              checked={optIn}
              disabled={isPending}
              onCheckedChange={toggle}
            />
          </div>
        ) : (
          <div className='text-sm text-text-subtle'>
            <p>비회원도 결과 창에서 닉네임으로 올릴 수 있어요.</p>
            <CtaLink
              location='typing_rank_login'
              href={withAuthEntry(loginHref, 'typing_rank_login')}
              className='mt-3 inline-flex rounded-lg bg-primary px-4 py-2 text-sm font-bold text-primary-foreground hover:bg-primary/90'
            >
              로그인하고 랭킹 참여
            </CtaLink>
          </div>
        )}
        {error && (
          <p role='alert' className='mt-2 text-sm text-text-body'>
            {error}
          </p>
        )}
      </div>
    </section>
  );
};
