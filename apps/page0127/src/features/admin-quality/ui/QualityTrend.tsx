'use client';

import { useMemo, useRef, useState } from 'react';

import { pageLabel } from '@repo/quality/pages';

import {
  DESKTOP_REAL_LCP_NOTE,
  METRIC_ORDER,
  METRICS,
  PAGE_PALETTE,
  RECENT_MEASUREMENT_COUNT,
} from '../lib/metrics';
import { QualityHelp } from './QualityHelp';

import type { FormFactor, MetricKey, TrendPayload } from '../lib/metrics';

// viewBox 좌표계(가로 넓은 3:1). 실제 표시 폭은 CSS가 100%로 늘린다.
// r: 끝점 라벨 자리 — 한글 이름(예: '내 서재 책 상세')이 잘리지 않을 만큼
const CH = { w: 900, h: 300, l: 46, r: 100, t: 16, b: 30 };

// 축 눈금을 깔끔한 수로 나눈다(0/1000/2000 식).
const niceTicks = (min: number, max: number) => {
  const span = max - min || 1;
  const step = Math.pow(10, Math.floor(Math.log10(span / 4)));
  const err = span / 4 / step;
  const mult = err >= 7.5 ? 10 : err >= 3.5 ? 5 : err >= 1.5 ? 2 : 1;
  const s = mult * step;
  const lo = Math.floor(min / s) * s;
  const hi = Math.ceil(max / s) * s;
  const ticks: number[] = [];
  for (let v = lo; v <= hi + 1e-9; v += s) ticks.push(+v.toFixed(6));
  return { lo, hi, ticks };
};

const colorOf = (pages: string[], page: string) =>
  PAGE_PALETTE[pages.indexOf(page) % PAGE_PALETTE.length];

// 마지막 유효값(null 아님)의 인덱스. 없으면 -1. (reduce는 오버로드상 number|null로 추론돼 안 씀.)
const lastIndex = (vals: (number | null)[]): number => {
  let idx = -1;
  for (let i = 0; i < vals.length; i++) if (vals[i] != null) idx = i;
  return idx;
};

