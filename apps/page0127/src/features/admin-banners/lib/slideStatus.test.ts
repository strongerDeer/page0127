import { describe, expect, it } from 'vitest';

import { homeCover, homeSlides, slideStatus } from './slideStatus';

const now = new Date('2026-11-27T09:00:00Z');
const slide = (
  id: string,
  over: Partial<{
    is_active: boolean;
    starts_at: string | null;
    ends_at: string | null;
    audience: 'all' | 'guest' | 'member';
    belt_style: 'default' | 'custom';
  }> = {}
) => ({
  id,
  is_active: true,
  starts_at: null,
  ends_at: null,
  audience: 'all' as const,
  belt_style: 'custom' as 'default' | 'custom',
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
  it('비회원·회원 각각 맞는 게시 중 직접 띠지 전부(롤링), 기본 띠지 옛 줄은 빠진다', () => {
    const rows = [
      slide('off', { is_active: false }),
      slide('member', { audience: 'member' }),
      slide('all'),
      slide('old', { belt_style: 'default' }),
      slide('all2'),
    ];
    const home = homeSlides(rows, now);
    expect(home.guest.map((s) => s.id)).toEqual(['all', 'all2']);
    expect(home.member.map((s) => s.id)).toEqual(['member', 'all', 'all2']);
  });
  it('게시 중이 없으면 둘 다 빈 목록(기본 띠지)', () => {
    const home = homeSlides(
      [slide('later', { starts_at: '2026-12-01T00:00:00Z' })],
      now
    );
    expect(home).toEqual({ guest: [], member: [] });
  });
});

describe('homeCover', () => {
  const cover = (id: string, over: Partial<ReturnType<typeof slide>> = {}) => ({
    ...slide(id, over),
    updated_at: '2026-11-01T00:00:00Z',
  });
  it('게시 중 가운데 시작이 가장 늦은 것(좁은 기념일이 덮는다)', () => {
    const picked = homeCover(
      [
        cover('always'),
        cover('xmas', { starts_at: '2026-11-27T00:00:00Z' }),
        cover('later', { starts_at: '2026-12-20T00:00:00Z' }),
        cover('off', { is_active: false }),
      ],
      now
    );
    expect(picked?.id).toBe('xmas');
  });
  it('게시 중이 없으면 null(기본 표지)', () => {
    expect(homeCover([cover('off', { is_active: false })], now)).toBeNull();
  });
});
