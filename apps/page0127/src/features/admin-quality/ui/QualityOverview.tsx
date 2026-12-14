import { MEMBER_PAGES, pageLabel } from '@repo/quality/pages';

import type { RumWindow } from '../api/getQualityDashboard';
import type {
  MemberCheck,
  PageMetrics,
  QualityRecord,
} from '@repo/quality/types';

const seconds = (ms: number) => (ms / 1000).toFixed(2) + '초';
const average = (pages: PageMetrics[]) =>
  pages.length
    ? (
        pages.reduce((sum, p) => sum + p.lighthouse.performance, 0) /
        pages.length
      ).toFixed(1)
    : '—';

export const QualityOverview = ({ record }: { record: QualityRecord }) => {
  const slowest = [...record.pages].sort(
    (a, b) => a.lighthouse.performance - b.lighthouse.performance
  )[0];
  const failures = record.memberChecks?.filter((c) => c.error).length ?? 0;
  const feed = record.memberChecks?.find(
    (c) => c.name === 'feed' && c.formFactor === 'mobile'
  );
  return (
    <header className='space-y-4'>
      <div className='flex flex-wrap items-baseline justify-between gap-2'>
        <h1 className='text-xl font-bold tracking-tight'>품질 현황</h1>
        <span className='text-xs text-text-subtle'>
          {new Date(record.timestamp).toLocaleString('ko-KR', {
            timeZone: 'Asia/Seoul',
          })}{' '}
          · {record.gitRef}
        </span>
      </div>
      <div className='grid grid-cols-2 gap-2 lg:grid-cols-4'>
        {[
          [
            '공개 모바일',
            average(record.pages),
            record.pages.length + '개 화면 평균',
          ],
          [
            '공개 데스크톱',
            average(record.desktopPages ?? []),
            (record.desktopPages?.length ?? 0) + '개 화면 평균',
          ],
          [
            '라운지 첫 기록',
            feed?.readyMs !== undefined
              ? seconds(feed.readyMs)
              : feed?.error
                ? '확인 필요'
                : '미측정',
            '체험 계정 · 390px',
          ],
          [
            '첫 로드 JS',
            record.bundle.totalFirstLoadKb + ' KB',
            '공통 코드 · gzip',
          ],
        ].map(([name, value, note]) => (
          <div key={name} className='rounded-xl border border-line bg-card p-4'>
            <p className='text-sm font-medium text-text-body'>{name}</p>
            <p className='my-1 text-xl font-bold tabular-nums tracking-tight sm:text-2xl'>
              {value}
            </p>
            <p className='text-xs text-text-subtle'>{note}</p>
          </div>
        ))}
      </div>
      <div className='flex flex-wrap gap-x-5 gap-y-2 text-sm'>
        {slowest && (
          <a
            href='#public'
            className='font-medium text-primary underline underline-offset-4'
          >
            모바일 최저 · {pageLabel(slowest.name)}{' '}
            {slowest.lighthouse.performance}점
          </a>
        )}
        <a
          className='font-medium text-primary underline underline-offset-4'
          href='#member'
        >
          회원 화면 {failures ? '· 오류 ' + failures + '건' : ''}
        </a>
        <a
          className='font-medium text-primary underline underline-offset-4'
          href='#field'
        >
          실사용 지표
        </a>
        <a
          className='font-medium text-primary underline underline-offset-4'
          href='#health'
        >
          코드와 SEO
        </a>
      </div>
    </header>
  );
}

const MemberTime = ({ row }: { row?: MemberCheck }) => {
  if (!row) return <>미측정</>;
  if (row.readyMs === undefined)
    return (
      <span className='text-red-700'>
        {row.error === 'login' ? '로그인 실패' : '표시 실패'}
      </span>
    );
  return (
    <>
      {seconds(row.readyMs)}
      {row.name === 'feed' && (
        <span className='mt-1 block text-xs text-text-subtle'>
          다음 묶음{' '}
          {row.error === 'next'
            ? '실패'
            : row.nextMs === undefined
              ? '없음'
              : seconds(row.nextMs)}
        </span>
      )}
    </>
  );
}

