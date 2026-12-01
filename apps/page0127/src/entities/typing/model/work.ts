import type { TypingChapter, TypingPassage, TypingPictureKey } from './types';

/**
 * 필사 "작품" — 어린 왕자 하나였던 필사 화면을 여러 작품이 같이 쓰게 하는 설정(2026-12-01 크리스마스 캐럴).
 *
 * 왜 작품을 객체로 넘기는가
 *   예전엔 화면·저장 액션이 `FULL_SHEETS`(어린 왕자) 같은 상수를 직접 import 했다.
 *   그러면 작품을 하나 늘릴 때마다 화면을 복사해야 한다. 대신 페이지(서버)가 작품을 골라
 *   "쪽 목록 + 이름표"를 만든 뒤 props 로 내려 준다 — 같은 화면, 다른 내용(의존성 주입).
 *
 * id 는 DB typing_records.work / typing_guest_scores.work 와 같다. 한타·영타는 타수 기준이 달라서
 * (한글은 자모를 세고 영어는 글자를 센다) 작품 id 를 나눠 랭킹도 따로 낸다(HJ 2026-12-01 A안).
 */
export const TYPING_WORK_IDS = [
  'little-prince',
  'christmas-carol-ko',
  'christmas-carol-en',
] as const;
export type TypingWorkId = (typeof TYPING_WORK_IDS)[number];
export type TypingLang = 'ko' | 'en';
export type TypingTheme = 'dickens';
export type TypingFace = 'base' | 'focus' | 'happy' | 'sad';

/**
 * 작품 그림 — public/ 아래 주소.
 * 표지는 정지 그림을 먼저 그리고 load 뒤 움직이는 그림으로 바꾼다(LCP, 2026-11-30 — TypingHero).
 */
export type TypingArt = {
  hero: { still: string; animated: string | null; alt: string };
  /** 표정 그림 주소 앞부분 — `${faces}${face}.webp` (150×150 도트). 없으면 도트 촛불 */
  faces: string | null;
  /** 결과 공유 그림(satori)용 기쁜 얼굴 PNG — public/og/ 안의 파일 이름. 없으면 숫자 칸만 */
  storyFace: string | null;
};

export const isTypingWorkId = (value: unknown): value is TypingWorkId =>
  typeof value === 'string' &&
  (TYPING_WORK_IDS as readonly string[]).includes(value);

/** 작품 원고 — content/ 파일이 이 모양으로 내보낸다 */
export type TypingWorkSource = {
  id: TypingWorkId;
  lang: TypingLang;
  /** 화면에 쓰는 책 이름 — '어린 왕자' */
  title: string;
  /** 필사 페이지 주소 — '/typing/little-prince' */
  path: string;
  /** 공유 링크·공유 그림 주소에 붙일 쿼리 — 같은 페이지에서 언어를 고르는 작품만('lang=en') */
  query?: string;
  /** 큰 묶음 이름 — '장' | '장면' */
  unit: '장' | '장면';
  /** 묶음별 짧은 이름(장면 제목) — 없으면 번호만 */
  chapterNames?: readonly string[];
  /** 전체 묶음 수 — 아직 번역 안 한 장은 목록에 '준비 중'으로 보인다 */
  totalChapters: number;
  chapters: TypingChapter[];
  famous: TypingPassage[];
  /** 화면 테마 — 'dickens' 는 디킨스의 런던 밤(짙은 초록·금색 눈·버건디, HJ 2026-12-01 C안). 없으면 기본 */
  theme?: TypingTheme;
  /** 그림 — 작품마다 표지·캐릭터가 다르다. 없으면 그림 없이 그린다(새 그림이 오기 전) */
  art?: TypingArt;
  /**
   * 원문 장별 길이 — 번역이 덜 된 작품만. 안 한 장의 분량을 어림해 전체 진행도(%)를 낸다.
   * 다 들어간 작품은 비워 두면 실제 글자 수로 센다.
   */
  sourceLengths?: readonly number[];
};

/** 필사 화면 한 장 — 전문의 한 쪽이거나 명문장 한 대목 */
export type TypingSheet = {
  /** typing_records.page_key 와 같다: '장-쪽'(0부터) 또는 'f:아이디' */
  key: string;
  kind: 'page' | 'famous';
  text: string;
  picture?: TypingPictureKey;
  /** 머리줄 "2장 3쪽" / "장면 1 · 3쪽" */
  title: string;
  /** 시계 칸 "3쪽 / 2장 총 13쪽" */
  counter: string;
  chapter: number | null;
};

/** 장(장면) 고르기 목록의 한 줄 */
export type TypingChapterInfo = {
  no: number;
  /** "2장" / "장면 2" */
  short: string;
  /** 목록에 보일 이름 — "2장" / "장면 2 · 기부를 청하는 신사들" */
  label: string;
  /** 번역이 끝나 쓸 수 있는가 */
  open: boolean;
};

/**
 * 화면에 내려 주는 작품 — 직렬화할 수 있는 값만(서버 컴포넌트 → 클라이언트 props).
 * 함수는 담지 않는다: 클라이언트 컴포넌트 props 로는 함수를 넘길 수 없다.
 */
