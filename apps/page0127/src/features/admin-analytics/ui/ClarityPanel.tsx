import { shortDate } from '@/shared/lib/admin/dateRange';

import {
  CLARITY_PROBLEMS,
  summarizeClarityRange,
  topProblemPages,
} from '../lib/clarity';
import { ShareBars } from './ShareBars';

import type { ClarityDay } from '../api/getMetricSnapshots';

type ClarityPanelProps = {
  /** null = DB 조회 실패 */
  days: ClarityDay[] | null;
};

const pct = (v: number | null) => (v === null ? '—' : `${v.toFixed(1)}%`);

/**
 * Clarity 숫자 — GA 가 "몇 명 왔나"라면 Clarity 는 "와서 헤맸나".
 * 크론이 매일 0시 20분에 어제치를 저장한다(하루 10번 한도라 화면에서는 부르지 않음).
 * 녹화 영상 자체는 Clarity 사이트에서 — 여기서는 어느 페이지를 열어 볼지 고르는 데 쓴다.
 */
export const ClarityPanel = ({ days }: ClarityPanelProps) => {
  if (days === null) {
    return (
      <p className='rounded-lg border border-line p-4 text-sm text-text-subtle'>
        Clarity 숫자를 불러오지 못했어요. (0과는 다른 상태예요 — 서버 로그를
        확인하세요.)
      </p>
    );
  }
  if (days.length === 0) {
    return (
      <p className='rounded-lg border border-line p-4 text-sm text-text-subtle'>
        이 기간에 모은 Clarity 숫자가 아직 없어요. 매일 0시 20분에 어제치를
        모아요(운영 환경 변수 <code>CLARITY_API_TOKEN</code> 필요).{' '}
        <a
          href='https://clarity.microsoft.com/'
          target='_blank'
          rel='noopener noreferrer'
          className='underline'
        >
          Clarity 열기
        </a>
      </p>
    );
  }

  const s = summarizeClarityRange(days);
  const tiles = [
    {
      label: '세션',
      value: s.sessions.toLocaleString('ko-KR'),
      hint: `${s.days}일치 · 봇으로 걸러진 세션 ${s.botSessions.toLocaleString('ko-KR')}개는 따로`,
    },
    {
      label: '평균 스크롤 깊이',
      value: pct(s.scrollDepth),
      hint: '페이지를 어디까지 내려 봤나',
    },
    {
      label: '활성 시간',
      value: s.activeTime === null ? '—' : `${Math.round(s.activeTime)}초`,
      hint: 'Clarity 대시보드 값과 같은 기준',
    },
    ...CLARITY_PROBLEMS.slice(0, 3).map((p) => ({
      label: p.label,
      value: pct(s.problems[p.key]),
      hint: `${p.hint} · 세션 비율`,
    })),
  ];

  return (
    <div className='space-y-3'>
      <dl className='grid grid-cols-2 gap-3 sm:grid-cols-3'>
        {tiles.map((t) => (
          <div key={t.label} className='rounded-lg border border-line p-3'>
            <dt className='text-xs text-text-subtle'>{t.label}</dt>
            <dd className='mt-1 text-lg font-medium tabular-nums'>{t.value}</dd>
            <dd className='mt-0.5 text-[11px] text-text-subtle'>{t.hint}</dd>
          </div>
        ))}
      </dl>

      <ShareBars
        title='날짜별 세션'
        items={s.daily.map((d) => ({
          key: d.date,
          label: shortDate(d.date),
          value: d.sessions,
          display: `${d.sessions}세션`,
        }))}
      />

      <div className='grid grid-cols-1 gap-3 sm:grid-cols-3'>
        {CLARITY_PROBLEMS.slice(0, 3).map((p) => (
          <ShareBars
            key={p.key}
            title={`${p.label} 많은 페이지`}
            caption='문제가 생긴 세션 수(추정). 이 주소부터 녹화를 열어 보세요'
            items={topProblemPages(days, p.key).map((page) => ({
              key: page.path,
              label: page.path,
              value: page.affected,
              display: `${page.affected} / ${page.sessions}세션`,
            }))}
            emptyText='없음 👍'
          />
        ))}
      </div>
    </div>
  );
};
