import { describe, expect, it } from 'vitest';

import { mapThumb } from './mapThumb';

const img = (src: string) => ({ src, width: 1080, height: 1350, alt: '' });

describe('mapThumb', () => {
  it('전체 그림이 있으면 전체 그림', () => {
    expect(
      mapThumb({ mapImage: img('/full.webp'), mapCards: [img('/1.webp')] })?.src
    ).toBe('/full.webp');
  });
  it('카드만 있으면 첫 카드', () => {
    expect(
      mapThumb({ mapImage: null, mapCards: [img('/1.webp'), img('/2.webp')] })
        ?.src
    ).toBe('/1.webp');
  });
  it('둘 다 없으면 null', () => {
    expect(mapThumb({ mapImage: null, mapCards: [] })).toBeNull();
  });
});
