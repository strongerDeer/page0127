import { describe, expect, it } from 'vitest';

import {
  completionFields,
  fillMissingCompletion,
  parseBulkCompletion,
  seriesOffers,
  toBulkPayload,
  toggleSelected,
} from './bulkAdd';

const book = (isbn: string, title: string, author = '키시모토 마사시') => ({
  isbn,
  title,
  author,
  providerItemId: `p${isbn}`,
});

describe('toggleSelected — 쪽을 넘어도 선택을 들고 있는 Map', () => {
  it('없으면 넣고, 있으면 뺀다. 원본은 바꾸지 않는다', () => {
    const empty = new Map();
    const one = toggleSelected(empty, book('1', '나루토 1'));
    expect(empty.size).toBe(0);
    expect([...one.keys()]).toEqual(['1']);
    expect(toggleSelected(one, book('1', '나루토 1')).size).toBe(0);
  });
});

describe('seriesOffers — "이 시리즈 모두 선택" 버튼 후보', () => {
  const owned = new Set(['3']);

  it('같은 시리즈가 2권 이상 보이면 묶음을 내놓는다 (이미 서재에 있는 권은 뺀다)', () => {
    const offers = seriesOffers(
      [
        book('1', 'NARUTO 나루토 1'),
        book('2', 'NARUTO 나루토 2'),
        book('3', 'NARUTO 나루토 3'),
        book('9', '불편한 편의점', '김호연'),
      ],
      owned
    );
    expect(offers).toHaveLength(1);
    expect(offers[0].books.map((b) => b.isbn)).toEqual(['1', '2']);
  });

  it('서재에 없는 권이 1권뿐이면 버튼을 띄우지 않는다', () => {
    expect(
      seriesOffers([book('1', '나루토 1'), book('3', '나루토 3')], owned)
    ).toEqual([]);
  });
});

describe('completionFields — 한꺼번에 고른 완독일', () => {
  const today = '2026-12-11';

  it('같은 날짜', () => {
    expect(
      completionFields('completed', { mode: 'date', date: '2024-03-05' }, today)
    ).toEqual({
      completed_date: '2024-03-05',
      completed_year: null,
    });
  });

  it('날짜를 비우면 오늘 — 등록 폼과 같은 규칙', () => {
    expect(
      completionFields('completed', { mode: 'date', date: '' }, today)
        .completed_date
    ).toBe(today);
  });

  it('연도만', () => {
    expect(
      completionFields('completed', { mode: 'year', year: 2019 }, today)
    ).toEqual({
      completed_date: null,
      completed_year: 2019,
    });
  });

  it('모름이면 둘 다 null', () => {
    expect(completionFields('completed', { mode: 'unknown' }, today)).toEqual({
      completed_date: null,
      completed_year: null,
    });
  });

  it('완독이 아니면 완독일은 비운다', () => {
    expect(
      completionFields('reading', { mode: 'date', date: '2024-03-05' }, today)
    ).toEqual({
      completed_date: null,
      completed_year: null,
    });
  });
});

describe('toBulkPayload — 체크한 책들을 일괄 등록 API 모양으로', () => {
  it('모든 책에 같은 상태·완독일·공개 설정을 넣고, 책마다 다른 칸은 비운다', () => {
    const payload = toBulkPayload(
      [book('1', '나루토 1'), book('2', '나루토 2')],
      {
        status: 'completed',
        completion: { mode: 'date', date: '2024-03-05' },
        isPublic: false,
      },
      (b) => b.isbn === '1',
      '2026-12-11'
    );
    expect(payload).toEqual([
      {
        isbn: '1',
        status: 'completed',
        is_public: false,
        start_date: null,
        completed_date: '2024-03-05',
        completed_year: null,
        rating: null,
        one_line_review: null,
        personal_memo: null,
        tags: null,
        is_life_book: false,
        spine_ok: true,
      },
      expect.objectContaining({ isbn: '2', spine_ok: false }),
    ]);
  });
});

describe('fillMissingCompletion — CSV 일괄 등록에서 날짜 없는 완독 책', () => {
  const base = {
    isbn: '1',
    status: 'completed' as const,
    is_public: true,
    start_date: null,
    completed_date: null,
    completed_year: null,
    rating: null,
    one_line_review: null,
    personal_memo: null,
    tags: null,
    is_life_book: false,
    spine_ok: false,
  };

  it('파일에 날짜도 연도도 없는 완독 책만 고른 완독일로 채운다', () => {
    const [filled, kept, reading] = fillMissingCompletion(
      [
        base,
        { ...base, isbn: '2', completed_date: '2020-01-01' },
        { ...base, isbn: '3', status: 'reading' },
      ],
      { mode: 'year', year: 2023 },
      '2026-12-11'
    );
    expect(filled.completed_year).toBe(2023);
    expect(kept.completed_date).toBe('2020-01-01');
    expect(reading.completed_year).toBeNull();
  });

  it("'모름'이면 지금과 같다 — 기본값", () => {
    expect(
      fillMissingCompletion([base], { mode: 'unknown' }, '2026-12-11')[0]
    ).toEqual(base);
  });
});

describe('parseBulkCompletion — 입력칸 값 → 완독일 선택', () => {
  const today = '2026-12-11';

  it('연도는 1900~올해만 받는다 (등록 폼과 같은 규칙)', () => {
    expect(
      parseBulkCompletion({ mode: 'year', date: '', year: '2019' }, today)
    ).toEqual({ mode: 'year', year: 2019 });
    expect(
      parseBulkCompletion({ mode: 'year', date: '', year: '2030' }, today)
    ).toBeNull();
    expect(
      parseBulkCompletion({ mode: 'year', date: '', year: '' }, today)
    ).toBeNull();
  });

  it('날짜·모름은 그대로', () => {
    expect(
      parseBulkCompletion({ mode: 'date', date: '2024-03-05', year: '' }, today)
    ).toEqual({ mode: 'date', date: '2024-03-05' });
    expect(
      parseBulkCompletion({ mode: 'unknown', date: '', year: '' }, today)
    ).toEqual({ mode: 'unknown' });
  });
});
