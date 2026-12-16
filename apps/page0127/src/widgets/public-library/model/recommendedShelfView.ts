import { OFFICIAL_USERNAME } from '@/entities/profile/model/officialLibrary';

export const RECOMMENDATIONS_VIEW = 'recommendations';
export const RECOMMENDATIONS_TITLE = '추천받은 인생책';
export const RECOMMENDATIONS_INTRO = '누군가의 인생책을 빌려 읽습니다';
export const RECOMMENDATIONS_PATH = `/${OFFICIAL_USERNAME}?year=${RECOMMENDATIONS_VIEW}`;
export const RECOMMENDATIONS_OG_PATH = `/${OFFICIAL_USERNAME}/recommendations-og`;

export const resolveLibrarySpecialTabs = ({
  isOfficialLibrary,
  isOwnProfile,
  year,
}: {
  isOfficialLibrary: boolean;
  isOwnProfile: boolean;
  year?: string | null;
}) => {
  const showWishlist = isOwnProfile && !isOfficialLibrary;

  return {
    showWishlist,
    isWishlistView: showWishlist && year === 'wishlist',
    // 예전 공식 서재의 탭 주소도 공개 추천 목록으로 연다.
    isRecommendationsView:
      isOfficialLibrary &&
      (year === RECOMMENDATIONS_VIEW || year === 'wishlist'),
  };
};