const Panel = ({
  ff,
  label,
  cond,
  metric,
  data,
  hidden,
  count,
}: {
  ff: FormFactor;
  label: string;
  cond: string;
  metric: MetricKey;
  data: TrendPayload;
  hidden: Set<string>;
  count: number;
}) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<{ idx: number; left: number } | null>(
    null
  );
  const def = METRICS[metric];
  const { pages } = data;
  const weeks = data.weeks.slice(-count);

  // 페이지 → 값 배열. 값이 전부 null인(측정 없는) 페이지는 제외.
  const byPage = useMemo(() => {
    const m = new Map<string, (number | null)[]>();
    for (const s of data[ff][metric]) {
      const values = s.values.slice(-count);
      if (values.some((v) => v != null)) m.set(s.page, values);
    }
    return m;
  }, [count, data, ff, metric]);

  const visible = pages.filter((p) => byPage.has(p) && !hidden.has(p));

  const plotW = CH.w - CH.l - CH.r;
  const plotH = CH.h - CH.t - CH.b;
  const xAt = (i: number) =>
    CH.l + (weeks.length > 1 ? i / (weeks.length - 1) : 0.5) * plotW;

  if (byPage.size === 0) {
    return (
      <PanelShell label={label} cond={cond}>
        <p className='px-2 py-10 text-center text-sm text-text-subtle'>
          {ff === 'desktop' && metric === 'lcpReal'
            ? DESKTOP_REAL_LCP_NOTE
            : `${label} 측정 데이터가 아직 없습니다.`}
        </p>
      </PanelShell>
    );
  }

  const allVals = visible.flatMap((p) =>
    (byPage.get(p) ?? []).filter((v): v is number => v != null)
  );
  const { lo, hi, ticks } = niceTicks(
    allVals.length ? Math.min(...allVals) : 0,
    allVals.length ? Math.max(...allVals) : 1
  );
  const yAt = (v: number) => CH.t + (1 - (v - lo) / (hi - lo || 1)) * plotH;

  // 끝점 라벨 세로 겹침 방지
  const ends = visible
    .map((p) => {
      const vals = byPage.get(p)!;
      const lastIdx = lastIndex(vals);
      return { page: p, y: yAt(vals[lastIdx] as number) };
    })
    .sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i++) {
    if (ends[i].y - ends[i - 1].y < 13) ends[i].y = ends[i - 1].y + 13;
  }

  const onMove = (e: React.MouseEvent) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * CH.w;
    let idx = 0;
    let bd = Infinity;
    weeks.forEach((_, i) => {
      const dd = Math.abs(xAt(i) - relX);
      if (dd < bd) {
        bd = dd;
        idx = i;
      }
    });
    setHover({ idx, left: (xAt(idx) / CH.w) * rect.width });
  };

  const tooltipRows =
    hover &&
    visible
      .map((p) => ({ page: p, v: byPage.get(p)![hover.idx] }))
      .filter((r): r is { page: string; v: number } => r.v != null)
      .sort((a, b) => (def.lowerIsBetter ? a.v - b.v : b.v - a.v));

  return (
    <PanelShell label={label} cond={cond}>
      <div className='relative'>
        <svg
          ref={svgRef}
          className='block h-auto w-full'
          viewBox={`0 0 ${CH.w} ${CH.h}`}
          preserveAspectRatio='xMidYMid meet'
          role='img'
          aria-label={`${label} 페이지별 추세`}
          onMouseMove={onMove}
          onMouseLeave={() => setHover(null)}
        >
          {/* 가로 그리드 + y 눈금 */}
          {ticks.map((v) => (
            <g key={v}>
              <line
                x1={CH.l}
                y1={yAt(v)}
                x2={CH.w - CH.r}
                y2={yAt(v)}
                stroke='#e1e0d9'
                strokeWidth={1}
              />
              <text
                x={CH.l - 7}
                y={yAt(v)}
                dy='0.32em'
                textAnchor='end'
                fontSize={10}
                fill='#898781'
                className='tabular-nums'
              >
                {def.format(v).replace('KB', '')}
              </text>
            </g>
          ))}
          {/* x 라벨 */}
          {weeks.map((w, i) => (
            <text
              key={i}
              x={xAt(i)}
              y={CH.h - 11}
              textAnchor='middle'
              fontSize={10}
              fill='#898781'
            >
              {w}
            </text>
          ))}
          {/* 페이지 선 + 끝점 */}
          {visible.map((p) => {
            const vals = byPage.get(p)!;
            const pts = vals
              .map((v, i) =>
                v == null ? null : `${xAt(i).toFixed(1)},${yAt(v).toFixed(1)}`
              )
              .filter((s): s is string => s != null)
              .join(' ');
            const lastIdx = lastIndex(vals);
            return (
              <g key={p}>
                <polyline
                  points={pts}
                  fill='none'
                  stroke={colorOf(pages, p)}
                  strokeWidth={2}
                  strokeLinejoin='round'
                  strokeLinecap='round'
                />
                <circle
                  cx={xAt(lastIdx)}
                  cy={yAt(vals[lastIdx] as number)}
                  r={3.3}
                  fill={colorOf(pages, p)}
                  stroke='#ffffff'
                  strokeWidth={2}
                />
              </g>
            );
          })}
          {/* 끝점 라벨 */}
          {ends.map((e) => (
            <text
              key={e.page}
              x={CH.w - CH.r + 7}
              y={e.y}
              dy='0.32em'
              fontSize={10.5}
              fontWeight={600}
              fill={colorOf(pages, e.page)}
            >
              {pageLabel(e.page)}
            </text>
          ))}
          {/* 호버 크로스헤어 */}
          {hover && (
            <line
              x1={xAt(hover.idx)}
              y1={CH.t}
              x2={xAt(hover.idx)}
              y2={CH.h - CH.b}
              stroke='#c3c2b7'
              strokeWidth={1}
              strokeDasharray='3 3'
            />
          )}
          {visible.length === 0 && (
            <text
              x={CH.w / 2}
              y={CH.h / 2}
              textAnchor='middle'
              fontSize={13}
              fill='#898781'
            >
              표시할 페이지를 켜주세요
            </text>
          )}
        </svg>

        {/* 툴팁 */}
        {hover && tooltipRows && tooltipRows.length > 0 && (
          <div
            className='pointer-events-none absolute top-1.5 z-10 min-w-[116px] rounded-lg bg-gray-900 px-2.5 py-2 text-xs text-white shadow-lg'
            style={{
              left: `min(calc(100% - 128px), max(0px, ${hover.left + 10}px))`,
            }}
          >
            <div className='mb-1 text-xs font-bold opacity-80'>
              {weeks[hover.idx]}
            </div>
            {tooltipRows.map((r) => (
              <div
                key={r.page}
                className='flex items-center justify-between gap-2.5 py-px'
              >
                <span className='inline-flex items-center'>
                  <span
                    className='mr-1.5 inline-block h-2 w-2 rounded-full'
                    style={{ background: colorOf(pages, r.page) }}
                  />
                  {pageLabel(r.page)}
                </span>
                <b className='font-medium tabular-nums'>{def.format(r.v)}</b>
              </div>
            ))}
          </div>
        )}
      </div>
    </PanelShell>
  );
};

