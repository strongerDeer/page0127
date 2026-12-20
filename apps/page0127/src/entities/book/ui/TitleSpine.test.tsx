import { renderToStaticMarkup } from 'react-dom/server';

import { expect,it } from 'vitest';

import { TitleSpine } from './TitleSpine';

const draw = (title: string, scale: number) =>
  renderToStaticMarkup(
    <TitleSpine title={title} w={15 * scale} h={188 * scale} color='#000b62' />
  );

it('같은 책은 선반 축척이 달라도 제본 선과 제목의 위치 및 여백이 같다', () => {
  const title = '왜 나는 이 사람을 따르는가';
  const design = (scale: number) => draw(title, scale).split('viewBox=')[1];
  expect(design(1)).toBe(design(0.18));
  expect(design(1)).not.toContain('…');
  const centers = [...design(1).matchAll(/<tspan [^>]*y="([0-9.]+)"/g)].map(
    (m) => Number(m[1])
  );
  expect(centers[0]).toBeGreaterThan(145);
  expect(centers.at(-1)).toBeLessThan(805);
});
it.each([
  ['7', ['7']],
  ['90', ['90']],
  ['100', ['1', '0', '0']],
] as const)('숫자 %s의 방향을 유지한다', (digits, expected) => {
  const svg = draw(digits, 1);
  expect(svg).not.toContain('rotate');
  expect(
    [...svg.matchAll(/<tspan [^>]*>([^<]+)<\/tspan>/g)].map((m) => m[1])
  ).toEqual(expected);
});
