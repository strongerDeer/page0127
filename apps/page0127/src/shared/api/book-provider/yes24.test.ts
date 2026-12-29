import { afterEach, describe, expect, it, vi } from 'vitest';

import { mapToMainCategory } from '@/shared/lib/categoryMapper';

import { matchNumberedCatalogEdition } from './seriesEdition.mjs';
import {
  getYes24AddonLink,
  getYes24BookExtras,
  mapYes24Book,
  mapYes24ItemList,
  unwrapYes24Response,
  yes24Provider,
} from './yes24';

import type { Yes24Item } from '@/shared/types/yes24';

/** 2026-09-28 실호출 응답을 그대로 옮긴 것 (ISBN 9788936434120) */
const 소년이온다: Yes24Item = {
  itemId: 13137546,
  title: '소년이 온다',
  subTitle: '',
  author: '한강 저',
  publisher: '창비',
  goodsSortNm: '국내도서-소설/시/희곡',
  isbn10: '8936434128',
  isbn13: '9788936434120',
  publishDate: '20140519',
  link: 'https://www.yes24.com/product/goods/13137546',
  cover: 'https://image.yes24.com/goods/13137546/L',
  itemStatus: '판매중',
  pages: 216,
  height: 20,
  width: 153,
  length: 224,
  weight: 301,
  contentDetail: {
    bookIntroduction: '말라파르테 문학상, 만해문학상 수상작',
    bookSummary: null,
    tableOfContents: '1장 어린 새\r\n2장 검은 숨',
  },
};

/** 실호출에서 나온 세트 상품 — isbn13이 빈 문자열로 온다 */
const 세트상품: Yes24Item = {
  ...소년이온다,
  itemId: 134872831,
  title: '채식주의자 + 소년이 온다 세트',
  isbn10: '',
  isbn13: '',
};

