import { renderToStaticMarkup } from 'react-dom/server';

import { expect, it } from 'vitest';

import { BingoProgress } from './BingoProgress';
import { sizes, winningLines } from './board';
import { boardProgress } from './progress';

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

it.each([true, false])(
  '도전 모드 여부 %s · 3빙고와 모든 칸 완주를 구분한다',
  (challenge) => {
    expect(boardProgress(3, 0, 0, challenge).hint).toBe('목표 3빙고');
    expect(boardProgress(3, 5, 2, challenge).hint).toBe('목표까지 1줄');
    expect(boardProgress(3, 6, 3, challenge)).toMatchObject({
      hint: '목표 달성',
      count: '6 / 9권',
    });
    expect(boardProgress(8, 22, 3, challenge).hint).toBe(
      challenge ? '모든 단계 완료' : '목표 달성'
    );
    expect(boardProgress(8, 64, 18, challenge).count).toBe('64권 완주');
  }
);
