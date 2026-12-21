import { renderToStaticMarkup } from 'react-dom/server';

import { afterAll, describe, expect, it, vi } from 'vitest';

import {
  getLibraryFeatureArtworkSrc,
  LibraryFeatureBanner,
} from './LibraryFeatureBanner';
import { resolveLibraryFeatureBanner } from './model/featureBanner';

vi.hoisted(() => {
  vi.stubEnv('NEXT_DEPLOYMENT_ID', 'test-quality-assets');
});

afterAll(() => vi.unstubAllEnvs());

describe('서재 배너 이미지 preload', () => {
  it.each([
    {
      own: true,
      signedIn: true,
      count: 1,
      test: false,
      kind: 'taste',
      slug: 'character',
    },
    {
      own: false,
      signedIn: true,
      count: 5,
      test: true,
      kind: 'chemistry',
      slug: 'character',
    },
    {
      own: false,
      signedIn: true,
      count: 4,
      test: true,
      kind: 'me',
      slug: 'how-world',
    },
    {
      own: false,
      signedIn: false,
      count: 0,
      test: true,
      kind: 'me',
      slug: 'how-world',
    },
    {
      own: false,
      signedIn: true,
      count: 4,
      test: false,
      kind: null,
      slug: null,
    },
  ])(
    '표시할 배너 한 장을 고른다 ($kind)',
    ({ own, signedIn, count, test, kind, slug }) => {
      const banner = resolveLibraryFeatureBanner({
        isOwnProfile: own,
        isSignedIn: signedIn,
        compatibilityBookCount: count,
        showVisitorTasteTest: test,
        identityName: '인물 곁에 오래 머무는 사람',
      });
      expect(banner).toEqual(
        kind ? { kind, image: `/images/taste-types/type-${slug}.webp` } : null
      );
    }
  );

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
