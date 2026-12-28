import { isValidIsbn13 } from '@/shared/lib/isbn';

import { verifiedNarutoVolume } from './shelfDimensions';

type BookSeries = {
  // 출판사와 시리즈 이름을 함께 사용해 동명 시리즈의 판본을 분리한다.
  name: string;
  volume?: number;
};

// 민음사 공식 전집 목록과 낱권 서지에서 ISBN의 세 자리 도서 번호가
// 전집 번호와 일치하는 구간을 확인했다. 건너뛴 번호에 이 규칙을 적용하지 않는다.
// https://minumsa.minumsa.com/book_series/world-literatures/
const MINUM_ISBN_PREFIX = '978893746';
const minumVolumeRanges = [
  [1, 29],
  [31, 41],
  [43, 88],
  [91, 169],
  [171, 377],
  [379, 476],
  [478, 481],
  [484, 494],
  [496, 502],
  [504, 506],
  [511, 511],
] as const;

// 전집 번호와 ISBN의 도서 번호가 다른 판본. 세트 ISBN은 제외한다.
const minumVolumeExceptions = new Map([
  ['9788937426926', 30],
  ['9788937425370', 42],
  ['9788937443664', 89],
  ['9788937443671', 90],
  ['9788937433832', 170],
  ['9788937443848', 266],
]);

function minumVolume(isbn: string) {
  const exception = minumVolumeExceptions.get(isbn);
  if (exception !== undefined) return exception;

  if (!isbn.startsWith(MINUM_ISBN_PREFIX) || !isValidIsbn13(isbn)) return;

  const volume = Number(isbn.slice(MINUM_ISBN_PREFIX.length, -1));
  if (
    minumVolumeRanges.some(([start, end]) => start <= volume && volume <= end)
  ) {
    return volume;
  }
}

// 열린책들 양장본. 모노 에디션과 전자책은 별도 ISBN으로 구분된다.
// https://www.aladin.co.kr/shop/wproduct.aspx?ItemId=46167334
const openBooksWorldLiterature = new Map([
  ['9788932909349', 21], // 그리스인 조르바
  ['9788932909707', 53], // 동물농장
  ['9788932911526', 152], // 도리언 그레이의 초상
  ['9788932912271', 227], // 데미안
]);

// 예스24 시리즈의 종이책 낱권에서 ISBN을 확인했다. 1–49권은 기존 판형 목록을 사용한다.
// https://www.yes24.com/Product/Goods/61828635
const laterNarutoVolumes = new Map([
  ['9791168944770', 50],
  ['9791168944787', 51],
  ['9791168941090', 52],
  ['9791168944794', 53],
  ['9791168941106', 54],
  ['9791168941762', 55],
  ['9791168944800', 56],
  ['9791136298232', 57],
  ['9791168944817', 58],
  ['9791168941113', 59],
  ['9791168944824', 60],
  ['9791168941120', 61],
  ['9791168944831', 62],
  ['9791136299512', 63],
  ['9791168944848', 64],
  ['9791168944855', 65],
  ['9791156251019', 66],
  ['9791168944862', 66],
  ['9791136299369', 67],
  ['9791168944879', 68],
  ['9791168944886', 69],
  ['9791157542000', 70],
  ['9791168944909', 71],
  ['9791168944916', 72],
]);

// 위키북스 공식 UX 디자인 시리즈의 종이책 ISBN과 각 도서에 표기된 시리즈 번호.
// https://wikibook.co.kr/series/ux-design/
const wikibookUxVolumes = new Map([
  ['9788992939553', 1],
  ['9788992939669', 4],
  ['9788992939904', 5],
  ['9788992939980', 6],
  ['9788998139094', 8],
  ['9788998139278', 9],
  ['9788998139285', 10],
  ['9788998139223', 11],
  ['9788998139353', 12],
  ['9788998139476', 13],
  ['9788998139599', 14],
  ['9788998139612', 15],
  ['9791158390488', 16],
  ['9791158391096', 17],
  ['9791158392048', 18],
  ['9791158392093', 19],
  ['9791158392765', 20],
  ['9791158393328', 21],
  ['9791158393809', 22],
  ['9791158394004', 23],
  ['9791158394554', 24],
  ['9791158395537', 25],
  ['9791158395957', 26],
  ['9791158396381', 27],
  ['9791158396374', 28],
]);

// 정식 권 번호 없이 총서로 분류된 인사이트 종이책 ISBN.
// https://www.aladin.co.kr/shop/common/wseriesitem.aspx?SRID=18070
// https://www.yes24.com/product/category/series/001?SeriesNumber=122701
const insightUxIsbns = new Set([
  '9788966260027',
  '9788966260034',
  '9788966260188',
  '9788966260195',
  '9788966260782',
  '9788966260829',
  '9788966261192',
  '9788966261215',
  '9788966262298',
  '9788966262991',
  '9788991268456',
  '9788991268524',
  '9788991268616',
  '9788991268678',
  '9788991268753',
  '9788991268791',
]);

export function verifiedBookSeries(
  isbn: string | null | undefined
): BookSeries | undefined {
  const key = isbn?.replace(/[-\s]/g, '');
  if (!key) return undefined;

  const minum = minumVolume(key);
  if (minum !== undefined) {
    return { name: '민음사 세계문학전집', volume: minum };
  }

  const openBooks = openBooksWorldLiterature.get(key);
  if (openBooks !== undefined) {
    return { name: '열린책들 세계문학', volume: openBooks };
  }

  const naruto = verifiedNarutoVolume(key) ?? laterNarutoVolumes.get(key);
  if (naruto !== undefined) {
    return { name: '대원씨아이 나루토', volume: naruto };
  }

  const wikiUx = wikibookUxVolumes.get(key);
  if (wikiUx !== undefined) {
    return { name: '위키북스 UX 시리즈', volume: wikiUx };
  }

  if (insightUxIsbns.has(key)) {
    return { name: '인사이트 UX insight 시리즈' };
  }
}
