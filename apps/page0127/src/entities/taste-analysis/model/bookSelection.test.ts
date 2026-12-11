import { describe, expect, it } from 'vitest';

import { selectBooksBySeries } from './bookSelection';

type Candidate = Parameters<typeof selectBooksBySeries>[0][number];

const candidate = (
  id: string,
  title: string,
  extra: Partial<Candidate> = {}
): Candidate => ({
  id,
  title,
  author: `저자-${title.replace(/\s*\d+$/, '')}`,
  is_life_book: false,
  rating: 3,
  ...extra,
});

/** 최근 순으로 이미 정렬된 목록을 가정한다 */
describe('selectBooksBySeries', () => {
  it('같은 시리즈는 가장 최근 권 하나로 줄이고 권수를 남긴다', () => {
    const list = [
      candidate('n3', '나루토 3'),
      candidate('x', '모순'),
      candidate('n2', '나루토 2'),
      candidate('n1', '나루토 1'),
    ];
    const { recent, lasting } = selectBooksBySeries(list, 40, 10);
    expect(recent).toEqual([
      { id: 'n3', seriesCount: 3 },
      { id: 'x', seriesCount: 1 },
    ]);
    expect(lasting).toEqual([]);
  });

  it('48권짜리 시리즈가 최근 칸을 독점하지 않는다', () => {
    const naruto = Array.from({ length: 48 }, (_, i) =>
      candidate(`n${48 - i}`, `나루토 ${48 - i}`)
    );
    const others = Array.from({ length: 20 }, (_, i) =>
      candidate(`o${i}`, `다른 책 ${String.fromCharCode(0xac00 + i)}`)
    );
    const { recent } = selectBooksBySeries([...naruto, ...others], 40, 10);
    expect(recent).toHaveLength(21);
    expect(recent[0]).toEqual({ id: 'n48', seriesCount: 48 });
  });

  it('최근 칸이 차면 그 뒤 묶음 중 인생책·5점만 오래 남은 책으로 고른다', () => {
    const recent = ['가을', '겨울', '봄'].map((name, i) =>
      candidate(`r${i}`, `${name} 이야기`)
    );
    const old = [
      candidate('a', '평범한 책'),
      candidate('b', '인생책', { is_life_book: true }),
      candidate('c', '만점 책', { rating: 5 }),
    ];
    const selected = selectBooksBySeries([...recent, ...old], 3, 10);
    expect(selected.recent.map((b) => b.id)).toEqual(['r0', 'r1', 'r2']);
    expect(selected.lasting.map((b) => b.id)).toEqual(['b', 'c']);
  });

  it('오래 남은 책 시리즈는 인생책으로 꼽은 권을 대표로, 권수는 전체로 센다', () => {
    const recent = [candidate('r', '최근')];
    const old = [
      candidate('s3', '시리즈 3'),
      candidate('s2', '시리즈 2', { is_life_book: true }),
      candidate('s1', '시리즈 1'),
    ];
    const { lasting } = selectBooksBySeries([...recent, ...old], 1, 10);
    expect(lasting).toEqual([{ id: 's2', seriesCount: 3 }]);
  });

  it('시리즈가 최근 칸에 이미 있으면 오래 남은 책에 다시 넣지 않는다', () => {
    const list = [
      candidate('r', '최근'),
      candidate('n2', '나루토 2', { rating: 5 }),
      candidate('n1', '나루토 1', { rating: 5 }),
    ];
    expect(selectBooksBySeries(list, 2, 10).lasting).toEqual([]);
  });

  it('오래 남은 책은 상한까지만', () => {
    const list = [
      candidate('r', '최근'),
      ...['하나', '둘', '셋', '넷', '다섯'].map((name, i) =>
        candidate(`l${i}`, `${name}의 책`, { rating: 5 })
      ),
    ];
    expect(selectBooksBySeries(list, 1, 2).lasting).toHaveLength(2);
  });
});