describe('mapYes24Book', () => {
  it('keeps the confirmed series ID separate from the volume', () => {
    const series = [{ seriesId: 92102, seriesName: '새 시리즈' }];
    expect(
      mapYes24Book({ ...소년이온다, title: '새 시리즈 10권', series })?.series
    ).toEqual({ id: 92102, name: '새 시리즈', volume: 10 });
    expect(
      mapYes24Book({ ...소년이온다, title: '다른 제목 2', series })?.series
    ).toEqual({ id: 92102, name: '새 시리즈', volume: null });
    expect(
      mapYes24Book({ ...소년이온다, title: '새 시리즈 2권', series: [] })
        ?.series
    ).toBeNull();
  });

  it('reads a published series label but excludes mixed sets and ambiguous series', () => {
    const series = [{ seriesId: 92102, seriesName: '전집-046' }];
    expect(
      mapYes24Book({ ...소년이온다, title: '한 권', series })?.series
    ).toEqual({ id: 92102, name: '전집', volume: 46 });
    expect(
      mapYes24Book({ ...소년이온다, title: '전집 1~3권 세트', series })?.series
    ).toBeNull();
    expect(
      mapYes24Book({
        ...소년이온다,
        title: '한 권',
        series: [...series, { seriesId: 92103, seriesName: '별도 시리즈' }],
      })?.series
    ).toBeNull();
  });

  it.each([
    ['바다 탐정 12 [개정판]', '바다 탐정'],
    ['바다 탐정 (개정판) 제12권', '바다 탐정 (개정판)'],
    ['[재판] 바다 탐정 12권', '바다 탐정 [재판]'],
  ])(
    'reads the confirmed volume on %s without changing the ISBN',
    (title, seriesName) => {
      const book = mapYes24Book({
        ...소년이온다,
        title,
        series: [{ seriesId: 12500, seriesName }],
      });
      expect(book?.isbn).toBe(소년이온다.isbn13);
      expect(book?.series).toEqual({ id: 12500, name: seriesName, volume: 12 });
    }
  );

  it.each([
    ['바다 탐정 완전판 12', '바다 탐정'],
    ['바다 탐정 12~14 합본', '바다 탐정'],
    ['바다 탐정 12', '바다 탐정 애장판'],
    ['바다 탐정 12 [개정판]', '바다 탐정 - 2'],
  ])(
    'does not save conflicting or renumbered membership for %s',
    (title, seriesName) => {
      expect(
        mapYes24Book({
          ...소년이온다,
          title,
          series: [{ seriesId: 12500, seriesName }],
        })?.series
      ).toBeNull();
    }
  );

  it('preserves a complete edition when the provider gives it its own series', () => {
    expect(
      mapYes24Book({
        ...소년이온다,
        title: '바다 탐정 완전판 2',
        series: [{ seriesId: 12501, seriesName: '바다 탐정 완전판' }],
      })?.series
    ).toEqual({ id: 12501, name: '바다 탐정 완전판', volume: 2 });
  });

  it('matches an ISBN with missing membership only to the same verified work and volume', () => {
    const original = {
      title: '바다 탐정 12',
      author: '이윤정',
      series_name: '바다 탐정',
      series_publisher: '가람출판',
      series_volume: 12,
      series_provider_id: 12500,
    };
    const edition = {
      title: '바다 탐정 12 (개정판)',
      author: '이윤정',
      publisher: '가람출판',
    };
    expect(matchNumberedCatalogEdition(original, edition)).toEqual({
      id: 12500,
      name: '바다 탐정',
      volume: 12,
    });
    expect(
      matchNumberedCatalogEdition(original, {
        ...edition,
        title: '바다 탐정 13 개정판',
      })
    ).toBeNull();
    expect(
      matchNumberedCatalogEdition(original, { ...edition, author: '정우진' })
    ).toBeNull();
    expect(
      matchNumberedCatalogEdition(original, {
        ...edition,
        title: '바다 탐정 완전판 12',
      })
    ).toBeNull();
  });

  it('YES24 응답을 내부 형태로 옮긴다', () => {
    const book = mapYes24Book(소년이온다);

    expect(book).not.toBeNull();
    expect(book?.isbn).toBe('9788936434120');
    expect(book?.title).toBe('소년이 온다');
    expect(book?.author).toBe('한강 저');
    expect(book?.publisher).toBe('창비');
    expect(book?.page).toBe(216);
    expect(book?.source).toBe('yes24');
  });

  it('책 소개·목차의 HTML 태그를 지우고 순수 텍스트로 저장한다', () => {
    // 이 assertion 이 잠그는 버그(2026-11-30): YES24 가 보낸 `<b>…</b>` 를 그대로 저장해서
    // 책 소개 화면에 태그가 글자로 보였다 (『100일 습관 노트』).
    const book = mapYes24Book({
      ...소년이온다,
      contentDetail: {
        bookIntroduction:
          '<b>“매일 조금씩, 그런 내가 된다”</b><br>본문 &amp; 소개',
        bookSummary: null,
        tableOfContents: '<b>1장</b> 어린 새<br/>2장 검은 숨',
      },
    });

    expect(book?.description).toBe(
      '“매일 조금씩, 그런 내가 된다”\n본문 & 소개'
    );
    expect(book?.toc).toBe('1장 어린 새\n2장 검은 숨');
  });

  it('출간일을 저장 형식으로 정규화한다', () => {
    expect(mapYes24Book(소년이온다)?.pubDate).toBe('2014-05-19');
  });

  it('부제를 제목과 합치지 않고 따로 둔다', () => {
    const book = mapYes24Book({
      ...소년이온다,
      title: '소년이 온다',
      subTitle: '출간 10주년 기념 특별한정판',
    });

    expect(book?.title).toBe('소년이 온다');
    expect(book?.subTitle).toBe('출간 10주년 기념 특별한정판');
  });

  it('부제가 빈 문자열이면 null로 눕힌다', () => {
    // 이 assertion 이 잠그는 버그: 부제는 대부분 빈 문자열로 온다. 그대로 두면
    // 화면이 둘째 줄에 빈 줄을 그려서 카드마다 높이가 들쭉날쭉해진다.
    expect(mapYes24Book({ ...소년이온다, subTitle: '' })?.subTitle).toBeNull();
    expect(
      mapYes24Book({ ...소년이온다, subTitle: '  ' })?.subTitle
    ).toBeNull();
    expect(
      mapYes24Book({ ...소년이온다, subTitle: undefined })?.subTitle
    ).toBeNull();
  });

  it('상품번호를 문자열로 보관한다', () => {
    // 이 assertion 이 잠그는 것: 응답은 숫자(13137546)로 오는데 이미지 URL 조립과
    // DB 컬럼(text)은 문자열을 쓴다. 숫자인 채로 흘리면 URL이 조용히 깨진다.
    expect(mapYes24Book(소년이온다)?.providerItemId).toBe('13137546');
  });

  it('상품번호로 표지·책등·뒷표지 주소를 만든다', () => {
    const book = mapYes24Book(소년이온다);

    expect(book?.coverImage).toBe('https://image.yes24.com/goods/13137546/XL');
    expect(book?.spineImage).toBe(
      'https://image.yes24.com/goods/13137546/SIDE/XL'
    );
    expect(book?.backImage).toBe(
      'https://image.yes24.com/goods/13137546/BACK/XL'
    );
  });

  it('표지는 응답의 cover(L)를 그대로 쓰지 않고 XL로 올린다', () => {
    // 응답은 .../L 로 온다. 우리 Storage에 옮길 원본이라 가장 큰 걸 받는다.
    expect(소년이온다.cover).toContain('/L');
    expect(mapYes24Book(소년이온다)?.coverImage).toContain('/XL');
  });

  it('목차와 책소개를 가져온다', () => {
    // 문서상 목차는 별도 API인데 실제로는 검색·상세 응답에 같이 온다 → 호출 절반.
    const book = mapYes24Book(소년이온다);
    // 정제하면서 CRLF 는 LF 로 맞춘다 (htmlToPlainText)
    expect(book?.toc).toBe('1장 어린 새\n2장 검은 숨');
    expect(book?.description).toBe('말라파르테 문학상, 만해문학상 수상작');
  });

  it('세트 상품처럼 ISBN13이 없으면 버린다', () => {
    // 이 assertion 이 잠그는 버그: global_books.isbn 은 UNIQUE 키다. 빈 ISBN 을
    // 그대로 넣으면 ISBN 없는 상품들이 전부 같은 행으로 뭉개져 서로를 덮어쓴다.
    expect(mapYes24Book(세트상품)).toBeNull();
    expect(mapYes24Book({ ...소년이온다, isbn13: '   ' })).toBeNull();
  });

  it('잡지와 자리표시자 ISBN도 버린다', () => {
    // 잡지는 같은 ISSN 이 여러 호에 붙어 서로를 덮어쓴다. 자리표시자
    // '9999999999999' 는 YES24 상품에 실제로 박혀 있어서, 없는 ISBN 을
    // 조회하면 엉뚱한 성인 만화가 걸려 나온다(2026-09-28 실측).
    expect(mapYes24Book({ ...소년이온다, isbn13: '9771739361205' })).toBeNull();
    expect(mapYes24Book({ ...소년이온다, isbn13: '9999999999999' })).toBeNull();
  });

  it('책 실물 치수를 옮긴다 — height가 두께다', () => {
    // 이 assertion 이 잠그는 버그: YES24 는 `height` 가 **두께**(20mm)이고
    // 판형 세로는 `length`(224mm)다. 이름만 보고 height→height 로 옮기면
    // 책장 UI가 모든 책을 20cm 두께로 그린다.
    const dimensions = mapYes24Book(소년이온다)?.dimensions;

    expect(dimensions?.width).toBe(153); // 판형 가로
    expect(dimensions?.height).toBe(224); // 판형 세로 (YES24 length)
    expect(dimensions?.thickness).toBe(20); // 책등 두께 (YES24 height)
  });

  it('치수가 하나도 없으면 null이다', () => {
    const { width: _w, length: _l, height: _h, ...검색응답 } = 소년이온다;
    expect(mapYes24Book(검색응답 as Yes24Item)?.dimensions).toBeNull();
  });

  it('치수 0은 "없음"으로 눕힌다', () => {
    // 이 assertion 이 잠그는 버그: YES24 는 치수를 등록하지 않은 상품에 0 을 준다
    // (2026-09-28 실측, ISBN 9791162243664). 0 을 그대로 저장하면 책장이 그 책을
    // 두께 0mm 로 그려 선 하나로 사라진다 — 값이 없을 때의 기본 두께와 구분되지 않는다.
    const book = mapYes24Book({
      ...소년이온다,
      width: 0,
      length: 0,
      height: 0,
    });
    expect(book?.dimensions).toBeNull();

    const partial = mapYes24Book({ ...소년이온다, height: 0 });
    expect(partial?.dimensions?.thickness).toBeNull();
    expect(partial?.dimensions?.width).toBe(153);
  });

  it('상세 조회가 아니면 쪽수가 없어도 터지지 않는다', () => {
    const { pages: _pages, ...검색응답 } = 소년이온다;
    expect(mapYes24Book(검색응답 as Yes24Item)?.page).toBeNull();
  });

  it('contentDetail이 통째로 없어도 터지지 않는다', () => {
    const book = mapYes24Book({ ...소년이온다, contentDetail: null });
    expect(book?.toc).toBeNull();
    expect(book?.description).toBe('');
  });

  it('link가 비면 상품번호로 출처 링크를 만든다', () => {
    // 출처 링크 제공은 YES24 이용약관상 의무라 비워 두면 안 된다.
    expect(mapYes24Book({ ...소년이온다, link: '' })?.providerLink).toBe(
      'https://www.yes24.com/product/goods/13137546'
    );
  });
});

