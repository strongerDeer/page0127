import { OFFICIAL_USERNAME } from '@/entities/profile/model/officialLibrary';

export const RECOMMENDATIONS_VIEW = 'recommendations';
export const RECOMMENDATIONS_TITLE = '추천받은 인생책';
export const RECOMMENDATIONS_INTRO = '누군가의 인생책을 빌려 읽습니다';
export const RECOMMENDATIONS_PATH = `/${OFFICIAL_USERNAME}?year=${RECOMMENDATIONS_VIEW}`;
export const RECOMMENDATIONS_OG_PATH = `/${OFFICIAL_USERNAME}/recommendations-og`;
