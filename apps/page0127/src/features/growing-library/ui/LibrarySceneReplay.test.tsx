import { renderToStaticMarkup } from 'react-dom/server';

import { describe, expect, it } from 'vitest';

import { blueBookcase, walnutBookcase } from '../config/walnutBookcase';
import { DEFAULT_PROPS } from '../model/props';
import { planRoomWithShelfTastes, planWideRoom } from '../model/roomGrowthLayout';
import { seasonOfMonth, showChristmasOrnaments } from '../model/season';
import { earnedShelfProps, shelfPropReservations } from '../model/shelfPropReservations';
import { isShelfTaste, TASTE_RULES, unlockedTastes } from '../model/tasteProps';
import { TIMELAPSE_FRAMES } from '../model/timelapse';
import { toSharedShelfBooks } from '../model/toShelfBook';
import { LibraryScene } from './LibraryScene';
import { TimelapseBadge } from './SceneOverlays';

import type { ShelfBook } from '../model/shelfLayout';
import type { ShelfTasteId } from '../model/tasteProps';

const triggerIndices = [2, 92, 157];

const sceneFor = (
  count: number, brown = false, first?: Partial<ShelfBook>, layoutTastes: ShelfTasteId[] = []
) => {
  const books = Array.from({ length: count }, (_, i): ShelfBook => ({
    id: String(i), title: 'book-' + i, kind: 'spine', w: count >= 288 ? 32 : 19, h: 210, color: '#659', art: null,
    detail: { author: null, cover: null, lifeBook: false, rating: 3, review: null, completedOn: null },
  }));
  if (first) Object.assign(books[0], first);
  const items = shelfPropReservations(layoutTastes, undefined, false)
    .map((item, i) => ({ ...item, earnedBookId: String(triggerIndices[i]) }));
  const center = planRoomWithShelfTastes(books, {}, items);
  const wide = center.remainder.length ? planWideRoom(books, brown ? walnutBookcase : blueBookcase, {}, items) : null;
  return (step?: number, tastes = layoutTastes, share = false, extendBackdrop = false) => {
    const frame = step === undefined ? null : TIMELAPSE_FRAMES[step];
    const month = frame?.step;
    return renderToStaticMarkup(
      <LibraryScene
        label='서재'
        extendBackdrop={extendBackdrop}
        card={share ? { ownerName: '예시', year: 2026, yearCount: 42, totalCount: count, yearBook: null } : undefined}
        layoutTastes={layoutTastes}
        earnedProps={items}
        tastes={tastes}
        plan={wide?.plan ?? center}
        expandedBookcase={wide?.expanded}
        showExpansion={Boolean(wide)}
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

it('현재 확장 책장 한 장만 먼저 요청하고 일반 책장에서는 요청하지 않는다', () => {
  const hints = (html: string) =>
    html.match(/<link [^>]*expanded-bookcase-[^>]+>/g) ?? [];
  expect(hints(sceneFor(5)())).toEqual([]);
  for (const brown of [false, true]) {
    const links = hints(sceneFor(288, brown)());
    expect(links).toHaveLength(1);
    expect(links[0]).toContain(brown ? 'expanded-bookcase-walnut' : 'expanded-bookcase-blue');
    expect(links[0]).toContain('fetchPriority="high"');
  }
});

const positions = (html: string) => new Map(
  Array.from(html.matchAll(/data-book-id="(\d+)"[^>]*><title>[^<]*<\/title><rect data-shelf-book-face="" ([^>]+)/g),
    ([, id, slot]) => [id, slot] as const)
);

it('양옆 벽지와 조명을 넓혀도 기본·확장 책장과 책 좌표는 유지한다', () => {
  for (const count of [96, 290]) {
    const render = sceneFor(count, count === 290);
    const original = render();
    const live = render(undefined, [], false, true);
    expect(live).toContain('data-layer="room-backdrop"');
    expect(live).toContain('width:max(100%, 100cqw)');
    expect(live.match(/<svg [^>]*viewBox="([^"]+)"/)?.[1])
      .toBe(original.match(/<svg [^>]*viewBox="([^"]+)"/)?.[1]);
    expect(positions(live).size).toBeGreaterThan(0);
    expect(positions(live)).toEqual(positions(original));
    expect(original).not.toContain('data-layer="room-backdrop"');
    expect(render(1, [], false, true)).not.toContain('data-layer="room-backdrop"');
    expect(render(undefined, [], true, true)).not.toContain('data-layer="room-backdrop"');
  }
});

it('벽 무늬를 뒤집는 경계에는 여유를 두고 걸레받이는 벽 전체에 한 번만 그린다', () => {
  const html = sceneFor(5)(undefined, [], false, true);
  const tile = html.match(/<pattern [^>]*-wall"[^>]*width="([\d.]+)"/);
  const strip = html.match(/<g id="[^"]+-strip"><svg width="([\d.]+)"/);
  expect(Number(strip?.[1]) * 2).toBeGreaterThan(Number(tile?.[1]));
  expect(html.match(/fill="url\(#[^"]+-skirting\)"/g)).toHaveLength(1);
});

describe('결산 책장', () => {
  it('주인의 비공개 원본에는 잠금 표시를 더하고 방문자에게는 제목·그림·상세 링크를 가린다', () => {
    const owner = sceneFor(3, false, { is_public: false, art: '/private.webp' })();
    expect(owner).toContain('data-private-lock="owner"');
    expect(owner).toContain('data-book-id="0"');
    expect(owner).toContain('private.webp');
    expect(owner).toContain('book-0 · 나만 보기');
    const masked = sceneFor(3, false, { is_masked: true, art: '/private.webp' })();
    expect(masked).toContain('role="group" aria-label="서재"');
    expect(masked).toContain('data-private-lock="masked"');
    expect(masked.match(/data-masked-book=/g)).toHaveLength(1);
    expect(masked).toContain('role="img" aria-label="비공개 도서"');
    expect(masked).not.toMatch(/book-0|private\.webp|data-book-id="0"/);
    for (const art of [null, '/missing.webp']) {
      const visible = sceneFor(3, false, { art })();
      expect(visible).not.toContain('data-masked-book');
      expect(visible).not.toContain('data-private-lock');
      expect(visible).toContain('data-book-id="0"');
    }
  });

  it('공유 이미지에서는 비공개 완독 책도 권수에 포함하고 원본 대신 잠긴 커버를 그린다', () => {
    const original: ShelfBook = {
      id: 'secret-id', title: 'secret-title', kind: 'cover', w: 145, h: 210,
      color: '#659', art: '/secret.webp', is_public: false, completedOn: '2026-01-01',
    };
    const shared = toSharedShelfBooks([original], []);
    const html = renderToStaticMarkup(
      <LibraryScene
        label='서재'
        plan={planRoomWithShelfTastes(shared, {}, [])}
        avatar='none'
        background='/sea.webp'
        minutes={720}
        showClock={false}
        props={DEFAULT_PROPS}
        card={{ ownerName: '예시', year: 2026, yearCount: shared.length, totalCount: shared.length, yearBook: null }}
      />
    );
    expect(html).toContain('2026년 1권 · 지금까지 1권 다 읽음');
    expect(html).toContain('data-private-lock="masked"');
    expect(html).not.toContain('secret');
  });

  it('비공개 책만 있는 달의 카드에는 제목이나 대체 이미지 없이 잠긴 커버와 권수를 그린다', () => {
    const html = renderToStaticMarkup(
      <TimelapseBadge
        month={1}
        yearCount={1}
        cumulative={1}
        profile={{ name: '예시', photo: null }}
        books={[{ id: 'masked-replay-0', title: '비공개 도서', masked: true, cover: '/private.webp', color: '#cbbfae' }]}
      />
    );
    expect(html).toContain('1월 · 1권');
    expect(html).toContain('data-private-lock="masked"');
    expect(html).not.toMatch(/private\.webp|data-replay-title-cover/);
  });

  it.each([false, true])('확장 PNG에는 전체 책장과 하단 카드를 세로 구도에 함께 담는다 (브라운 %s)', (brown) => {
    const scene = sceneFor(500, brown);
    const live = scene();
    const image = scene(undefined, [], true);
    expect(image).toContain('viewBox="0 0 540 960"');
    expect(image).toMatch(/data-layer="panoramic-floor"[^>]+height="506"/);
    expect(image.match(/data-layer="share-card"/g)).toHaveLength(1);
    expect(image).toContain('예시의 서재');
    expect(image).toContain('2026년 42권 · 지금까지 500권 다 읽음');
    expect(positions(image)).toEqual(positions(live));
    expect(live).not.toContain('data-layer="share-card"');
  });

  it('확장 재생에서 바닥을 끝까지 이어 그리고 단색 띠를 두지 않는다', () => {
    const scene = sceneFor(500);
    expect(scene()).toMatch(/data-layer="panoramic-floor"[^>]+height="266"/);
    for (const step of [0, 12, 13, 14, 15]) {
      const html = scene(step);
      expect(html).toMatch(/data-layer="panoramic-floor"[^>]+height="506"/);
      expect(html).not.toContain('<rect y="760" width="540" height="200"');
    }
    expect(sceneFor(5)(12)).not.toContain('data-layer="panoramic-floor"');
  });

  it.each([
    [5, false], [48, false], [96, false],
    [288, false], [288, true], [500, false], [500, true],
  ] as const)('%i권은 첫 등장부터 12월 낮·밤과 결산·후기까지 공개 서재의 자리를 유지한다 (브라운 %s)', (count, brown) => {
    const scene = sceneFor(count, brown);
    const final = positions(scene(12));
    const current = positions(scene());
    expect(final).toEqual(current);
    for (const i of [13, 14, 15]) {
      const cut = scene(i);
      expect(positions(cut)).toEqual(current);
      expect(cut).not.toContain('data-arrival-delay');
    }
    expect(final.size).toBe(count);
    for (let month = 0; month <= 12; month++) {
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

  it.each([false, true])('획득한 달에 세 번째 책과 같은 시각에 소품이 등장한다 (브라운 %s)', (brown) => {
    const items: ShelfTasteId[] = ['candle', 'brushes', 'hourglass'];
    const scene = sceneFor(288, brown, undefined, items);
    const placed = (html: string) => [...html.matchAll(/data-taste="([^"]+)"[^>]*transform="([^"]+)"/g)]
      .map(([, id, transform]) => [id, transform]);
    const current = scene();
    const final = placed(current);
    expect(final.map(([id]) => id).sort()).toEqual([...items].sort());
    expect(placed(scene(12, []))).toEqual([]);
    expect(placed(scene(0, []))).toEqual([]);
    const seen = new Set<number>();
    const slots = positions(current);
    for (const month of [0, 1, 3, 4, 5, 7, 8, 12, 15]) {
      const earned = items.filter((_, i) => triggerIndices[i] < month * 24);
      const html = scene(month, earned);
      const animated = [...html.matchAll(/data-arrival-delay="(\d+)"[^>]*>(?:<g [^>]*data-taste="([^"]+)")?/g)];
      for (const [i, id] of earned.entries()) {
        const earnedBookId = triggerIndices[i];
        const book = html.match(new RegExp('data-arrival-delay="(\\d+)"[^>]*data-book-id="' + earnedBookId + '"'));
        expect(animated.find((m) => m[2] === id)?.[1]).toEqual(book?.[1]);
      }
      const visible = placed(html);
      expect(visible).toHaveLength(earned.length);
      seen.add(visible.length);
      for (const item of visible) expect(final).toContainEqual(item);
      for (const [id, slot] of positions(html)) expect(slot).toBe(slots.get(id));
      if (month >= 12) expect(visible).toEqual(final);
    }
    expect([...seen]).toEqual([0, 1, 2, 3]);
  });

  it.each([96, 288, 500])('%i권 서재에서 획득한 취향 소품 15종을 누락이나 중복 없이 표시한다', (count) => {
    const genres = [
      '소설', '예술', '인문', '경제', '시집', '미술', '천문학', '에세이',
      '컴퓨터', '요리', '과학', '여행', '여행 에세이', '식물', '웹 개발',
    ];
    const books = Array.from({ length: count }, (_, i): ShelfBook => ({
      id: String(i), title: 'book-' + i, kind: 'spine', w: count === 500 ? 60 : 32,
      h: 210, color: '#659', art: null, is_public: true,
      category: genres[Math.floor(i * genres.length / count)],
    }));
    const earned = unlockedTastes(books);
    const items = earnedShelfProps(earned);
    const ids = earned.map(({ id }) => id);
    const options = {
      reserveDeskCalendar: true, reserveTravelMap: true,
      reserveProps: shelfPropReservations(ids.filter((id) => !isShelfTaste(id)), undefined, false),
    };
    const center = planRoomWithShelfTastes(books, options, items);
    for (const brown of [false, true]) {
      const wide = center.remainder.length
        ? planWideRoom(books, brown ? walnutBookcase : blueBookcase, options, items)
        : undefined;
      const html = renderToStaticMarkup(
        <LibraryScene
          label='서재'
          roomStyle={brown ? 'brown' : 'blue'}
          tastes={ids}
          earnedProps={earned}
          plan={wide?.plan ?? center}
          expandedBookcase={wide?.expanded}
          showExpansion={Boolean(wide)}
          avatar='none'
          background='/sea.webp'
          minutes={720}
          showClock={false}
          props={DEFAULT_PROPS}
        />
      );
      const shown = [...html.matchAll(/data-taste="([^"]+)"/g)].map((match) => match[1]);
      expect(shown.sort()).toEqual(TASTE_RULES.map(({ id }) => id).sort());
      expect(html.match(/data-book="real"/g)).toHaveLength(count);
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
