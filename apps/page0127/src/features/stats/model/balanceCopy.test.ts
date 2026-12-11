import { describe, expect, it } from 'vitest';

import { calculateReadingBalance } from '@/entities/book';
import { createTestBook } from '@/entities/book/model/createTestBook';

import {
  balanceBandIndex,
  categoryColor,
  getBalanceCountLabel,
  getBalanceDelta,
  getBalanceLabel,
  getBalanceSummary,
  nextCategories,
  radarAxes,
} from './balanceCopy';

const books = (category: string, count: number) =>
  Array.from({ length: count }, () => createTestBook({ category }));

describe('balanceCopy', () => {
  it('점수 구간 문구는 진행형', () => {
    expect(getBalanceLabel(null)).toBe('책이 더 쌓이면 보여요');
    expect(getBalanceLabel(20)).toBe('한 우물을 깊이 파는 중');
    expect(getBalanceLabel(48)).toBe('조금씩 넓혀 가는 중');
    expect(getBalanceLabel(70)).toBe('고르게 읽는 중');
  });

  it('게이지 구간 경계는 문구 경계와 같다', () => {
    expect(balanceBandIndex(0)).toBe(0);
    expect(balanceBandIndex(39)).toBe(0);
    expect(balanceBandIndex(40)).toBe(1);
    expect(balanceBandIndex(69)).toBe(1);
    expect(balanceBandIndex(70)).toBe(2);
    expect(balanceBandIndex(100)).toBe(2);
  });

  it('요약 — 읽은 분야 수와 1위 분야 비율', () => {
    const balance = calculateReadingBalance([
      ...books('소설', 5),
      ...books('자기계발', 4),
      ...books('에세이', 2),
    ]);
    expect(getBalanceSummary(balance)).toBe(
      '9개 분야 중 3개를 읽었어요. 소설/시/희곡이 45%'
    );
  });

  it('분야가 2개여도 100%라고 하지 않는다 — 예전 상위 2개 합은 늘 100%였다', () => {
    const balance = calculateReadingBalance([
      ...books('자기계발', 2),
      ...books('인문', 1),
    ]);
    expect(getBalanceSummary(balance)).toBe(
      '9개 분야 중 2개를 읽었어요. 자기계발이 67%'
    );
  });

  it('한 분야만이면 그 분야 이름만', () => {
    expect(getBalanceSummary(calculateReadingBalance(books('소설', 3)))).toBe(
      '9개 분야 중 1개를 읽었어요. 소설/시/희곡이 100%'
    );
  });

  it('분류 불명 책이 있으면 전체 중 몇 권으로 계산했는지 말한다', () => {
    const balance = calculateReadingBalance([
      ...books('소설', 3),
      createTestBook({ category: null }),
    ]);
    expect(getBalanceCountLabel(balance)).toBe(
      '완독 4권 중 3권으로 계산했어요'
    );
  });

  it('분류 불명이 없으면 그냥 완독 권수', () => {
    expect(
      getBalanceCountLabel(calculateReadingBalance(books('소설', 3)))
    ).toBe('완독 3권');
  });

  it('받침 없는 분야로 끝나면 조사는 "가"', () => {
    expect(getBalanceSummary(calculateReadingBalance(books('에세이', 3)))).toBe(
      '9개 분야 중 1개를 읽었어요. 에세이가 100%'
    );
  });

  it('완독은 있는데 전부 분류 불명이면 그렇게 말한다', () => {
    expect(
      getBalanceSummary(calculateReadingBalance(books('국내도서>어린이', 2)))
    ).toBe('분야 정보가 없는 책 2권은 아직 셀 수 없어요');
  });

  it('0권이면 시작 문구', () => {
    expect(getBalanceSummary(calculateReadingBalance([]))).toBe(
      '완독한 책이 쌓이면 분야가 채워져요'
    );
  });

  it('작년 대비 — 넓어짐 · 같음 · 좁아짐 · 비교 없음', () => {
    const now = calculateReadingBalance(
      [...books('소설', 2), ...books('에세이', 1)],
      books('소설', 2)
    );
    expect(getBalanceDelta(now)).toBe('작년보다 1개 분야 넓어졌어요 (+에세이)');
    const same = calculateReadingBalance(books('소설', 3), books('소설', 1));
    expect(getBalanceDelta(same)).toBe('작년과 같은 1개 분야를 읽고 있어요');
    const fewer = calculateReadingBalance(books('소설', 3), [
      ...books('소설', 1),
      ...books('에세이', 1),
    ]);
    expect(getBalanceDelta(fewer)).toBe('작년엔 2개 분야를 읽었어요');
    expect(
      getBalanceDelta(calculateReadingBalance(books('소설', 3)))
    ).toBeNull();
  });

  it('레이더 축 — 읽은 분야만, 그리는 순서는 고정 분야 순서(많이 읽은 순이면 누구든 소용돌이 모양이 된다)', () => {
    const balance = calculateReadingBalance([
      ...books('소설', 5),
      ...books('자기계발', 4),
      ...books('에세이', 2),
      ...books('경제경영', 1),
    ]);
    // BALANCE_CATEGORIES 순서: 소설 · 에세이 · 인문 · 사회/역사 · 과학/IT · 경제 · 자기계발 · 예술/생활 · 만화
    expect(radarAxes(balance)).toEqual([
      { category: '소설/시/희곡', count: 5 },
      { category: '에세이', count: 2 },
      { category: '경제/경영', count: 1 },
      { category: '자기계발', count: 4 },
    ]);
  });

  it('9개를 다 읽으면 레이더는 많이 읽은 8개만, 고정 순서로 그린다', () => {
    // 9번째로 적게 읽은 분야(만화 1권)가 축에서 빠진다 — 9축은 라벨이 겹쳐 8축이 상한이다
    const all = [
      '예술/생활',
      '자기계발',
      '경제/경영',
      '과학/IT',
      '사회/역사',
      '인문학',
      '에세이',
      '소설/시/희곡',
      '만화',
    ].flatMap((category, i) => books(category, 9 - i));
    expect(
      radarAxes(calculateReadingBalance(all)).map((a) => a.category)
    ).toEqual([
      '소설/시/희곡',
      '에세이',
      '인문학',
      '사회/역사',
      '과학/IT',
      '경제/경영',
      '자기계발',
      '예술/생활',
    ]);
  });

  it('다음 분야 추천 — 가장 많이 읽은 분야의 옆자리 안 읽은 분야 2개', () => {
    // 소설이 1위 → 옆자리는 에세이(뒤)·만화(앞). 에세이는 읽었으니 만화, 그다음 거리 2인 인문학(뒤)·예술/생활(앞) 중 뒤쪽 먼저
    const balance = calculateReadingBalance([
      ...books('소설', 5),
      ...books('에세이', 2),
      ...books('자기계발', 1),
    ]);
    expect(nextCategories(balance)).toEqual(['만화', '인문학']);
  });

  it('다음 분야 추천 — 다 읽었거나 0권이면 없다', () => {
    expect(nextCategories(calculateReadingBalance([]))).toEqual([]);
    const all = [
      '소설/시/희곡',
      '에세이',
      '인문학',
      '사회/역사',
      '과학/IT',
      '경제/경영',
      '자기계발',
      '예술/생활',
      '만화',
    ].flatMap((category) => books(category, 1));
    expect(nextCategories(calculateReadingBalance(all))).toEqual([]);
  });

  it('읽은 분야가 3개 미만이면 레이더를 그리지 않는다(빈 배열) — 선 하나·점 하나는 모양이 아니다', () => {
    const two = calculateReadingBalance([
      ...books('소설', 3),
      ...books('에세이', 1),
    ]);
    expect(radarAxes(two)).toEqual([]);
  });

  it('분야 색은 순위대로 chart-1~7, 8위부터 chart-5', () => {
    expect(categoryColor(0)).toBe('var(--chart-1)');
    expect(categoryColor(6)).toBe('var(--chart-7)');
    expect(categoryColor(7)).toBe('var(--chart-5)');
  });
});
