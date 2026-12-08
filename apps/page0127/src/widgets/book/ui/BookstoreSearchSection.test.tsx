import { renderToStaticMarkup } from 'react-dom/server';

import { describe, expect, it } from 'vitest';

import { BookstoreSearchSection } from './BookstoreSearchSection';

describe('BookstoreSearchSection', () => {
  it('서점 결과가 오기 전에는 제목과 "찾는 중" 안내만 보여 준다(서버 렌더 기준)', () => {
    const html = renderToStaticMarkup(
      <BookstoreSearchSection query='부부' excludeIsbns={[]} />
    );
    expect(html).toContain('서점(yes24)에서 찾은 책');
    expect(html).toContain('서점에서 찾는 중');
    // 로딩 중에는 아직 "직접 등록하기"로 서두르지 않는다
    expect(html).not.toContain('직접 등록하기');
  });
});
