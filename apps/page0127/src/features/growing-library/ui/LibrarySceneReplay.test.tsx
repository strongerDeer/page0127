import { renderToStaticMarkup } from 'react-dom/server';

import { describe, expect, it } from 'vitest';

import { blueBookcase, walnutBookcase } from '../config/walnutBookcase';
import { DEFAULT_PROPS } from '../model/props';
import { planRoomWithShelfTastes, planWideRoom } from '../model/roomGrowthLayout';
import { seasonOfMonth, showChristmasOrnaments } from '../model/season';
import { growthBookOrder, isGrowthFrame, TIMELAPSE_FRAMES } from '../model/timelapse';
import { LibraryScene } from './LibraryScene';

import type { ShelfBook } from '../model/shelfLayout';

const sceneFor = (count: number, brown = false, first?: Partial<ShelfBook>) => {
  const books = Array.from({ length: count }, (_, i): ShelfBook => ({
    id: String(i), title: 'book-' + i, kind: 'spine', w: count >= 288 ? 32 : 19, h: 210, color: '#659', art: null,
    detail: { author: null, cover: null, lifeBook: false, rating: 3, review: null, completedOn: null },
  }));
  if (first) Object.assign(books[0], first);
  const layout = (growing: boolean) => {
    const options = growing ? { centerOrder: 'replay' as const, featuredLifeBookIds: [] } : {};
    const center = planRoomWithShelfTastes(books, options, []);
    const wide = center.remainder.length ? planWideRoom(books, brown ? walnutBookcase : blueBookcase, options) : null;
    return { plan: wide?.plan ?? center, expandedBookcase: wide?.expanded, showExpansion: Boolean(wide) };
  };
  const growth = layout(true);
  const current = layout(false);
  return (step?: number) => {
    const frame = step === undefined ? null : TIMELAPSE_FRAMES[step];
    const month = frame?.step;
    return renderToStaticMarkup(
      <LibraryScene
        label='서재'
        {...(isGrowthFrame(frame) ? growth : current)}
        roomStyle={brown ? 'brown' : 'blue'}
        visibleBookIds={month === undefined ? undefined : new Set(
          books.slice(0, Math.ceil(count * month / 12)).map(({ id }) => id)
        )}
        freshBookIds={month === undefined || frame?.phase ? undefined : new Set(
          books.slice(Math.ceil(count * (month - 1) / 12), Math.ceil(count * month / 12)).map(({ id }) => id)
        )}
        replayMonth={month}
        christmasOrnaments={showChristmasOrnaments({ month: 12, day: 22 }, month ?? null)}
        season={seasonOfMonth(month ?? 12)}
        avatar='none'
        background='/sea.webp'
        minutes={720}
        showClock={false}
        props={DEFAULT_PROPS}
      />
    );
  };
};

const positions = (html: string) => new Map(
  Array.from(html.matchAll(/data-book-id="(\d+)"[^>]*><title>[^<]*<\/title><rect data-shelf-book-face="" ([^>]+)/g),
    ([, id, slot]) => [id, slot] as const)
);

describe('결산 책장', () => {
  it('가린 책만 잠금 표시를 붙이고 제목·그림·상세 링크를 그리지 않는다', () => {
    const masked = sceneFor(3, false, { is_masked: true, art: '/private.webp' })();
    expect(masked).toContain('role="group" aria-label="서재"');
    expect(masked.match(/data-masked-book=/g)).toHaveLength(1);
    expect(masked).toContain('role="img" aria-label="비공개 도서"');
    expect(masked).not.toMatch(/book-0|private\.webp|data-book-id="0"/);
    for (const art of [null, '/missing.webp']) {
      const visible = sceneFor(3, false, { art })();
      expect(visible).not.toContain('data-masked-book');
      expect(visible).toContain('data-book-id="0"');
    }
  });

  it('확장 재생에서만 바닥을 끝까지 이어 그리고 단색 띠를 두지 않는다', () => {
    const scene = sceneFor(500);
    expect(scene()).toMatch(/data-layer="panoramic-floor"[^>]+height="266"/);
    for (const step of [0, 12, 13, 14, 15]) {
      const html = scene(step);
      expect(html).toMatch(/data-layer="panoramic-floor"[^>]+height="506"/);
      expect(html).not.toContain('<rect y="760" width="540" height="200"');
    }
    expect(sceneFor(5)(12)).not.toContain('data-layer="panoramic-floor"');
  });

  it('날짜 미상부터 연도만 있는 책까지 완독순으로 놓고 원본은 유지한다', () => {
    const books = ['2026', '2026-01-02', null, '2026-01-01', '2026-01-02']
      .map((completedOn, i) => ({ id: String(i), completedOn }) as ShelfBook);
    expect(growthBookOrder(books).map(({ id }) => id)).toEqual(['2', '3', '1', '4', '0']);
    expect(books[0].completedOn).toBe('2026');
  });

  it.each([5, 48, 288, 500])('%i권은 12월까지 고정되고 밤부터 현재 배치로 한 번 전환한다', (count) => {
    const scene = sceneFor(count);
    const final = positions(scene(12));
    const current = positions(scene());
    if (count === 500) expect(current).not.toEqual(final);
    for (const i of [13, 14, 15]) {
      const cut = scene(i);
      expect(positions(cut)).toEqual(current);
      expect(cut).not.toContain('data-arrival-delay');
    }
    expect(final.size).toBe(count);
    for (const month of [0, 1, 6, 12]) {
      const frame = scene(month);
      const visible = positions(frame);
      expect(visible.size).toBe(Math.ceil(count * month / 12));
      const starting = frame.match(/data-arrival-delay=/g) ?? [];
      const previous = Math.ceil(count * Math.max(0, month - 1) / 12);
      expect(starting).toHaveLength(visible.size - previous);
      for (const [id, slot] of visible) {
        expect(Number(id)).toBeLessThan(visible.size);
        expect(slot).toBe(final.get(id));
      }
      if (count >= 288) expect(frame.includes('data-replay-panorama')).toBe(true);
    }
  });

  it.each([false, true])('장식은 12월에만 달고 겨울과 봄의 나무는 이어진다 (브라운 %s)', (brown) => {
    const scene = sceneFor(48, brown);
    const feb = scene(2);
    const mar = scene(3);
    for (const month of [0, 1, 2, 3, 11, 12, undefined]) {
      expect(scene(month).includes('data-kumquat-ornaments')).toBe(month === 12 || month === undefined);
    }
    const tree = (frame: string) => frame.split('data-season-prop=')[1]
      .match(/<image [^>]*kumquat-[^>]+>.*?<g transform="([^"]+)"><image [^>]*kumquat-[^>]+>/)?.[0];
    expect(tree(feb)).toBeDefined();
    expect(tree(mar)).toBe(tree(feb));
  });
});
