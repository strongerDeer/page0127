import { describe, expect, it } from 'vitest';

import { APP } from './config.ts';
import { PAGE_LABELS, pageLabel } from './pages.ts';

describe('PAGE_LABELS', () => {
  // config 에 페이지를 더하고 이름을 빠뜨리면 어드민 표에 영문 키가 다시 보인다
  it('측정하는 모든 페이지에 한글 이름이 있다', () => {
    const missing = APP.pages
      .map((p) => p.name)
      .filter((name) => !PAGE_LABELS[name]);
    expect(missing).toEqual([]);
  });

  it('표에 없는 키는 키를 그대로 돌려준다', () => {
    expect(pageLabel('library')).toBe('전체 도서');
    expect(pageLabel('about')).toBe('about');
  });
});
