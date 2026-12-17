import { renderToStaticMarkup } from 'react-dom/server';

import { expect, it } from 'vitest';

import { BingoProgress } from './BingoProgress';
import { sizes, winningLines } from './board';

function render(size: number, marked: boolean[]) {
  const wins = winningLines(marked).length;
  const html = renderToStaticMarkup(
    <BingoProgress
      size={size}
      read={marked.filter(Boolean).length}
      wins={wins}
      challenge={false}
    />
  );
  expect(html.match(/data-filled=/g)).toHaveLength(2 * size + 2);
  expect(html.match(/data-filled="true"/g) ?? []).toHaveLength(wins);
  expect(html.includes('BINGO!')).toBe(wins > 0);
  return html;
}

it.each(sizes)(
  '%i열은 읽은 권수가 아니라 완성한 줄마다 도트를 하나씩 채운다',
  (size) => {
    const marked = Array<boolean>(size * size).fill(false);
    expect(render(size, marked)).toContain('0 빙고');
    marked.fill(true, 0, size);
    expect(render(size, marked)).toContain('1 빙고');
    marked.fill(true);
    marked[marked.length - 1] = false;
    const last = render(size, marked);
    expect(last).toContain('완주까지 1권');
    expect(last).toContain(size * 2 - 1 + ' 빙고');
    marked[marked.length - 1] = true;
    const finished = render(size, marked);
    expect(finished).toContain(size * 2 + 2 + ' 빙고');
    expect(finished).not.toContain('완주까지');
    marked[0] = false;
    expect(render(size, marked)).toContain('완주까지 1권');
  }
);
