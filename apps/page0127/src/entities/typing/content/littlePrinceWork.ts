import { buildTypingWork } from '../model/work';
import {
  LITTLE_PRINCE_CHAPTERS,
  LITTLE_PRINCE_FAMOUS,
  LITTLE_PRINCE_SOURCE_LENGTHS,
  LITTLE_PRINCE_TOTAL_CHAPTERS,
  LITTLE_PRINCE_WORK,
} from './littlePrince';

// 서버와 필사 창에서 같은 쪽 번호와 본문을 쓴다. 다른 작품 원고는 포함하지 않는다.
export const littlePrinceWork = buildTypingWork({
  id: LITTLE_PRINCE_WORK,
  lang: 'ko',
  title: '어린 왕자',
  path: '/typing/little-prince',
  unit: '장',
  art: {
    hero: {
      still: '/typing/hero-typing-still.webp',
      animated: '/typing/hero-typing.webp',
      alt: '책상에서 타자기를 치는 아이',
    },
    faces: '/typing/kid-',
    storyFace: 'typing-kid-happy.png',
  },
  totalChapters: LITTLE_PRINCE_TOTAL_CHAPTERS,
  chapters: LITTLE_PRINCE_CHAPTERS,
  famous: LITTLE_PRINCE_FAMOUS,
  sourceLengths: LITTLE_PRINCE_SOURCE_LENGTHS,
});
