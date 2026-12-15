import { pageLabel } from '@repo/quality/pages';

import { QualityHelp } from './QualityHelp';

import type { LostAudit, QualityRecord } from '@repo/quality/types';

const CATEGORY_LABEL: Record<LostAudit['category'], string> = {
  bestPractices: '권장사항',
  accessibility: '접근성',
  seo: 'SEO',
};

type Group = {
  audit: LostAudit; // 처음 나온 페이지의 원인을 대표로 쓴다
  expected: boolean;
  details: string[];
  pages: string[]; // '홈(모바일)' 처럼
};

/**
 * 모바일·데스크톱 전 페이지의 감점 감사를 "감사 하나 = 한 줄"로 묶는다.
 * 같은 감사가 8페이지에서 다 깎이면 사이트 전체 원인(공통 스크립트 등)이라는 신호다.
 */
export const groupLostAudits = (record: QualityRecord): Group[] => {
  const groups = new Map<string, Group>();
  const sets = [
    { label: '모바일', pages: record.pages },
    { label: '데스크톱', pages: record.desktopPages ?? [] },
  ];
  for (const set of sets) {
    for (const page of set.pages) {
      for (const audit of page.lostAudits ?? []) {
        const expected =
          page.name === 'login' &&
          audit.category === 'seo' &&
          audit.id === 'is-crawlable';
        const key = `${audit.category}:${audit.id}:${expected}`;
        const group = groups.get(key) ?? {
          audit,
          expected,
          pages: [],
          details: audit.items.filter(
            (item) => !item.trimStart().startsWith('{')
          ),
        };
        group.pages.push(`${pageLabel(page.name)}(${set.label})`);
        groups.set(key, group);
      }
    }
  }
  return [...groups.values()].sort(
    (a, b) =>
      Number(a.expected) - Number(b.expected) || b.audit.weight - a.audit.weight
  );
};

// 점수 깎인 이유 — 권장사항·접근성·SEO 점수가 왜 100이 아닌지. 2026-11-30 이후 측정부터 보인다.
export const LostAuditsPanel = ({ record }: { record: QualityRecord }) => {
  // 이 필드가 생기기 전 레코드면 "없음"이 아니라 "모름"이라 패널을 숨긴다
  const measured = [...record.pages, ...(record.desktopPages ?? [])].some(
    (p) => p.lostAudits !== undefined
  );
  if (!measured) return null;
  const groups = groupLostAudits(record);
  const pageCount = record.pages.length + (record.desktopPages?.length ?? 0);

  return (
    <section className='rounded-lg border border-line p-4'>
      <h2 className='mb-1 text-sm font-bold'>감점 항목</h2>
      {groups.length === 0 ? (
        <p className='text-sm text-text-subtle'>감점된 항목이 없어요.</p>
      ) : (
        <ul className='space-y-3'>
          {groups.map(({ audit, pages, expected, details }) =>
            expected ? (
              <li
                key='login-noindex'
                className='border-t border-line-soft py-2.5 text-sm'
              >
                <div className='flex items-center gap-1'>
                  <strong>로그인 검색 제외 · 의도한 설정</strong>
                  <QualityHelp label='로그인 검색 제외'>
                    로그인을 검색에서 제외하는 noindex 설정도 Lighthouse는 SEO
                    점수에서 감점합니다. 설정을 변경할 필요는 없습니다.
                  </QualityHelp>
                </div>
                <p className='mt-1 text-xs text-text-subtle'>
                  {pages.join(', ')}
                </p>
              </li>
            ) : (
              <li
                key={`${audit.category}:${audit.id}`}
                className='border-t border-line-soft py-2.5'
              >
                <div className='flex flex-wrap items-center gap-x-2 gap-y-1 text-sm'>
                  <span className='rounded bg-muted px-1.5 py-0.5 text-xs'>
                    {CATEGORY_LABEL[audit.category]} · 가중치{' '}
                    {Number(audit.weight.toFixed(2))}
                  </span>
                  <strong>
                    {audit.id === 'is-crawlable'
                      ? '검색 결과에 표시되지 않아요. 색인 설정을 확인하세요.'
                      : audit.title}
                  </strong>
                  <code className='text-xs text-text-subtle'>{audit.id}</code>
                </div>
                <div className='mt-1 text-xs text-text-subtle'>
                  {pages.length === pageCount
                    ? `전체 ${pageCount}개 측정 모두`
                    : pages.join(', ')}
                </div>
                {details.length > 0 && (
                  <ul className='mt-2 space-y-1'>
                    {details.map((item, i) => (
                      <li
                        key={i}
                        className='break-all rounded bg-muted px-2 py-1 font-mono text-xs'
                      >
                        {item}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            )
          )}
        </ul>
      )}
    </section>
  );
};
