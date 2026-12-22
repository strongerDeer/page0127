import { describe, expect, it } from 'vitest';

import {
  demoCountAt,
  demoYear,
  introTitleOpacity,
  isOnShelfBy,
  RECAP_REVEAL,
  REPLAY_GREETING_FADE_MS,
  replayHighlights,
  replayMonthBooks,
  replayMonthlyCounts,
  replayReflection,
  TIMELAPSE_FINALE_TRANSITION_MS,
  TIMELAPSE_FRAMES,
  TIMELAPSE_STEPS,
  yearSummary,
} from './timelapse';
import { timeOfDayAt } from './timeOfDay';

const reading = (month: number, category: string | null, id = String(month)) => ({
  id, title: id, category, completedOn: `2026-${String(month).padStart(2, '0')}`,
  kind: 'cover' as const, art: `/${id}.webp`, w: 10, h: 200, color: '#fff',
});

describe('공개 완독 기록과 취향 분석으로 한 해 돌아보기', () => {
  it('1월 카드가 나타나기 전에 오프닝 제목을 지우고 이전 장면에서도 다시 그리지 않는다', () => {
    const intro = TIMELAPSE_FRAMES[0];
    expect(intro.duration).toBe(1800);
    expect(introTitleOpacity(0)).toBe(1);
    expect(introTitleOpacity(1620)).toBeCloseTo(0.5);
    expect(introTitleOpacity(intro.duration - 60)).toBe(0);
    expect(introTitleOpacity(Infinity)).toBe(0);
  });

  it('한 권으로 시작한 해와 매달 읽은 해를 구분한다', () => {
    const months = Array.from({ length: 12 }, (_, i) => reading(i + 1, '에세이'));
    expect(replayReflection(months.slice(0, 1), 2026).line).toContain('한 권으로');
    expect(replayReflection(months, 2026).line).toContain('열두 달');
  });

  it('한 분야에 집중한 기록을 공개 취향과 연결하고, 분석이 없으면 실제 기록만 쓴다', () => {
    const books = [1, 2, 3, 4].map(month => reading(month, '소설'));
    const taste = { title: '인물 곁에 오래 머무는 사람', headline: null, topics: ['한국 소설'] };
    expect(replayReflection(books, 2026, taste)).toMatchObject({
      opening: '인물 곁에 오래 머무는 나의 2026년', line: '좋아하던 문학에 깊이 빠진 한 해였어요.',
    });
    expect(replayReflection(books, 2026).line).toBe('문학 책을 한 권씩 이어 읽었어요.');
  });

  it('여러 분야를 탐색한 독자는 분야별 표지와 분석에 맞는 첫 문장을 보여 준다', () => {
    const books = ['과학', '소설', '역사', '에세이', '소설'].map((c, i) => reading(i + 1, c));
    const story = replayReflection(books, 2026, {
      title: '장르를 가리지 않는 사람', headline: null, topics: [],
    });
    expect(story.opening).toContain('4개 분야');
    expect(story.covers.map(b => b.id)).toEqual(['1', '5', '3', '4']);
    expect(replayReflection(books, 2026).line).toContain('4개 분야');
  });

  it('연간 최다 분야가 아니어도 연말에 새로 읽은 분야의 표지를 고른다', () => {
    const books = [1, 3, 5, 7, 9].map(month => reading(month, '경제경영'));
    books.push(reading(11, '만화'), reading(12, '웹툰'));
    const story = replayReflection(books, 2026);
    expect(story.line).toBe('연말엔 만화에도 손이 갔어요.');
    expect(story.covers.map(b => b.id)).toEqual(['11', '12']);
  });

  it('월을 기록한 경우에만 오랜만의 완독을 표현하고 가린 책은 고르지 않는다', () => {
    const books = [reading(1, '에세이'), reading(7, '경제경영'),
      { ...reading(4, '소설'), title: '비공개 도서' }];
    const story = replayReflection(books, 2026);
    expect(story.detail).toContain('6개월 만의 완독');
    expect(story.covers.map(b => b.id)).toEqual(['7']);
    expect(replayReflection([...books, { ...reading(1, '에세이'), completedOn: '2026' }], 2026).line)
      .not.toContain('다시');
  });
});

