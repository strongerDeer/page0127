import { renderToStaticMarkup } from 'react-dom/server';

import { expect, it } from 'vitest';

import {
  badgeAtlasStyle,
  badgeCoverArt,
} from '@/features/badge/model/badgeCoverArt';

import { sizes } from './board';
import { ChallengeResult } from './ChallengeResult';

it.each(sizes)(
  '%i× 완주 화면은 첫 줄 배지 다음부터 각 단계의 서재 표지를 보여준다',
  (size) => {
    const wins = 2 * size + 2;
    const html = renderToStaticMarkup(
      <ChallengeResult
        challenge
        read={size * size}
        size={size}
        wins={wins}
        status='saved'
      />
    );
    const art = badgeCoverArt('bingo', sizes.indexOf(size) + 2);
    const { left, top } = badgeAtlasStyle(art);
    expect(html).toContain(`left:${left}`);
    expect(html).toContain(`top:${top}`);
    expect(html).toContain(`서재 배지 · ${size}×${size} ${size}빙고 달성`);
    expect(html).toContain(`${wins} 빙고`);
    expect(html.includes('모든 단계 완료')).toBe(size === 8);
  }
);

it.each(['saving', 'failed', 'conflict', 'demo'] as const)(
  '%s 상태에서는 계정 배지 획득을 표시하지 않는다',
  (status) => {
    const html = renderToStaticMarkup(
      <ChallengeResult challenge read={9} size={3} wins={8} status={status} />
    );
    expect(html).not.toContain('data-badge-book');
    expect(html).not.toContain('서재 배지');
    expect(html).toContain('8 빙고');
  }
);

it('지난 연도에는 그 판에서 완주한 단계의 표지를 보여준다', () => {
  const html = renderToStaticMarkup(
    <ChallengeResult challenge read={16} size={4} wins={10} status='archive' />
  );
  expect(html).toContain('서재 배지 · 4×4 4빙고 달성');
  expect(html).toContain('data-badge-book');
});

it.each([true, false])(
  '도전 모드 여부 %s · 6권으로 3줄이 되면 현재 권수와 배지를 함께 표시한다',
  (challenge) => {
    const html = renderToStaticMarkup(
      <ChallengeResult
        size={3}
        read={6}
        wins={3}
        status='saved'
        challenge={challenge}
      />
    );
    expect(html).toContain('서재 배지 · 3×3 3빙고 달성');
    expect(html).toContain('6 / 9권');
    expect(html).toContain(challenge ? '1단계' : '3×3');
    expect(html).not.toContain('9권 완주');
  }
);
