import { renderToStaticMarkup } from 'react-dom/server';

import { describe, expect, it } from 'vitest';

import { blueBookcase, walnutBookcase } from '../config/walnutBookcase';
import { DEFAULT_PROPS } from '../model/props';
import { planRoomWithShelfTastes, planWideRoom } from '../model/roomGrowthLayout';
import { seasonOfMonth, showChristmasOrnaments } from '../model/season';
import { LibraryScene } from './LibraryScene';

import type { ShelfBook } from '../model/shelfLayout';

const sceneFor = (count: number, brown = false) => {
  const books = Array.from({ length: count }, (_, i): ShelfBook => ({
    id: String(i), title: 'book-' + i, kind: 'spine', w: count >= 288 ? 32 : 19, h: 210, color: '#659', art: null,
    detail: { author: null, cover: null, lifeBook: false, rating: 3, review: null, completedOn: null },
  }));
  const center = planRoomWithShelfTastes(books, {}, []);
  const wide = center.remainder.length ? planWideRoom(books, brown ? walnutBookcase : blueBookcase) : null;
  return (month?: number) => renderToStaticMarkup(
    <LibraryScene
      label='서재'
      plan={wide?.plan ?? center}
      expandedBookcase={wide?.expanded}
      showExpansion={Boolean(wide)}
      roomStyle={brown ? 'brown' : 'blue'}
      visibleBookIds={month === undefined ? undefined : new Set(
        books.slice(0, Math.ceil(count * month / 12)).map(({ id }) => id)
      )}
      freshBookIds={month === undefined ? undefined : new Set(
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

const positions = (html: string) => new Map(
  Array.from(html.matchAll(/data-book-id="(\d+)"[^>]*><title>[^<]*<\/title><rect data-shelf-book-face="" ([^>]+)/g),
    ([, id, slot]) => [id, slot] as const)
);

describe('결산 책장', () => {
  it.each([5, 48, 288, 500])('%i권의 월별 책은 연말의 같은 자리에 나타난다', (count) => {
    const scene = sceneFor(count);
    const final = positions(scene());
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