describe('1년 돌려보기', () => {
  it('완독한 달과 올해 최다 분야, 11~12월 비중을 공개 장면의 기록에서 계산한다', () => {
    const { months, favorite } = replayHighlights([
      { completedOn: '2026-01-08', category: '국내도서-소설/시/희곡' },
      { completedOn: '2026-01-27', category: '에세이' },
      { completedOn: '2026-11-11', category: '국내도서>소설/시/희곡>한국소설' },
      { completedOn: '2026-11-15', category: null },
      { completedOn: '2026', category: '소설' },
      { completedOn: '2025-12-18', category: '소설' },
    ], 2026);
    expect(months.flatMap((active, i) => active ? [i + 1] : [])).toEqual([1, 11]);
    expect(favorite).toEqual({
      label: '소설·시·희곡', count: 3, lateCount: 1, lateTotal: 2, tied: false,
    });
  });

  it('분야가 없으면 취향을 추측하지 않고 동률이면 공동 1위로 표시한다', () => {
    expect(replayHighlights([], 2026).favorite).toBeNull();
    expect(replayHighlights([{ completedOn: '2026', category: null }], 2026).favorite).toBeNull();
    expect(replayHighlights([
      { completedOn: '2026-02', category: '에세이' },
      { completedOn: '2026-03', category: '소설' },
    ], 2026).favorite).toMatchObject({ label: '소설·시·희곡', tied: true });
  });

  it('지난해 책과 날짜 모르는 책은 처음부터 꽂혀 있다', () => {
    expect(isOnShelfBy('2025-11-02', 2026, 0)).toBe(true);
    expect(isOnShelfBy(null, 2026, 0)).toBe(true);
  });

  it('올해 책은 그달이 되어야 꽂힌다', () => {
    expect(isOnShelfBy('2026-03-15', 2026, 2)).toBe(false);
    expect(isOnShelfBy('2026-03-15', 2026, 3)).toBe(true);
  });

  it('해만 아는 올해 책은 12월에, 내년 책은 꽂히지 않는다', () => {
    expect(isOnShelfBy('2026', 2026, 11)).toBe(false);
    expect(isOnShelfBy('2026', 2026, 12)).toBe(true);
    expect(isOnShelfBy('2027-01-01', 2026, 12)).toBe(false);
  });

  it('월별 장면에 해당 월의 공개 표지와 제목 대체 표지를 보여 준다', () => {
    const by = (id: string, title: string, completedOn: string | null, art: string | null = null) => ({
      id, title, color: '#415a74', completedOn, art, kind: art ? 'cover' as const : 'spine' as const,
    });
    const books = [
      by('previous', '작년 책', '2025-01-20', '/previous.webp'),
      by('plain', '표지 없는 책', '2026-01-01'),
      by('private', '비공개 도서', '2026-01-03'),
      by('covered', '표지가 있는 책', '2026-01-27', '/book.webp'),
      by('year-only', '완독 연도만 기록한 책', '2026'),
      by('unknown', '날짜 모름', null),
    ];
    expect(replayMonthBooks(books, 2026, 1).map(({ id, cover }) => [id, cover])).toEqual([
      ['covered', '/book.webp'],
      ['plain', null],
    ]);
    expect(replayMonthBooks(books, 2026, 2)).toEqual([]);
    expect(replayMonthBooks(books, 2026, 12).map(({ id }) => id)).toEqual(['year-only']);
  });

  it('연말 비중이 높아진 분야의 책만 마지막 장면에 다시 보여 준다', () => {
    const books = ['컴퓨터/모바일', '경제경영', '소설', '소설', '사회', '소설'].map((category, i) => ({
      id: String(i), category, title: String(i), color: '#fff', w: 10, h: 200,
      completedOn: ['2026-01', '2026-01', '2026-11', '2026-12', '2026-12', '2026'][i],
      kind: 'cover' as const, art: `/${i}.webp`,
    }));
    const story = replayReflection([...books, reading(4, '소설')], 2026);
    expect(story.opening).toContain('일과 기술');
    expect(story.line).toContain('문학에 더 자주');
    expect(story.detail).toContain('3권 중 2권');
    expect(story.covers.map(({ id }) => id)).toEqual(['2', '3']);
    expect(replayReflection(books.slice(2), 2026).line).not.toContain('더 자주');
    expect(replayReflection([], 2026).covers).toEqual([]);
  });

  it('연말 분야 비중이 그대로이거나 낮아지면 취향이 성장했다고 표현하지 않는다', () => {
    const books = ['01', '05', '11', '12'].map(month => ({
      category: '에세이', completedOn: `2026-${month}`,
    }));
    expect(replayHighlights(books, 2026).shift).toBeNull();
    expect(replayHighlights([...books, { completedOn: '2026-12', category: '시/희곡' }], 2026).shift).toBeNull();
  });

  it('12개월 뒤에 밤으로 전환하고 결산 다음에 취향을 돌아본다', () => {
    const [intro, ...months] = TIMELAPSE_FRAMES.slice(0, -3);
    const [lightsOut, recap, reflection] = TIMELAPSE_FRAMES.slice(-3);
    expect(TIMELAPSE_FRAMES).toHaveLength(TIMELAPSE_STEPS + 3);
    expect(intro).toMatchObject({ step: 0, phase: 'intro' });
    expect(intro.transition).toBeUndefined();
    expect(intro.duration).toBeGreaterThan(REPLAY_GREETING_FADE_MS);
    expect(months.map(({ step }) => step)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12,
    ]);
    expect(months.every(({ minutes }) => timeOfDayAt(minutes) === 'day')).toBe(true);
    for (const { duration, transition } of months) {
      expect(transition).toBeGreaterThan(0);
      expect(transition).toBeLessThan(duration);
    }
    expect(lightsOut).toMatchObject({
      step: 12,
      lamp: 0,
      phase: 'lights-out',
      duration: TIMELAPSE_FINALE_TRANSITION_MS,
      transition: TIMELAPSE_FINALE_TRANSITION_MS,
    });
    expect(recap).toMatchObject({
      step: 12,
      lamp: 0,
      phase: 'recap',
      minutes: lightsOut.minutes,
    });
    expect(timeOfDayAt(lightsOut.minutes)).toBe('night');
    expect(recap.duration).toBeGreaterThan(recap.transition!);
    expect(reflection).toMatchObject({ phase: 'reflection', step: 12, lamp: 0, minutes: recap.minutes });
    expect(reflection.duration - reflection.transition!).toBeGreaterThanOrEqual(3500);
  });

  it('완독 수 다음에 1~12월 막대, 최고 기록과 분야를 보여 준 뒤 2초 이상 유지한다', () => {
    const recap = TIMELAPSE_FRAMES.find(frame => frame.phase === 'recap')!;
    const { chart, bar, peak, favorite, duration } = RECAP_REVEAL;
    expect(chart).toBeGreaterThan(recap.transition!);
    expect(bar(0)).toBeGreaterThan(chart);
    for (let i = 1; i < 12; i++) expect(bar(i)).toBeGreaterThan(bar(i - 1));
    expect(peak).toBeGreaterThanOrEqual(bar(11) + duration);
    expect(favorite).toBeGreaterThan(peak);
    expect(recap.duration - favorite - duration).toBeGreaterThanOrEqual(2000);
  });

  it('데모 1년치는 1월 1일 1권에서 12월 100권까지 쌓인다', () => {
    const books = Array.from({ length: 169 }, (_, i) => ({
      id: String(i),
      completedOn: null,
    }));
    const year = demoYear(books, 2026);
    expect(year).toHaveLength(100);
    const on = (step: number) =>
      year.filter((b) => isOnShelfBy(b.completedOn, 2026, step)).length;
    expect(on(0)).toBe(1);
    expect(on(12)).toBe(100);
    for (let step = 0; step <= 12; step += 1)
      expect(on(step)).toBe(demoCountAt(step));
  });

  it('한 해 결산은 올해 권수와 가장 많이 읽은 달을 센다', () => {
    const books = [
      '2025-12-01',
      '2026-03-02',
      '2026-03-20',
      '2026-07-01',
      '2026',
      null,
    ].map((completedOn) => ({ completedOn }));
    expect(replayMonthlyCounts(books, 2026)).toEqual([0, 0, 2, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    expect(yearSummary(books, 2026)).toEqual({
      yearCount: 4,
      bestMonth: 3,
      bestMonthCount: 2,
    });
    expect(yearSummary([], 2026)).toEqual({
      yearCount: 0,
      bestMonth: null,
      bestMonthCount: 0,
    });
  });
});
