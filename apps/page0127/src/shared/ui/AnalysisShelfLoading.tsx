'use client';

import { useEffect, useState } from 'react';

import { Card, CardContent } from '@repo/ui';

/**
 * AI 분석을 기다리는 동안의 화면 — 책장이 진행 막대 대신 차오른다.
 *
 * 취향 분석과 독서 케미가 같이 쓴다(2026-11-28 HJ: 두 로딩이 달라 보인다 → 케미의 책장 그림으로 통일).
 * 진행률은 서버가 실시간으로 보낸다(NDJSON 스트림 → postAnalysisStream → 0~1).
 *
 * 책장은 서버 진행률을 그대로 따르지 않고 **시간으로 보간**해서 차오른다(2026-11-29 HJ B안).
 * 실제 분석은 앞 20초쯤 진행률이 한 자리에 멈춰 있어서, 그대로 그리면 책 한 권만 세워 둔
 * 멈춘 화면이 됐다가 마지막에 몰아서 찼다. 보간은 92%에서 기다리고,
 * 마지막 칸은 서버가 끝을 알릴 때만 찬다 — "다 차면 정말 끝"은 마지막 칸이 지킨다.
 * 아래 단계 문구는 보간이 아니라 **실제 서버 진행률**을 따른다.
 *
 * 책등은 실제 책이 아니라 장식이다 — 높이만 고정 배열로 정해서
 * 서버·브라우저가 같은 모양을 그린다(무작위면 hydration 이 어긋난다).
 */

export type AnalysisShelf = {
  key: string;
  /** 책장 위 이름표 — 책장이 하나뿐이면 비워 둔다 */
  label?: string;
  /** 책등 높이(%) — 길이가 곧 책장 칸 수 */
  heights: readonly number[];
};

export type AnalysisLoadingStep = {
  /** 이 진행률(0~1)부터 이 문구를 보인다 */
  from: number;
  text: string;
};

/** 이 시간(초)이 넘으면 진행률과 상관없이 늦어짐 안내를 보인다 */
const SLOW_AFTER_SECONDS = 40;
const SLOW_TEXT = '생각보다 오래 걸리고 있어요. 조금만 더 기다려 주세요';
const TICK_MS = 500;

/** 보간 속도(초당) — 서버가 조용해도 이 속도로는 차오른다. 40초쯤에 92%에 닿는 걸음 */
const CREEP_PER_SECOND = 0.023;
/** 서버가 끝(0.98)을 알리기 전까지 보간이 멈춰 기다리는 자리 */
const CREEP_CAP = 0.92;
/** 한 틱에 전진할 수 있는 최대 — 서버 진행률이 크게 뛰어도 책이 우르르 꽂히지 않게 */
const MAX_STEP_PER_TICK = 0.04;

/**
 * 책등 장식(2026-11-28 HJ "책 디테일만 조금") — 두께와 무늬를 자리마다 고정 배열로 돌린다.
 * 색은 그대로 두고 흰 반투명 선만 얹어서, 남색·파랑 어느 책등 위에서도 납작하게 보인다.
 */
const SPINE_WIDTHS = ['w-2', 'w-2.5', 'w-2', 'w-3', 'w-2', 'w-2.5', 'w-2'];
type SpineMark = 'bands' | 'title' | 'dot' | 'none';
const SPINE_MARKS: readonly SpineMark[] = ['bands', 'title', 'dot', 'bands', 'title', 'none', 'dot'];
const MARK = 'absolute inset-x-0 h-px bg-white/55';

const SpineDetail = ({ mark }: { mark: SpineMark }) => {
  if (mark === 'none') return null;
  return (
    <>
      {/* 위쪽 띠 — 양장본 머리띠 자리 */}
      <i className={`${MARK} top-[12%]`} />
      {mark === 'bands' && <i className={`${MARK} top-[18%]`} />}
      {mark === 'title' && (
        <i className='absolute inset-x-[25%] top-[30%] h-[30%] rounded-[1px] bg-white/45' />
      )}
      {mark === 'dot' && (
        <i className='absolute bottom-[12%] left-1/2 size-0.5 -translate-x-1/2 rounded-full bg-white/70' />
      )}
      {mark !== 'dot' && <i className={`${MARK} bottom-[10%]`} />}
    </>
  );
};

type AnalysisShelfLoadingProps = {
  title: string;
  shelves: readonly AnalysisShelf[];
  /** 파랗게 켜질 자리(책장마다 같은 자리) — 케미는 겹치는 책, 취향은 결이 맞는 책 */
  litIndexes: ReadonlySet<number>;
  /** 진행률 → 문구. from 이 커지는 순서로 */
  steps: readonly AnalysisLoadingStep[];
  /** 전체 진행률 0~1 — 서버 스트림에서 온다 */
  progress: number;
  /** 문구 아래 작은 안내 */
  note: string;
  /** 이미 흐른 시간(초) — 스토리북에서 늦은 상태를 바로 보려고 둔다. 앱에서는 0 */
  initialElapsed?: number;
};

