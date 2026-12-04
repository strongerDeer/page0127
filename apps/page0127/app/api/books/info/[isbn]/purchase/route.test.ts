import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getYes24AddonLink } from '@/shared/api/book-provider/yes24';

import { GET } from './route';

vi.mock('@/shared/api/book-provider/yes24', () => ({
  getYes24AddonLink: vi.fn(),
}));

const isbn = '9788998441012';
const endpoint = 'https://page0127.com/api/books/info';
const context = (isbn: string) => ({ params: Promise.resolve({ isbn }) });

beforeEach(() => {
  vi.mocked(getYes24AddonLink).mockReset().mockResolvedValue(null);
});

describe('YES24 purchase redirect', () => {
  it('예스24가 제휴 링크를 제공하면 그 링크로 보낸다', async () => {
    const affiliate = 'https://apis.yes24.com/a/test/goods/8759796';
    vi.mocked(getYes24AddonLink).mockResolvedValue(affiliate);

    const response = await GET(
      new Request(`${endpoint}/${isbn}/purchase?itemId=8759796`),
      context(isbn)
    );

    expect(getYes24AddonLink).toHaveBeenCalledWith({
      isbn,
      providerItemId: '8759796',
    });
    expect(response.status).toBe(302);
    expect(response.headers.get('location')).toBe(affiliate);
    expect(response.headers.get('cache-control')).toBe('no-store');
  });

  it('제휴 링크가 없으면 예스24 상품 상세로 보낸다', async () => {
    const response = await GET(
      new Request(`${endpoint}/${isbn}/purchase?itemId=8759796`),
      context(isbn)
    );
    expect(response.headers.get('location')).toBe(
      'https://www.yes24.com/product/goods/8759796'
    );
  });

  it('상품번호가 없으면 ISBN으로 검색하고 임의 도메인으로 보내지 않는다', async () => {
    const response = await GET(
      new Request(`${endpoint}/${isbn}/purchase?itemId=https://example.com`),
      context(isbn)
    );
    expect(getYes24AddonLink).toHaveBeenCalledWith({
      isbn,
      providerItemId: null,
    });
    expect(response.headers.get('location')).toBe(
      `https://www.yes24.com/product/search?query=${isbn}`
    );
  });

  it('유효하지 않은 ISBN은 서점에 요청하지 않고 404를 반환한다', async () => {
    const response = await GET(
      new Request(`${endpoint}/999/purchase`),
      context('999')
    );
    expect(response.status).toBe(404);
    expect(getYes24AddonLink).not.toHaveBeenCalled();
  });
});
