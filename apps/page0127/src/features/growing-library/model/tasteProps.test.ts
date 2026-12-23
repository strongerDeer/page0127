import { describe, expect, it } from 'vitest';

import {
  nextTaste,
  tasteCounts,
  tasteEvidenceBooks,
  tasteOf,
  unlockedTastes,
} from './tasteProps';

describe('취향 소품', () => {
  it('분류 경로의 가장 좁은 칸부터 본다 — 소설/시/희곡>한국시 는 시', () => {
    expect(tasteOf('국내도서>소설/시/희곡>한국시')).toBe('flowers');
    expect(tasteOf('국내도서>소설/시/희곡>한국소설')).toBe('candle');
    expect(tasteOf('국내도서>소설/시/희곡>과학소설(SF)')).toBe('candle');
    expect(tasteOf('국내도서-시')).toBe('flowers');
    expect(tasteOf('국내도서>에세이>한국에세이')).toBe('frame');
    expect(tasteOf('국내도서>여행>국내여행')).toBe('travel-map');
    expect(tasteOf('국내도서>과학>물리학')).toBe('science-globe');
    expect(tasteOf('국내도서>자연과학>물리')).toBe('science-globe');
    expect(tasteOf('국내도서>컴퓨터/IT>컴퓨터과학')).toBe('flask');
    expect(tasteOf('국내도서>사회과학')).not.toBe('science-globe');
    expect(tasteOf('국내도서>경제경영>재테크/투자')).toBe('trophy');
    expect(tasteOf('국내도서>인문학>철학')).toBe('hourglass');
    expect(tasteOf(null)).toBeNull();
    expect(tasteOf('국내도서>어린이')).toBeNull();
  });

  it('세 번째 완독 순서를 유지하며 이후 권수가 역전되어도 바뀌지 않는다', () => {
    const books = [
      ...Array(3).fill({ category: '국내도서>여행>해외여행' }),
      ...Array(5).fill({ category: '국내도서>소설/시/희곡>한국소설' }),
      ...Array(2).fill({ category: '국내도서>과학>생물학' }),
    ];
    expect(unlockedTastes(books).map((taste) => taste.id)).toEqual([
      'travel-map',
      'candle',
    ]);
    expect(nextTaste(books)).toEqual({
      id: 'science-globe',
      count: 2,
      left: 1,
    });
  });

  it('같은 미술책에서 열린 두 보상은 같은 완독 기록에 연결된다', () => {
    const books = [1, 2, 3, 4].map((i) => ({ id: String(i), category: '미술', is_public: true }));
    expect(unlockedTastes(books)).toEqual([
      { id: 'brushes', count: 4, earnedBookId: '3' },
      { id: 'plaster-bust', count: 4, earnedBookId: '3' },
    ]);
  });

  it('공개한 과학책만으로 세 권이 될 때 지구본과 관련 책을 함께 보여준다', () => {
    const earth = { id: 'earth', category: '과학>지구과학', detail: {} };
    const biology = { id: 'biology', category: '자연과학>생물학', detail: {} };
    const physics = { id: 'physics', category: '과학>물리학', detail: {} };
    const masked = { id: 'masked', category: null, detail: null };
    const travel = { id: 'travel', category: '여행>해외여행', detail: {} };

    expect(
      tasteEvidenceBooks([earth, biology, masked, travel], 'science-globe')
    ).toEqual([]);
    expect(
      tasteEvidenceBooks(
        [earth, biology, physics, masked, travel],
        'science-globe'
      )
    ).toEqual([earth, biology, physics]);
  });

  it('개발 분류만 노트북의 근거가 되고 일반 IT 도서는 기존 분류에 남는다', () => {
    const web = { category: '컴퓨터/IT>웹 개발', detail: {} };
    const code = {
      category: '컴퓨터/IT>프로그래밍 언어>자바스크립트',
      detail: {},
    };
    const data = { category: '컴퓨터/IT>데이터베이스', detail: {} };
    const office = { category: '컴퓨터/IT>오피스/엑셀', detail: {} };

    expect(tasteOf(office.category)).toBe('flask');
    expect(
      tasteEvidenceBooks([web, code, office], 'development-laptop')
    ).toEqual([]);
    expect(
      tasteEvidenceBooks([web, code, data, office], 'development-laptop')
    ).toEqual([web, code, data]);
  });

  it('지도에 필요한 세 권과 관련 책 목록을 같은 여행 기록에서 계산한다', () => {
    const trip = { category: '국내도서>여행>국내여행', detail: {} };
    const foreignTrip = { category: '국내도서>여행>유럽', detail: {} };
    const routeGuide = { category: '국내도서>여행>걷기', detail: {} };
    const hiddenTrip = { category: '국내도서>여행', detail: null };
    const astronomy = { category: '국내도서>과학>천문학', detail: {} };

    expect(
      tasteEvidenceBooks(
        [trip, foreignTrip, hiddenTrip, astronomy],
        'travel-map'
      )
    ).toEqual([]);
    expect(
      tasteEvidenceBooks(
        [trip, foreignTrip, routeGuide, hiddenTrip, astronomy],
        'travel-map'
      )
    ).toEqual([trip, foreignTrip, routeGuide]);
  });

  it('세부 주제를 분류 경로에서 찾고 기존 여행·과학 소품의 근거와 섞지 않는다', () => {
    const postcard = { category: '에세이>여행 에세이', detail: {} };
    const travelogue = { category: '여행>기행문>국내', detail: {} };
    const essay = { category: '에세이>여행>지역별', detail: {} };
    const guide = { category: '여행>국내여행', detail: {} };
    const masked = { category: '에세이>여행 에세이', detail: null };
    expect(
      tasteEvidenceBooks(
        [postcard, travelogue, guide, masked],
        'travel-postcards'
      )
    ).toEqual([]);
    expect(
      tasteEvidenceBooks(
        [postcard, travelogue, guide, essay, masked],
        'travel-postcards'
      )
    ).toEqual([postcard, travelogue, essay]);
    expect(
      tasteEvidenceBooks(
        [postcard, travelogue, guide, essay, masked],
        'travel-map'
      )
    ).toEqual([]);
    expect(tasteOf('과학>천문학>교양')).toBe('astronomy-telescope');
    expect(tasteOf('과학>별자리')).toBe('astronomy-telescope');
    expect(tasteOf('과학>지구과학')).toBe('science-globe');
    expect(tasteOf('과학>생물학>식물학')).toBe('plants-pot');
    expect(tasteOf('취미>정원 가꾸기')).toBe('plants-pot');
    expect(tasteOf('과학>동식물')).toBe('science-globe');
  });

  it('석고상은 공개 미술 책 세 권으로 열고 기존 붓꽂이 집계는 보존한다', () => {
    const art = ['예술/대중문화>미술사', '국내도서-조각', '예술>미술관>전시 도록'].map((category) => ({
      category, detail: {}, is_public: true,
    }));
    const unrelated = ['예술/대중문화', '예술>음악', '미술>사진', '어린이', '건강/취미', '만화', '라이트 노벨']
      .map((category) => ({ category, detail: {}, is_public: true }));
    const privateArt = { ...art[0], is_public: false };

    expect(tasteEvidenceBooks([...art.slice(0, 2), privateArt, ...unrelated], 'plaster-bust')).toEqual([]);
    expect(tasteEvidenceBooks([...art, privateArt, ...unrelated], 'plaster-bust')).toEqual(art);
    expect(tasteCounts([...art, privateArt, ...unrelated])).toEqual([
      { id: 'brushes', count: 6 },
      { id: 'plaster-bust', count: 3 },
    ]);
  });

  it('고양이 주제가 확인된 완독 한 권부터 창가 방문의 근거로 삼는다', () => {
    const byTitle = {
      title: '고양이가 앉은 창가',
      category: '소설',
      detail: {},
    };
    const byCategory = {
      title: '함께 사는 법',
      category: '반려동물>고양이',
      detail: {},
    };
    const privateCat = { ...byTitle, title: '비공개 고양이 책', detail: null };
    const incidentalReview = {
      title: '낯선 도시를 걷는 저녁',
      category: '여행',
      detail: { review: '산책 중 고양이를 만났다.' },
    };

    expect(
      tasteEvidenceBooks([privateCat, incidentalReview], 'cat-visit')
    ).toEqual([]);
    expect(tasteEvidenceBooks([byTitle], 'cat-visit')).toEqual([byTitle]);
    expect(
      tasteEvidenceBooks(
        [byTitle, privateCat, byCategory, incidentalReview],
        'cat-visit'
      )
    ).toEqual([byTitle, byCategory]);
    expect(tasteOf(byTitle.category)).toBe('candle');
  });
});
