import { verifiedNarutoVolume } from './shelfDimensions';

type BookSeries = {
  // 출판사와 시리즈 이름을 함께 사용해 동명 시리즈의 판본을 분리한다.
  name: string;
  volume?: number;
};

// 출판사·도서 카탈로그에서 권 번호를 대조한 낱권의 ISBN-13.
// 민음사 https://minumsa.minumsa.com/book_series/world-literatures/
// 이방인 https://minumsa.minumsa.com/book/2488/
const minumWorldLiterature = new Map([
  ['9788937460029', 2], // 변신 이야기 2
  ['9788937460050', 5], // 동물농장
  ['9788937460104', 10], // 한국 단편 문학선 1
  ['9788937460449', 44], // 데미안
  ['9788937460586', 58], // 싯다르타
  ['9788937460753', 75], // 위대한 개츠비
  ['9788937460777', 77], // 1984
  ['9788937461033', 103], // 인간 실격
  ['9788937461798', 179], // 브람스를 좋아하세요...
  ['9788937443848', 266], // 이방인
  ['9788937462672', 267], // 페스트
  ['9788937462788', 278], // 노인과 바다
  ['9788937464386', 438], // 이반 일리치의 죽음
]);

// 열린책들 양장본. 모노 에디션과 전자책은 별도 ISBN으로 구분된다.
// https://www.aladin.co.kr/shop/wproduct.aspx?ItemId=46167334
const openBooksWorldLiterature = new Map([
  ['9788932909349', 21], // 그리스인 조르바
  ['9788932909707', 53], // 동물농장
  ['9788932911526', 152], // 도리언 그레이의 초상
  ['9788932912271', 227], // 데미안
]);

export function verifiedBookSeries(
  isbn: string | null | undefined
): BookSeries | undefined {
  const key = isbn?.replace(/[-\s]/g, '');
  if (!key) return undefined;

  const minum = minumWorldLiterature.get(key);
  if (minum !== undefined) {
    return { name: '민음사 세계문학전집', volume: minum };
  }

  const openBooks = openBooksWorldLiterature.get(key);
  if (openBooks !== undefined) {
    return { name: '열린책들 세계문학', volume: openBooks };
  }

  const naruto = verifiedNarutoVolume(key);
  if (naruto !== undefined) {
    return { name: '대원씨아이 나루토', volume: naruto };
  }
}
