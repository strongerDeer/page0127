import {
  buildTypingWork,
  type TypingLang,
  type TypingWork,
  type TypingWorkId,
} from '../model/work';
import {
  CHRISTMAS_CAROL_EN_CHAPTERS,
  CHRISTMAS_CAROL_EN_FAMOUS,
  CHRISTMAS_CAROL_SCENE_NAMES,
} from './christmasCarolEn';
import {
  CHRISTMAS_CAROL_KO_CHAPTERS,
  CHRISTMAS_CAROL_KO_FAMOUS,
} from './christmasCarolKo';
import {
  LITTLE_PRINCE_CHAPTERS,
  LITTLE_PRINCE_FAMOUS,
  LITTLE_PRINCE_SOURCE_LENGTHS,
  LITTLE_PRINCE_TOTAL_CHAPTERS,
  LITTLE_PRINCE_WORK,
} from './littlePrince';

/**
 * 필사 작품 목록 — 서버(페이지·서버 액션·공유 그림)만 import 한다.
 *
 * 클라이언트 컴포넌트가 이 파일을 import 하면 모든 작품 본문이 브라우저 번들에 실린다.
 * 그래서 페이지가 getTypingWork() 로 한 작품만 골라 props 로 내려 준다.
 */
export const CHRISTMAS_CAROL_PATH = '/typing/christmas-carol';

const WORKS: Partial<Record<TypingWorkId, TypingWork>> = {
  [LITTLE_PRINCE_WORK]: buildTypingWork({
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
  }),
  'christmas-carol-en': buildTypingWork({
    id: 'christmas-carol-en',
    lang: 'en',
    title: '크리스마스 캐럴',
    path: CHRISTMAS_CAROL_PATH,
    query: 'lang=en',
    theme: 'dickens',
    // 표지·표정 4종: HJ가 만든 스크루지(12/1, gpt-prompts-scrooge.md)
    art: {
      hero: {
        still: '/typing/carol/hero-1080.webp',
        animated: '/typing/carol/hero-typing.webp',
        alt: '촛불 아래 타자기를 치는 스크루지',
      },
      faces: '/typing/carol/face-',
      storyFace: 'typing-carol-happy.png',
    },
    unit: '장면',
    chapterNames: CHRISTMAS_CAROL_SCENE_NAMES,
    totalChapters: CHRISTMAS_CAROL_SCENE_NAMES.length,
    chapters: CHRISTMAS_CAROL_EN_CHAPTERS,
    famous: CHRISTMAS_CAROL_EN_FAMOUS,
  }),
  // 한국어 번역(12/1 page0127. 번역) — 영어 판과 그림·장면 나눔이 같고, 진행도·랭킹만 따로 센다
  'christmas-carol-ko': buildTypingWork({
    id: 'christmas-carol-ko',
    lang: 'ko',
    title: '크리스마스 캐럴',
    path: CHRISTMAS_CAROL_PATH,
    query: 'lang=ko',
    theme: 'dickens',
    art: {
      hero: {
        still: '/typing/carol/hero-1080.webp',
        animated: '/typing/carol/hero-typing.webp',
        alt: '촛불 아래 타자기를 치는 스크루지',
      },
      faces: '/typing/carol/face-',
      storyFace: 'typing-carol-happy.png',
    },
    unit: '장면',
    chapterNames: CHRISTMAS_CAROL_SCENE_NAMES,
    totalChapters: CHRISTMAS_CAROL_SCENE_NAMES.length,
    chapters: CHRISTMAS_CAROL_KO_CHAPTERS,
    famous: CHRISTMAS_CAROL_KO_FAMOUS,
  }),
};

/** 열려 있는 작품만 돌려준다(번역 전 작품은 undefined) */
export const getTypingWork = (id: TypingWorkId): TypingWork | undefined =>
  WORKS[id];

/** 크리스마스 캐럴 — 고를 수 있는 언어(한글 먼저 → 기본은 한글) */
export const christmasCarolLangs = (): TypingLang[] =>
  (['ko', 'en'] as const).filter((lang) =>
    Boolean(WORKS[`christmas-carol-${lang}`])
  );

/** 작품 + 쪽 열쇠 → 쪽. 서버 액션·공유 그림이 "본문에 있는 쪽인가"를 확인할 때 */
export const findTypingSheet = (workId: unknown, key: unknown) => {
  if (typeof workId !== 'string' || typeof key !== 'string') return null;
  const work = WORKS[workId as TypingWorkId];
  if (!work) return null;
  const sheet =
    work.fullSheets.find((s) => s.key === key) ??
    work.famousSheets.find((s) => s.key === key);
  return sheet ? { work, sheet } : null;
};
