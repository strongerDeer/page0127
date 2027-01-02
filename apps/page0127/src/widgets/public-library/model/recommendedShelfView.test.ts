import { expect, it } from 'vitest';

import { resolveLibrarySpecialTabs } from './recommendedShelfView';

it.each([true, false])(
  '공식 서재에서 두 주소 모두 추천 탭을 연다 (소유자: %s)',
  (isOwnProfile) => {
    for (const year of ['wishlist', 'recommendations']) {
      expect(
        resolveLibrarySpecialTabs({
          isOfficialLibrary: true,
          isOwnProfile,
          year,
        })
      ).toEqual({
        showWishlist: false,
        isWishlistView: false,
        isRecommendationsView: true,
      });
    }
    expect(
      resolveLibrarySpecialTabs({
        isOfficialLibrary: true,
        isOwnProfile,
        year: '2026',
      })
    ).toEqual({
      showWishlist: false,
      isWishlistView: false,
      isRecommendationsView: false,
    });
  }
);

it('일반 서재에서는 방문자도 공개된 읽고 싶은 책 탭을 열 수 있다', () => {
  expect(
    resolveLibrarySpecialTabs({
      isOfficialLibrary: false,
      isOwnProfile: true,
      year: 'wishlist',
    })
  ).toEqual({
    showWishlist: true,
    isWishlistView: true,
    isRecommendationsView: false,
  });
  expect(
    resolveLibrarySpecialTabs({
      isOfficialLibrary: false,
      isOwnProfile: false,
      year: 'wishlist',
    })
  ).toEqual({
    showWishlist: true,
    isWishlistView: true,
    isRecommendationsView: false,
  });
});
