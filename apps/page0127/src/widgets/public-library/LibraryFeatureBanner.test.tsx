import { renderToStaticMarkup } from 'react-dom/server';

import { afterAll, describe, expect, it, vi } from 'vitest';

import {
  getLibraryFeatureArtworkSrc,
  LibraryFeatureBanner,
} from './LibraryFeatureBanner';

vi.hoisted(() => {
  vi.stubEnv('NEXT_DEPLOYMENT_ID', 'test-quality-assets');
});

afterAll(() => vi.unstubAllEnvs());

describe('서재 배너 이미지 preload', () => {
  it('배포 ID가 있을 때 화면의 이미지와 같은 URL을 사용한다', () => {
    const image = '/images/taste-types/type-how-world.webp';
    const src = getLibraryFeatureArtworkSrc(image);
    const html = renderToStaticMarkup(
      <LibraryFeatureBanner
        kind='me'
        title='나는?'
        description='내 첫인상 보기'
        actions={null}
        image={image}
      />
    );

    expect(src).toBe(`${image}?dpl=test-quality-assets`);
    expect(html).toContain(`src="${src}"`);
  });
});
