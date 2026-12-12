import { describe, expect, it } from 'vitest';

import { adminPageName, adminPagePath } from './pageReference';

describe('admin page references', () => {
  it('keeps the site path and distinguishes public, auth and record pages', () => {
    expect(adminPagePath('https://page0127.com/books/all/?utm_source=x')).toBe(
      '/books/all'
    );
    expect(adminPageName('/books/all')).toBe('전체 책 둘러보기');
    expect(adminPagePath('/login')).toBe('/login');
    expect(adminPageName('/login')).toBe('로그인');
    expect(adminPageName('/heeju_lee')).toBe('heeju_lee님의 서재');
    expect(
      adminPageName('/heeju_lee/226507a1-d8c3-43bf-8c1e-b4f59db4ec21')
    ).toBe('heeju_lee님의 책 기록');
  });

  it.each([
    '(not set)',
    '//external.example',
    'https://page0127.com.external.example/',
    '/%2Fexternal.example',
    '/%5Cexternal.example',
    '/api/private',
    '/auth/callback?next=/',
  ])('leaves %s without a navigation target', (value) => {
    expect(adminPagePath(value)).toBeNull();
  });
});