export type TypingWork = {
  id: TypingWorkId;
  lang: TypingLang;
  title: string;
  path: string;
  /** 공유 링크(언어까지) — '/typing/christmas-carol?lang=en' */
  sharePath: string;
  /** 결과 공유 그림 주소의 앞부분(쿼리는 화면이 덧붙인다) */
  storyImagePath: string;
  /** 공유 그림 주소에 함께 실을 쿼리('lang=en') — 없으면 '' */
  query: string;
  unit: '장' | '장면';
  chapters: TypingChapterInfo[];
  fullSheets: TypingSheet[];
  famousSheets: TypingSheet[];
  /** 전체 분량(글자 수) — 번역이 덜 된 작품은 어림 */
  totalChars: number;
  /** 화면 테마(없으면 기본) — 필사 창·표지에 data-theme 로 붙는다 */
  theme: TypingTheme | null;
  art: TypingArt | null;
};

export const pageKey = (chapter: number, index: number) =>
  `${chapter}-${index}`;
export const famousKey = (id: string) => `f:${id}`;

/**
 * 쪽 묶기 — 원고는 약 240자씩 끊어 두었지만, 화면 줄이 넓어서(글자 폭으로 줄바꿈) 한 쪽이 두 줄이면 끝났다
 * (HJ 11/25 "장수가 너무 짧은거 아냐?"). 그래서 이어지는 쪽을 SHEET_TARGET 자 안에서 합친다.
 * 그림이 붙은 쪽은 그림이 쪽 끝에 와야 하므로 그 쪽에서 묶음을 닫는다.
 */
const SHEET_TARGET = 520;

type Page = TypingChapter['pages'][number];

const mergePages = (pages: Page[]): Page[] => {
  const out: Page[] = [];
  let buf: Page | null = null;
  for (const page of pages) {
    if (buf && buf.text.length + 1 + page.text.length <= SHEET_TARGET) {
      buf = { text: `${buf.text} ${page.text}`, picture: page.picture };
    } else {
      if (buf) out.push(buf);
      buf = { ...page };
    }
    if (buf.picture) {
      out.push(buf);
      buf = null;
    }
  }
  if (buf) out.push(buf);
  return out;
};

const shortOf = (unit: TypingWorkSource['unit'], no: number) =>
  unit === '장' ? `${no}장` : `장면 ${no}`;

/** 원고 → 화면에 내려 줄 작품. 서버에서 한 번 만들어 둔다(content/works.ts) */
export const buildTypingWork = (source: TypingWorkSource): TypingWork => {
  const fullSheets: TypingSheet[] = source.chapters.flatMap((chapter) => {
    const pages = mergePages(chapter.pages);
    const short = shortOf(source.unit, chapter.no);
    const sep = source.unit === '장' ? ' ' : ' · ';
    return pages.map((page, index) => ({
      key: pageKey(chapter.no, index),
      kind: 'page' as const,
      text: page.text,
      picture: page.picture,
      title: `${short}${sep}${index + 1}쪽`,
      counter: `${index + 1}쪽 / ${short} 총 ${pages.length}쪽`,
      chapter: chapter.no,
    }));
  });

  const famousSheets: TypingSheet[] = source.famous.map((passage, index) => ({
    key: famousKey(passage.id),
    kind: 'famous',
    text: passage.text,
    title: `명문장 · ${passage.chapter} ${passage.label}`,
    counter: `${index + 1}쪽 / 총 ${source.famous.length}쪽`,
    chapter: null,
  }));

  const openNos = new Set(source.chapters.map((c) => c.no));
  const chapters = Array.from(
    { length: source.totalChapters },
    (_, i) => i + 1
  ).map((no) => {
    const short = shortOf(source.unit, no);
    const name = source.chapterNames?.[no - 1];
    return {
      no,
      short,
      label: name ? `${short} · ${name}` : short,
      open: openNos.has(no),
    };
  });

  const query = source.query ?? '';
  return {
    id: source.id,
    lang: source.lang,
    title: source.title,
    path: source.path,
    sharePath: query ? `${source.path}?${query}` : source.path,
    storyImagePath: `${source.path}/story-image`,
    query,
    unit: source.unit,
    chapters,
    fullSheets,
    famousSheets,
    totalChars: estimateTotalChars(source, fullSheets),
    theme: source.theme ?? null,
    art: source.art ?? null,
  };
};

/**
 * 전체 분량 어림(글자 수).
 * 번역한 장은 실제 글자 수, 아직 안 한 장은 "번역한 장의 번역/원문 비율 × 원문 길이"로 어림한다.
 * 장이 추가될수록 저절로 정확해진다. 원문 길이가 없으면(다 들어간 작품) 실제 글자 수 그대로.
 */
const estimateTotalChars = (
  source: TypingWorkSource,
  fullSheets: TypingSheet[]
): number => {
  const translated = fullSheets.reduce((sum, s) => sum + s.text.length, 0);
  const lengths = source.sourceLengths;
  if (!lengths) return translated;
  const done = source.chapters.length;
  const sourceDone = lengths.slice(0, done).reduce((a, b) => a + b, 0);
  const sourceRest = lengths.slice(done).reduce((a, b) => a + b, 0);
  if (sourceDone === 0) return translated;
  return Math.round(translated + (sourceRest * translated) / sourceDone);
};