describe('YES24 분류를 기존 대분류로 옮길 수 있다', () => {
  it('구분자가 달라도 categoryMapper가 그대로 알아본다', () => {
    // 알라딘은 `국내도서>소설/시/희곡>한국소설`, YES24는 `국내도서-소설/시/희곡`.
    // mapToMainCategory 가 includes() 기반이라 구분자에 의존하지 않는다 —
    // 이 테스트가 통과하는 한 categoryMapper 는 손댈 필요가 없다.
    const book = mapYes24Book(소년이온다);
    expect(mapToMainCategory(book?.category ?? null)).toBe('소설/시/희곡');
  });

  it('다른 분류도 알라딘과 같은 대분류로 떨어진다', () => {
    expect(mapToMainCategory('국내도서-경제경영')).toBe('경제/경영');
    expect(mapToMainCategory('국내도서-컴퓨터/IT')).toBe('과학/IT');
    expect(mapToMainCategory('국내도서-에세이')).toBe('에세이');
  });
});

describe('mapYes24ItemList', () => {
  it('ISBN 없는 항목을 걸러내고 나머지를 옮긴다', () => {
    const result = mapYes24ItemList({
      items: [소년이온다, 세트상품],
      currentPage: 1,
      pageSize: 2,
      totalCount: 15,
    });

    expect(result.items).toHaveLength(1);
    // 걸러낸 뒤에도 totalCount 는 공급자가 말한 값 그대로다 — 페이지네이션이 이 값을 쓴다
    expect(result.totalResults).toBe(15);
    expect(result.page).toBe(1);
  });

  it('한 페이지 안에 같은 ISBN 이 두 번 오면 하나만 남긴다', () => {
    // YES24 실응답에서 관찰(2026-11-20): 같은 상품이 한 페이지에 두 번 담겨 옴
    const result = mapYes24ItemList({
      items: [소년이온다, 세트상품, { ...소년이온다 }],
      currentPage: 1,
      pageSize: 3,
      totalCount: 3,
    });

    expect(result.items.map((book) => book.isbn)).toEqual(['9788936434120']);
  });

  it('결과가 없어도 터지지 않는다', () => {
    const result = mapYes24ItemList({
      items: [],
      currentPage: 1,
      pageSize: 10,
      totalCount: 0,
    });

    expect(result.items).toEqual([]);
    expect(result.totalResults).toBe(0);
  });
});

