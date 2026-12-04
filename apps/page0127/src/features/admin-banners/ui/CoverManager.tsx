'use client';

import { useState, useTransition } from 'react';

import { ChevronDown } from 'lucide-react';
import { toast } from 'sonner';

import { createCover } from '@/features/admin-banners/api/coverActions';
import { isoToKstInput } from '@/features/admin-banners/lib/kstTime';
import {
  homeCover,
  type SlideStatus,
  slideStatus,
} from '@/features/admin-banners/lib/slideStatus';
import { CoverCard } from '@/features/admin-banners/ui/CoverCard';

import type { CoverThemeRow } from '@/entities/banner/types';

const STATUS_LABEL: Record<SlideStatus, string> = {
  live: '게시 중',
  scheduled: '예약',
  ended: '지남',
  off: '꺼짐',
};

const STATUS_CLASS: Record<SlideStatus, string> = {
  live: 'bg-text-strong text-white',
  scheduled: 'border border-text-strong text-text-strong',
  ended: 'bg-line text-text-subtle',
  off: 'bg-line text-text-subtle',
};

const shortKst = (iso: string | null) => {
  const v = isoToKstInput(iso);
  if (!v) return null;
  const [date, time] = v.split('T');
  const [y, m, d] = date.split('-');
  return `${y.slice(2)}.${Number(m)}.${Number(d)} ${time}`;
};

const periodText = (c: CoverThemeRow) => {
  const start = shortKst(c.starts_at);
  const end = shortKst(c.ends_at);
  if (!start && !end) return '기간 제한 없음';
  return `${start ?? ''} ~ ${end ?? '계속'}`.trim();
};

const coverName = (c: CoverThemeRow) => c.name.trim() || '이름 없음';

/**
 * 홈 표지 관리 — 띠지 배너와 따로(2026-12-01 HJ "배너랑 표지 분리").
 *
 * 표지는 기간 동안 하나만 나온다. 게시 중인 것이 겹치면 시작이 가장 늦은 것(좁은 기념일)이 이긴다
 * — 그래서 띠지처럼 끌어서 순서를 바꾸지 않는다. 기간이 끝나면 저절로 기본 표지로 돌아간다.
 */
export const CoverManager = ({ initial }: { initial: CoverThemeRow[] }) => {
  const [openId, setOpenId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  // 렌더 시점 시각 — 저장·새로고침 때 다시 계산되면 충분하다
  const [now] = useState(() => new Date());
  const onHome = homeCover(initial, now);
  const current = initial.filter((c) => {
    const status = slideStatus(c, now);
    return status === 'live' || status === 'scheduled';
  });
  const past = initial.filter((c) => !current.includes(c));

  const onCreate = () =>
    startTransition(async () => {
      try {
        await createCover();
        toast.success(
          '새 표지를 만들었어요. 아래 "지난·꺼진 표지"에서 수정해 주세요'
        );
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : '표지를 만들지 못했어요'
        );
      }
    });

  const row = (c: CoverThemeRow) => {
    const status = slideStatus(c, now);
    const open = openId === c.id;
    return (
      <li key={c.id} className='list-none'>
        <button
          type='button'
          onClick={() => setOpenId((id) => (id === c.id ? null : c.id))}
          aria-expanded={open}
          className={`flex w-full items-center gap-3 border border-line bg-white px-3 py-2.5 text-left ${open ? 'rounded-t' : 'rounded'} ${onHome?.id === c.id ? 'border-l-4 border-l-text-strong' : ''}`}
        >
          {/* 표지 견본 — 색과 큰 숫자 */}
          <span
            aria-hidden
            className='hidden h-11 w-8 shrink-0 items-end justify-center rounded-r-sm pb-1 text-[9px] font-extrabold sm:flex'
            style={{ background: c.bg, color: c.fg }}
          >
            {c.show_number ? c.big_number || '0127' : ''}
          </span>
          <span className='flex min-w-0 flex-1 flex-col gap-0.5'>
            <span className='flex flex-wrap items-center gap-1.5'>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] ${STATUS_CLASS[status]}`}
              >
                {STATUS_LABEL[status]}
              </span>
              {onHome?.id === c.id && (
                <span className='text-[11px] font-semibold'>
                  🏠 지금 홈 표지
                </span>
              )}
            </span>
            <span className='truncate text-sm font-medium'>{coverName(c)}</span>
            <span className='text-xs text-text-subtle'>{periodText(c)}</span>
          </span>
          <ChevronDown
            aria-hidden
            className={`h-4 w-4 shrink-0 text-text-subtle transition-transform ${open ? 'rotate-180' : ''}`}
          />
        </button>
        {open && <CoverCard cover={c} />}
      </li>
    );
  };

  return (
    <div className='flex flex-col gap-4 text-text-strong'>
      <section className='rounded border border-line bg-white p-4'>
        <h2 className='mb-2 text-sm font-semibold'>지금 홈 표지</h2>
        <p className='text-sm'>
          {onHome ? coverName(onHome) : '기본 파란 표지 (0127.)'}
        </p>
        <p className='mt-2 text-xs text-text-subtle'>
          표지는 기간 동안 <b>하나</b>만 나와요. 게시 중인 표지가 겹치면{' '}
          <b>시작이 가장 늦은 것</b>이 나오고, 기간이 끝나면 기본 표지로
          돌아가요. 띠지 배너는 아래에서 따로 돌아가요.
        </p>
      </section>

      <section className='flex flex-col gap-2'>
        <div className='flex items-center justify-between'>
          <h2 className='text-sm font-semibold'>
            게시 중 · 예약 표지{' '}
            <span className='text-text-subtle'>{current.length}</span>
          </h2>
          <button
            type='button'
            onClick={onCreate}
            disabled={isPending}
            className='rounded border border-line bg-white px-3 py-1.5 text-sm hover:bg-accent disabled:opacity-50'
          >
            + 새 표지
          </button>
        </div>
        {current.length === 0 ? (
          <p className='rounded border border-dashed border-line px-4 py-6 text-center text-sm text-text-subtle'>
            게시 중인 표지가 없어요. 홈엔 기본 파란 표지가 나와요.
          </p>
        ) : (
          <ol className='flex flex-col gap-2'>{current.map(row)}</ol>
        )}
      </section>

      <details className='flex flex-col gap-2' open={past.length <= 3}>
        <summary className='cursor-pointer text-sm font-semibold'>
          지난 · 꺼진 표지{' '}
          <span className='text-text-subtle'>{past.length}</span>
          <span className='ml-2 text-xs font-normal text-text-subtle'>
            복제하면 날짜만 바꿔 다시 쓸 수 있어요
          </span>
        </summary>
        {past.length === 0 ? (
          <p className='mt-2 text-sm text-text-subtle'>아직 없어요.</p>
        ) : (
          <ol className='mt-2 flex flex-col gap-2'>{past.map(row)}</ol>
        )}
      </details>
    </div>
  );
};