export const AnalysisShelfLoading = ({
  title,
  shelves,
  litIndexes,
  steps,
  progress,
  note,
  initialElapsed = 0,
}: AnalysisShelfLoadingProps) => {
  // 경과 시간(초). 분석 중에만 마운트되므로 마운트 시점이 곧 시작 시점이다
  const [elapsed, setElapsed] = useState(initialElapsed);
  // 책장에 그리는 보간 진행률 — 서버 진행률(progress)과 따로 간다(파일 머리 주석)
  const [display, setDisplay] = useState(
    Math.min(Math.max(initialElapsed * CREEP_PER_SECOND, 0.04), CREEP_CAP)
  );

  useEffect(() => {
    const startedAt = Date.now() - initialElapsed * 1000;
    const id = window.setInterval(() => {
      setElapsed((Date.now() - startedAt) / 1000);
    }, TICK_MS);
    return () => window.clearInterval(id);
  }, [initialElapsed]);

  useEffect(() => {
    const id = window.setInterval(() => {
      setDisplay((current) => {
        // 서버가 끝(0.98)에 닿기 전엔 92%에서 기다린다 — 마지막 칸은 진짜 끝에만
        const cap = progress >= 0.98 ? 1 : CREEP_CAP;
        const creep = current + CREEP_PER_SECOND * (TICK_MS / 1000);
        const target = Math.min(Math.max(progress, creep), cap);
        // 뒤로는 안 가고, 한 번에 크게 뛰지도 않는다
        return Math.max(
          current,
          Math.min(target, current + MAX_STEP_PER_TICK)
        );
      });
    }, TICK_MS);
    return () => window.clearInterval(id);
  }, [progress]);

  const stepText =
    elapsed >= SLOW_AFTER_SECONDS
      ? SLOW_TEXT
      : (steps.findLast((s) => progress >= s.from) ?? steps[0])?.text;

  return (
    <Card>
      <CardContent className='py-12 text-center'>
        <h2 className='mb-8 heading-2'>{title}</h2>

        {/* 그림은 장식이라 스크린 리더에서 숨기고, 아래 문구만 읽힌다 */}
        <div aria-hidden className='mx-auto mb-6 w-full max-w-56 space-y-1.5'>
          {shelves.map((shelf) => {
            const count = shelf.heights.length;
            // 책장이 곧 진행 막대 — 시작하자마자 한 권은 세워 둔다(빈 책장은 멈춤으로 읽힌다)
            const visible = Math.max(
              1,
              Math.min(count, Math.round(display * count))
            );
            return (
              <div key={shelf.key}>
                {shelf.label && (
                  <p className='mb-1 text-center text-xs text-text-subtle'>
                    {shelf.label}
                  </p>
                )}
                <div className='flex h-10 items-end justify-center gap-0.5 border-b-2 border-text-subtle/30 px-1'>
                  {shelf.heights.map((height, i) => {
                    const isVisible = i < visible;
                    const isLit = isVisible && litIndexes.has(i);
                    // 기운 책은 뺐다(2026-11-29 HJ) — 모양이 바뀌는 게 로딩바의 '쭉' 흐름을 깬다
                    return (
                      <span
                        key={i}
                        style={{ height: `${height}%` }}
                        className={[
                          SPINE_WIDTHS[i % SPINE_WIDTHS.length],
                          'relative overflow-hidden rounded-t-[1px] transition-colors duration-500 motion-reduce:transition-none',
                          // 브랜드 색만, 납작하게(2026-11-28 HJ): 남색 두 톤 + 결이 맞는 책만 파랑.
                          // 빈 자리는 옅은 윤곽만 — 남은 칸이 보여야 '얼마나 남았나'가 읽힌다
                          isVisible
                            ? isLit
                              ? 'bg-primary'
                              : i % 2
                                ? 'bg-text-subtle/70'
                                : 'bg-text-subtle/40'
                            : 'border border-dashed border-line',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                      >
                        {isVisible && (
                          <SpineDetail
                            mark={SPINE_MARKS[i % SPINE_MARKS.length] ?? 'none'}
                          />
                        )}
                      </span>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* 문구가 바뀔 때 스크린 리더가 읽도록 polite live region */}
        <p
          role='status'
          aria-live='polite'
          className='min-h-6 font-medium text-text-strong'
        >
          {stepText}…
        </p>
        <p className='mt-2 text-sm text-text-subtle'>{note}</p>
      </CardContent>
    </Card>
  );
};