describe('unwrapYes24Response', () => {
  it('성공이면 data를 꺼낸다', () => {
    expect(
      unwrapYes24Response({
        success: true,
        message: '성공',
        data: { ok: 1 },
        errorCode: null,
      })
    ).toEqual({ ok: 1 });
  });

  it('success가 false면 던진다', () => {
    // 이 assertion 이 잠그는 버그: YES24는 키가 만료돼도 HTTP 200에
    // success:false 로 답할 수 있다. 상태코드만 보고 넘기면 화면에는
    // "검색 결과 없음"이 뜨고 로그에는 아무것도 안 남는다.
    expect(() =>
      unwrapYes24Response({
        success: false,
        message: '인증 실패',
        data: null,
        errorCode: 'E401',
      })
    ).toThrow('인증 실패');
  });

  it('성공이라 해도 data가 없으면 던진다', () => {
    expect(() =>
      unwrapYes24Response({
        success: true,
        message: '성공',
        data: null,
        errorCode: null,
      })
    ).toThrow();
  });
});

describe('yes24Provider.search', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('결과 0건의 404 는 빈 목록 — 장애로 알리지 않는다(취향 분석 추천 책 검색)', async () => {
    vi.stubEnv('YES24_API_KEY', 'test-key');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('', { status: 404 }))
    );
    expect(await yes24Provider.search('없는 책', { page: 2 })).toEqual({
      items: [],
      totalResults: 0,
      page: 2,
    });
  });

  it('500 은 그대로 던진다 — 진짜 장애는 알림이 가야 한다', async () => {
    vi.stubEnv('YES24_API_KEY', 'test-key');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('', { status: 500 }))
    );
    await expect(yes24Provider.search('소년이 온다')).rejects.toThrow(
      'YES24 API 오류: 500'
    );
  });
});

