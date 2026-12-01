import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * 안전망: 표지가 주인공인 페이지가 robots 를 직접 적어 noimageindex 를 잃지 않는지 검사한다.
 *
 * (public) 레이아웃이 robots: coverPageRobots() 를 주지만, Next.js metadata 는 얕게 병합돼서
 * 하위 페이지가 `robots: { index: false }` 처럼 직접 적으면 noimageindex 가 조용히 사라진다.
 * 빠뜨려도 에러가 없고 몇 주 뒤 이미지 검색에서야 드러나므로 소스로 지킨다.
 */

const APP_DIR = fileURLToPath(new URL('.', import.meta.url));
const COVER_PAGE_DIRS = ['(public)', '(static)/books/info'];

const listTsx = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return listTsx(path);
    return /\.tsx?$/.test(name) && !name.includes('.test.') ? [path] : [];
  });

describe('표지 페이지 robots', () => {
  const files = COVER_PAGE_DIRS.flatMap((dir) => listTsx(join(APP_DIR, dir)));

  it('robots 를 객체로 직접 적지 않고 coverPageRobots 로 만든다', () => {
    const offenders = files
      .filter((file) => /robots:\s*\{/.test(readFileSync(file, 'utf8')))
      .map((file) => relative(APP_DIR, file));
    expect(offenders).toEqual([]);
  });

  it('(public) 레이아웃이 noimageindex 기본값을 준다', () => {
    const layout = readFileSync(join(APP_DIR, '(public)/layout.tsx'), 'utf8');
    expect(layout).toMatch(/robots:\s*coverPageRobots\(\)/);
  });
});
