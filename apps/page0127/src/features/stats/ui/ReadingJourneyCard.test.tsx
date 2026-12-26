import { renderToStaticMarkup } from 'react-dom/server';

import { describe, expect, it } from 'vitest';

import { calculateOverallStats } from '@/entities/book/api/getOverallStats';
import { createTestBook } from '@/entities/book/model/createTestBook';

import { ReadingJourneyCard } from './ReadingJourneyCard';

describe('ReadingJourneyCard', () => {
  it('shows masked completions without displaying a fake first completion date', () => {
    const { journey } = calculateOverallStats([]);
    const markup = renderToStaticMarkup(
      <ReadingJourneyCard data={journey} completedTotal={4} />
    );

    expect(markup).toMatch(/>4<span[^>]*>권/);
    expect(markup).toContain('비공개 완독 포함');
    expect(markup).not.toContain('첫 완독부터');
    expect(markup).not.toContain('기록 시작 전');
  });

  it('keeps the detailed metrics based on the supplied readings', () => {
    const book = createTestBook({ page_count: 240, is_public: false });
    const { journey } = calculateOverallStats([book]);
    const markup = renderToStaticMarkup(<ReadingJourneyCard data={journey} />);

    expect(markup).toMatch(/>1<span[^>]*>권/);
    expect(markup).toMatch(/>240<span[^>]*>쪽/);
  });
});