const PanelShell = ({
  label,
  cond,
  children,
}: {
  label: string;
  cond: string;
  children: React.ReactNode;
}) => (
  <div className='rounded-lg border border-line p-3'>
    <div className='mb-1 flex items-baseline gap-2 px-1'>
      <span className='text-sm font-medium'>{label}</span>
      <span className='text-xs text-text-subtle'>{cond}</span>
    </div>
    {children}
  </div>
);

export const QualityTrend = ({ data }: { data: TrendPayload }) => {
  const [metric, setMetric] = useState<MetricKey>('perf');
  const [hidden, setHidden] = useState<Set<string>>(
    () =>
      new Set(
        data.pages.filter(
          (page) =>
            !['home', 'profile', 'library', 'blog', 'detail'].includes(page)
        )
      )
  );
  const [showOlder, setShowOlder] = useState(false);
  const count = showOlder
    ? data.weeks.length
    : Math.min(RECENT_MEASUREMENT_COUNT, data.weeks.length);

  const toggle = (p: string) => {
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(p)) next.delete(p);
      else next.add(p);
      return next;
    });
  };

  return (
    <section className='space-y-3'>
      <div className='flex items-center gap-1'>
        <h2 className='text-base font-bold'>지표별 추세</h2>
        <QualityHelp label='지표별 추세'>
          한국 시간 기준으로 하루의 마지막 측정만 표시합니다. 화면 이름을 누르면
          해당 선을 숨기거나 다시 볼 수 있습니다.
        </QualityHelp>
      </div>

      {data.weeks.length > RECENT_MEASUREMENT_COUNT && (
        <div
          className='flex flex-wrap gap-1'
          role='group'
          aria-label='추세 범위'
        >
          {[
            { label: `최근 ${RECENT_MEASUREMENT_COUNT}회`, older: false },
            { label: `최근 ${data.weeks.length}회`, older: true },
          ].map(({ label, older }) => (
            <button
              key={label}
              type='button'
              aria-pressed={showOlder === older}
              onClick={() => setShowOlder(older)}
              className='rounded-full border border-line px-3.5 py-1.5 text-sm text-text-subtle transition hover:bg-gray-50 aria-pressed:border-gray-900 aria-pressed:bg-gray-900 aria-pressed:text-white'
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {/* 지표 탭 */}
      <div className='flex flex-wrap gap-1' role='group' aria-label='지표 선택'>
        {METRIC_ORDER.map((mk) => (
          <button
            key={mk}
            type='button'
            aria-pressed={mk === metric}
            onClick={() => setMetric(mk)}
            className={`rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${
              mk === metric
                ? 'border-gray-900 bg-gray-900 text-white'
                : 'border-line bg-white text-text-subtle hover:bg-gray-50'
            }`}
          >
            {METRICS[mk].label}
          </button>
        ))}
      </div>

      {/* 페이지 토글 칩 */}
      <div className='flex flex-wrap items-center gap-2'>
        <span className='text-xs text-text-subtle'>페이지</span>
        <button
          type='button'
          className='text-xs font-semibold text-primary underline underline-offset-4'
          onClick={() => setHidden(new Set())}
        >
          전체 선택
        </button>
        <button
          type='button'
          className='text-xs font-semibold text-primary underline underline-offset-4'
          onClick={() => setHidden(new Set(data.pages))}
        >
          선택 해제
        </button>
        {data.pages.map((p) => {
          const on = !hidden.has(p);
          const color = colorOf(data.pages, p);
          return (
            <button
              key={p}
              type='button'
              aria-pressed={on}
              onClick={() => toggle(p)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[12.5px] font-medium transition ${
                on
                  ? 'border-line bg-white text-gray-900'
                  : 'border-line/60 bg-transparent text-text-subtle'
              }`}
            >
              <span
                className='inline-block h-2.5 w-2.5 rounded-full'
                style={{ background: on ? color : '#c3c2b7' }}
              />
              <span className={on ? '' : 'line-through decoration-gray-300'}>
                {pageLabel(p)}
              </span>
            </button>
          );
        })}
      </div>

      {/* 모바일 · 데스크탑 세로 스택 */}
      <div key={count} className='space-y-3'>
        <Panel
          ff='mobile'
          count={count}
          label='모바일'
          cond='느린 4G · CPU 4× 스로틀'
          metric={metric}
          data={data}
          hidden={hidden}
        />
        <Panel
          ff='desktop'
          count={count}
          label='데스크탑'
          cond='빠른 4G · 스로틀 없음'
          metric={metric}
          data={data}
          hidden={hidden}
        />
      </div>
    </section>
  );
};
