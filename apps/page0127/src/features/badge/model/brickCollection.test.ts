import { describe, expect, it } from 'vitest';

import { createTestBook } from '@/entities/book/model/createTestBook';

import { getBadgeEvidence } from './badgeEvidence';
import { computeBadges } from './badges';
import { brickWorkOf } from './brickCollection';

const book = (
  title: string,
  author: string | null,
  page_count: number | null = 700,
  completed_date = '2026-10-25'
) =>
  createTestBook({
    title,
    author,
    page_count,
    completed_date,
    isbn: `${title}-${page_count}`,
  });

const badgeOf = (books: ReturnType<typeof book>[], id: string) =>
  computeBadges({ books, readingGoal: null, firstTasteAnalysisAt: null }).find(
    (b) => b.id === id
  )!;

describe('벽돌책 컬렉션 작품 판정', () => {
  it('판본 표기·띄어쓰기·옮긴이 표기가 달라도 같은 작품으로 본다', () => {
    expect(brickWorkOf(book('총 균 쇠 (양장)', '재레드 다이아몬드'))).toBe(
      'guns-germs-steel'
    );
    expect(
      brickWorkOf(book('모비딕', '허먼 멜빌 (지은이), 김석희 (옮긴이)'))
    ).toBe('moby-dick');
    expect(
      brickWorkOf(book('이기적 유전자 (50주년 기념판)', '리처드 도킨스'))
    ).toBe('selfish-gene');
  });

  it('나뉜 판본은 마지막 권(하, 대표 판본 권수)만 인정한다', () => {
    expect(brickWorkOf(book('죄와 벌 1', '표도르 도스토옙스키'))).toBeNull();
    expect(brickWorkOf(book('죄와 벌 2', '표도르 도스토옙스키'))).toBe(
      'crime-and-punishment'
    );
    expect(brickWorkOf(book('죄와 벌 - 상', '도스토예프스키'))).toBeNull();
    expect(brickWorkOf(book('죄와 벌 - 하', '도스토예프스키'))).toBe(
      'crime-and-punishment'
    );
    // 안나 카레니나는 3권짜리 — 2권으로는 아직 아니다
    expect(
      brickWorkOf(book('안나 카레니나 2 (무선)', '레프 톨스토이'))
    ).toBeNull();
    expect(brickWorkOf(book('안나 카레니나 3 (무선)', '레프 톨스토이'))).toBe(
      'anna-karenina'
    );
  });

  it('같은 제목의 축약본·그래픽판(300쪽 미만)과 다른 저자 책은 빼고, 쪽수 모름은 막지 않는다', () => {
    expect(brickWorkOf(book('모비 딕', '허먼 멜빌', 240))).toBeNull();
    expect(
      brickWorkOf(book('사피엔스 : 그래픽 히스토리 Vol.1', '유발 하라리', 248))
    ).toBeNull();
    expect(brickWorkOf(book('코스모스', '앤 드루얀'))).toBeNull();
    expect(brickWorkOf(book('코스모스', '칼 세이건', null))).toBe('cosmos');
  });
});

describe('벽돌책 컬렉션 뱃지', () => {
  it('작품 수로 단계를 세고, 같은 작품의 다른 판본은 한 칸이다', () => {
    const badge = badgeOf(
      [
        book('총 균 쇠', '재레드 다이아몬드', 784, '2026-01-01'),
        book('총 균 쇠 (양장)', '재레드 다이아몬드', 784, '2026-02-01'),
        book('코스모스', '칼 세이건', 719, '2026-03-01'),
        book('돈키호테 2', '미겔 데 세르반테스', 936, '2026-04-01'),
      ],
      'brick-collection'
    );
    expect(badge).toMatchObject({
      earned: true,
      level: 2,
      book: { title: '돈키호테 2' },
      progress: { current: 3, target: 5 },
    });
  });

  it('근거 목록에 채운 작품을 한 권씩 보여 준다', () => {
    const books = [
      book('죄와 벌 - 하', '도스토예프스키', 408),
      book('사피엔스', '유발 하라리', 648),
    ];
    const badge = badgeOf(books, 'brick-collection');
    expect(
      getBadgeEvidence(badge, { books, readingGoal: null })?.books.map(
        (b) => b.title
      )
    ).toEqual(['죄와 벌 - 하', '사피엔스']);
  });
});

describe('벽돌책 완독 기준', () => {
  it('600쪽 이상부터 받는다 — 508쪽 페스트는 아니다', () => {
    expect(badgeOf([book('페스트', '알베르 카뮈', 508)], 'brick').earned).toBe(
      false
    );
    expect(badgeOf([book('어떤 책', '누군가', 600)], 'brick').earned).toBe(
      true
    );
  });
});