describe('getYes24BookExtras', () => {
  const lookup = { isbn: 소년이온다.isbn13, providerItemId: '13137546' };

  const stubDetail = (items: Yes24Item[]) => {
    vi.stubEnv('YES24_API_KEY', 'test-key');
    const fetchDetail = vi
      .fn()
      .mockResolvedValue(Response.json({ success: true, data: { items } }));
    vi.stubGlobal('fetch', fetchDetail);
    return fetchDetail;
  };

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it('같은 판본의 10점 평점과 목차를 상세 요청 한 번으로 받는다', async () => {
    const fetchDetail = stubDetail([
      { ...소년이온다, itemId: 111, starScore: 8.0 },
      { ...소년이온다, starScore: 9.4 },
    ]);
    await expect(getYes24BookExtras(lookup)).resolves.toEqual({
      rating: { score: 9.4, href: 소년이온다.link },
      toc: '1장 어린 새\n2장 검은 숨',
    });
    expect(fetchDetail).toHaveBeenCalledTimes(1);
    expect(fetchDetail.mock.calls[0][0]).toContain('detail=Y');
  });

  it('평점이 없어도 목차를 보여준다', async () => {
    stubDetail([{ ...소년이온다, starScore: 0 }]);
    await expect(getYes24BookExtras(lookup)).resolves.toEqual({
      rating: null,
      toc: '1장 어린 새\n2장 검은 숨',
    });
  });

  it('ISBN 또는 상품번호가 다른 판본을 사용하지 않는다', async () => {
    stubDetail([
      { ...소년이온다, itemId: 111, starScore: 9.4 },
      { ...소년이온다, isbn13: '9791130646381', starScore: 9.4 },
    ]);
    await expect(getYes24BookExtras(lookup)).resolves.toEqual({
      rating: null,
      toc: null,
    });
  });
});

describe('getYes24AddonLink', () => {
  const book = { isbn: '9788936434120', providerItemId: '13137546' };
  const addOnLink = 'https://apis.yes24.com/a/example-key/goods/13137546';

  const mockDetail = (items: Yes24Item[]) => {
    const response = Response.json({ success: true, data: { items } });
    const fetch = vi.fn().mockResolvedValue(response);
    vi.stubGlobal('fetch', fetch);
    vi.stubEnv('YES24_API_KEY', 'test-key');
    return fetch;
  };

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('유효하지 않은 ISBN이면 예스24에 요청하지 않는다', async () => {
    const fetch = mockDetail([]);
    expect(await getYes24AddonLink({ ...book, isbn: '999' })).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('같은 ISBN과 상품번호로 확인한 제휴 링크만 쓴다', async () => {
    const fetch = mockDetail([
      { ...소년이온다, itemId: 111, addOnLink },
      { ...소년이온다, addOnLink },
    ]);
    expect(await getYes24AddonLink(book)).toBe(addOnLink);
    expect(fetch).toHaveBeenCalledWith(
      'https://apis.yes24.com/v1/goods/itemDetail?searchType=ISBN13&query=9788936434120',
      expect.objectContaining({ next: { revalidate: 3600 } })
    );
  });

  it.each([
    '',
    'https://www.yes24.com/product/goods/13137546',
    'https://apis.yes24.com.example.com/a/example-key/goods/13137546',
    'https://apis.yes24.com/a/example-key/goods/111',
  ])('유효한 제휴 링크가 없으면 null을 반환한다 (%s)', async (url) => {
    mockDetail([{ ...소년이온다, addOnLink: url }]);
    expect(await getYes24AddonLink(book)).toBeNull();
  });

  it('예스24가 실패해도 페이지에 오류를 전파하지 않는다', async () => {
    const fetch = mockDetail([]);
    fetch.mockRejectedValue(new Error('timeout'));
    expect(await getYes24AddonLink(book)).toBeNull();
  });
});
