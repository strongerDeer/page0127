import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { TASTE_QUESTIONS } from './questions';
import {
  TASTE_TEST_RESULTS,
  TASTE_TEST_SLUGS,
  toDescPieces,
  toPlainDesc,
} from './results';
import { scoreTasteTest, typeAvailability } from './score';

/** 같은 수열을 내는 작은 난수(LCG) — 모의 실행이 CI 에서 매번 같게 */
const seeded = (seed: number) => () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 2 ** 32;
};

describe('독서 성향 테스트 데이터', () => {
  it('결과 글은 16타입 모두 있고, 그림 파일도 있다', () => {
    expect(new Set(TASTE_TEST_SLUGS).size).toBe(16);
    TASTE_TEST_RESULTS.forEach((r) => {
      expect(r.checks).toHaveLength(5);
      expect(existsSync(join(process.cwd(), 'public', r.image))).toBe(true);
    });
  });

  it('잘 맞는·서로 추천 책장 이름은 16타입 안의 이름이다', () => {
    const names = new Set(TASTE_TEST_RESULTS.map((r) => r.name));
    TASTE_TEST_RESULTS.forEach((r) => {
      expect(names.has(r.match.name)).toBe(true);
      expect(names.has(r.swap.name)).toBe(true);
    });
  });

  it('12문항(성향 9 + 꼬리표 3), 모든 타입이 두 번 이상 나온다', () => {
    expect(TASTE_QUESTIONS).toHaveLength(12);
    expect(TASTE_QUESTIONS.filter((q) => q.kind === 'tag')).toHaveLength(3);
    const avail = typeAvailability();
    TASTE_TEST_SLUGS.forEach((slug) =>
      expect(avail.get(slug) ?? 0).toBeGreaterThanOrEqual(2)
    );
    // 가장 많이 나오는 타입과 적게 나오는 타입 차이가 반 번을 넘지 않게
    const counts = [...avail.values()];
    expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(0.5);
  });
});

describe('scoreTasteTest', () => {
  it('아무것도 안 골랐으면 결과가 없다', () => {
    expect(scoreTasteTest(TASTE_QUESTIONS.map(() => null))).toBeNull();
  });

  it('같은 타입을 계속 고르면 그 타입이 나온다', () => {
    // 1번(나미야)·6번(시간 가는 줄 모르는 소설) = 다음 장이 궁금한 사람
    const answers: (number | null)[] = TASTE_QUESTIONS.map(() => null);
    answers[0] = 0;
    answers[5] = 2;
    const r = scoreTasteTest(answers);
    expect(r?.slug).toBe('next-page');
  });

  it('꼬리표와 고른 책을 모은다', () => {
    const r = scoreTasteTest(TASTE_QUESTIONS.map(() => 1));
    expect(r?.tags).toEqual(['generous', 'light', 'new']);
    expect(r?.books.map((b) => b.title)).toEqual([
      '사피엔스',
      '바깥은 여름',
      '코스모스',
    ]);
  });

  it('같은 답이면 늘 같은 결과', () => {
    const answers = [0, 1, 2, 3, 0, 1, 2, 3, 0, 1, 0, 1];
    expect(scoreTasteTest(answers)).toEqual(scoreTasteTest(answers));
  });

  it('아무렇게나 골라도 16타입이 고르게 나온다(한 타입 4~9%)', () => {
    const rand = seeded(127);
    const runs = 20000;
    const count = new Map<string, number>();
    for (let i = 0; i < runs; i++) {
      const answers = TASTE_QUESTIONS.map((q) =>
        Math.floor(rand() * q.options.length)
      );
      const slug = scoreTasteTest(answers)!.slug;
      count.set(slug, (count.get(slug) ?? 0) + 1);
    }
    expect(count.size).toBe(16);
    count.forEach((n) => {
      expect(n / runs).toBeGreaterThan(0.04);
      expect(n / runs).toBeLessThan(0.09);
    });
  });
});

describe('결과 본문 표시', () => {
  it('타입마다 형광펜 하나·굵게 둘이 있고, 짝이 맞는다', () => {
    TASTE_TEST_RESULTS.forEach((r) => {
      const pieces = toDescPieces(r.desc);
      expect(pieces.filter((p) => p.kind === 'mark')).toHaveLength(1);
      expect(pieces.filter((p) => p.kind === 'bold')).toHaveLength(2);
      expect(pieces.map((p) => p.text).join('')).toBe(toPlainDesc(r.desc));
      expect(toPlainDesc(r.desc)).not.toMatch(/\*|==/);
    });
  });
});

describe('꼬리표 답은 대표 성향을 바꾸지 않는다 (2026-12-04 리뷰)', () => {
  it('타입 문항 답이 같으면 꼬리표 답을 어떻게 바꿔도 같은 타입', () => {
    const rand = seeded(1204);
    const tagIdx = TASTE_QUESTIONS.flatMap((q, i) =>
      q.kind === 'tag' ? [i] : []
    );
    for (let n = 0; n < 2000; n++) {
      const answers = TASTE_QUESTIONS.map((q) =>
        Math.floor(rand() * q.options.length)
      );
      const base = scoreTasteTest(answers)?.slug;
      const changed = answers.map((a, i) =>
        tagIdx.includes(i) ? (a + 1) % TASTE_QUESTIONS[i].options.length : a
      );
      expect(scoreTasteTest(changed)?.slug).toBe(base);
    }
  });

  it("옛 규칙('v1')은 꼬리표가 동점을 가를 수 있었다 — 옛 주소를 다시 열 때만 쓴다", () => {
    const rand = seeded(42);
    let differs = 0;
    for (let n = 0; n < 2000; n++) {
      const answers = TASTE_QUESTIONS.map((q) =>
        Math.floor(rand() * q.options.length)
      );
      if (
        scoreTasteTest(answers)?.slug !==
        scoreTasteTest(answers, undefined, 'v1')?.slug
      )
        differs++;
    }
    expect(differs).toBeGreaterThan(0);
  });
});
