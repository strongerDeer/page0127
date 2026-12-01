import { describe, expect, it } from 'vitest';

import { homeSlides, isOnHome, slideStatus } from './slideStatus';

const now = new Date('2026-11-27T09:00:00Z');
const slide = (
  id: string,
  over: Partial<{
    is_active: boolean;
    starts_at: string | null;
    ends_at: string | null;
    audience: 'all' | 'guest' | 'member';
    belt_style: 'default' | 'custom';
    cover_style: 'default' | 'custom';
  }> = {}
) => ({
  id,
  is_active: true,
  starts_at: null,
  ends_at: null,
  audience: 'all' as const,
  belt_style: 'custom' as const,
  cover_style: 'default' as const,
  ...over,
});

describe('slideStatus', () => {
  it('노출을 끄면 기간과 상관없이 off', () => {
    expect(slideStatus(slide('a', { is_active: false }), now)).toBe('off');
  });
  it('시작 전이면 scheduled', () => {
    expect(
      slideStatus(slide('a', { starts_at: '2026-11-28T00:00:00Z' }), now)
    ).toBe('scheduled');
  });
  it('종료가 지났으면 ended (종료 시각 정각도 지난 것)', () => {
    expect(
      slideStatus(slide('a', { ends_at: '2026-11-27T09:00:00Z' }), now)
    ).toBe('ended');
  });
  it('기간 안이거나 기간이 없으면 live', () => {
    expect(slideStatus(slide('a'), now)).toBe('live');
    expect(
      slideStatus(
        slide('a', {
          starts_at: '2026-11-01T00:00:00Z',
          ends_at: '2026-12-01T00:00:00Z',
        }),
        now
      )
    ).toBe('live');
  });
});

describe('homeSlides', () => {
  it('비회원·회원 각각 맞는 게시 중 직접 띠지 전부(롤링)', () => {
    const rows = [
      slide('off', { is_active: false }),
      slide('member', { audience: 'member' }),
      slide('all'),
      slide('all2'),
    ];
    const home = homeSlides(rows, now);
    expect(home.guest.belts.map((s) => s.id)).toEqual(['all', 'all2']);
    expect(home.member.belts.map((s) => s.id)).toEqual([
      'member',
      'all',
      'all2',
    ]);
  });
  it('표지는 갈아입힌 배너 중 맨 앞 하나, 기본 띠지 배너는 롤링에서 빠진다', () => {
    const rows = [
      slide('prince'),
      slide('xmas', { belt_style: 'default', cover_style: 'custom' }),
      slide('xmas2', { cover_style: 'custom' }),
    ];
    const home = homeSlides(rows, now);
    expect(home.guest.cover?.id).toBe('xmas');
    expect(home.guest.belts.map((s) => s.id)).toEqual(['prince', 'xmas2']);
    expect(isOnHome(home.guest, 'xmas')).toBe(true);
    expect(isOnHome(home.guest, 'nope')).toBe(false);
  });
  it('게시 중이 없으면 띠지·표지 모두 비어 있다(기본 띠지·기본 표지)', () => {
    const home = homeSlides(
      [slide('later', { starts_at: '2026-12-01T00:00:00Z' })],
      now
    );
    expect(home.guest).toEqual({ belts: [], cover: null });
    expect(home.member).toEqual({ belts: [], cover: null });
  });
});
