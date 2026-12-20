import { renderToStaticMarkup } from 'react-dom/server';

import { describe, expect, it } from 'vitest';

import { BookSpineArt } from './BookSpineArt';

describe('자라는 서재 책등', () => {
  it('제본 칸에 원본 한 장만 아래 가운데 맞추고 여백은 단색으로 둔다', () => {
    const html = renderToStaticMarkup(
      <svg>
        <BookSpineArt src='/spine.jpg' slot={{ x: 1, y: 2, w: 3, h: 28 }} onError={() => {}} />
      </svg>
    );
    expect(html.match(/<image /g)).toHaveLength(1);
    expect(html).toContain('preserveAspectRatio="xMidYMax meet"');
    expect(html).toContain('<rect x="1" y="2" width="3" height="28" fill="#f6f4ef"');
    expect(html).not.toContain('data-spine-edges');
  });
});
