import { renderToStaticMarkup } from 'react-dom/server';

import { expect, it, vi } from 'vitest';

import { parseDateRange } from '@/shared/lib/admin/dateRange';

import { PeriodPicker } from './PeriodPicker';
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
it('기간 전환 전에는 로딩을 숨기고 기존 조건과 직접 이동 주소를 보존한다', () => {
  const range = parseDateRange(
    { range: '7d' },
    new Date('2026-12-15T05:00:00Z')
  );
  const html = renderToStaticMarkup(
    <PeriodPicker
      basePath='/admin/analytics'
      range={range}
      maxDate='2026-12-15'
      query={{ filter: 'new' }}
    />
  );
  expect(html).toContain('/admin/analytics?filter=new&amp;range=30d');
  expect(html).toContain('name="filter" value="new"');
  expect(html).toContain('method="get"');
  expect(html).toContain('aria-current="true"');
  expect(html).toContain('role="status"');
  expect(html).not.toContain('조회 중');
});