export const MemberResults = ({ checks }: { checks?: MemberCheck[] }) => {
  return (
    <section
      id='member'
      className='scroll-mt-24 rounded-xl border border-line bg-card p-4 sm:p-5'
    >
      <h2 className='text-base font-semibold'>회원 화면 · 콘텐츠 표시 시간</h2>
      {!checks?.length ? (
        <p className='mt-2 text-sm text-text-subtle'>
          이번 기록에는 로그인 검사 결과가 없습니다.
        </p>
      ) : (
        <>
          <p className='mt-1 text-xs leading-relaxed text-text-subtle'>
            읽기 전용 체험 계정으로 각 화면을 3번 열어 가운데 값을 표시해요. 창
            너비만 다르고 네트워크와 CPU 제한은 없습니다.
          </p>
          <table className='mt-3 w-full table-fixed text-right text-sm tabular-nums'>
            <thead className='text-xs text-text-subtle'>
              <tr>
                <th className='py-2 text-left'>화면</th>
                <th>모바일 폭</th>
                <th>데스크톱</th>
              </tr>
            </thead>
            <tbody>
              {MEMBER_PAGES.map((p) => (
                <tr
                  className='border-t border-line-soft align-top'
                  key={p.name}
                >
                  <th scope='row' className='py-3 text-left font-medium'>
                    {p.label}
                  </th>
                  {(['mobile', 'desktop'] as const).map((ff) => (
                    <td className='py-3' key={ff}>
                      <MemberTime
                        row={checks.find(
                          (c) => c.name === p.name && c.formFactor === ff
                        )}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <p className='text-xs leading-relaxed text-text-subtle'>
            라운지는 첫 활동 카드까지 재고, 스크롤 후 다음 묶음이 표시되는
            시간도 따로 확인해요. 공개 화면의 Lighthouse 점수와 분리해
            표시합니다.
          </p>
        </>
      )}
    </section>
  );
}

const names: Record<string, string> = {
  '/feed': '라운지',
  '/[username]': '서재',
  '/[username]/[bookId]': '서재 책 상세',
  '/books/all': '전체 도서',
  '/blog': '책 이야기',
  '/blog/[slug]': '책 이야기 상세',
  '/': '메인',
  '/login': '로그인',
  '/books/info/[id]': '공개 책 정보',
  '/book-calendar': '책 달력',
  '/taste-test': '독서 성향 테스트',
  '/notifications': '알림',
  '/settings': '설정',
  '/search': '리더 찾기',
  '/books/add': '책 추가',
  '/typing/christmas-carol': '캐럴 필사',
  '/typing/little-prince': '어린 왕자 필사',
  '/sentence': '오늘의 문장',
};
export const RouteResults = ({ rum }: { rum: RumWindow | null }) => {
  return (
    <details className='rounded-xl border border-line bg-card p-4'>
      <summary className='cursor-pointer text-sm font-semibold'>
        화면별 실사용 LCP · 최근 {rum?.windowDays ?? 28}일
      </summary>
      {!rum?.routes?.length ? (
        <p className='mt-3 text-sm'>
          {rum
            ? '수집된 표본이 없습니다.'
            : '실사용 통계를 불러오지 못했습니다.'}
        </p>
      ) : (
        <>
          <p className='my-3 text-xs leading-relaxed text-text-subtle'>
            방문 4건 중 3건에서 주요 콘텐츠가 표시된 시간입니다. 10건 미만은
            수치를 숨기고 30건 미만은 참고용으로만 표시해요.{' '}
            {rum.truncated && '최근 수집분만 집계됐습니다.'}분류 변경 전의 책
            달력과 성향 테스트 기록은 서재에 섞여 있을 수 있습니다.
          </p>
          <table className='w-full text-right text-sm tabular-nums'>
            <thead>
              <tr>
                <th className='w-1/2 text-left'>화면</th>
                <th>표본</th>
                <th>LCP p75</th>
              </tr>
            </thead>
            <tbody>
              {rum.routes.map(({ route, summary: s }) => (
                <tr className='border-t border-line-soft' key={route}>
                  <th
                    scope='row'
                    className='break-all py-2 text-left font-normal'
                  >
                    {names[route] ?? route}
                  </th>
                  <td>{s.count}건</td>
                  <td>
                    {s.confidence === 'ok'
                      ? seconds(s.p75)
                      : s.confidence === 'low'
                        ? seconds(s.p75) + ' · 참고'
                        : '표본 부족'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </details>
  );
}
