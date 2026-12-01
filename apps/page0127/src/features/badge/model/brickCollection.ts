import type { Book } from '@/entities/book';

/**
 * 벽돌책 컬렉션 — 직접 고른 벽돌책 10권 (2026-12-01 HJ 확정)
 *
 * 판본이 많아 ISBN 목록 대신 **제목+저자**로 알아본다 ('시간을 건너온 책'의
 * isClassicBook 과 같은 방식). 새 판본이 나와도 코드를 고칠 필요가 없다.
 *
 * 여러 권으로 나뉜 판본은 **마지막 권을 완독해야** 한 칸을 채운다.
 * - '하' 는 언제나 마지막 권
 * - 숫자 권은 그 작품의 대표 판본 권수(`volumes`)와 같을 때만 (2권짜리면 2, 3권짜리면 3)
 *
 * 쪽수가 {@link MIN_PAGES} 미만이면 뺀다. 같은 제목의 어린이·청소년 축약본
 * (240쪽 안팎, '돈키호테 2 : 엉뚱한 기사의…' 같은 권 표기 포함)과 그래픽판이
 * 저자까지 같아 제목만으로는 걸러지지 않기 때문이다. 대표 판본은 가장 얇은 권도 400쪽이 넘는다.
 * 쪽수를 모르는 책(null)은 막지 않는다 — 판단 근거가 없는데 빼면 정상 판본을 놓친다.
 */
export const BRICK_COLLECTION = [
  {
    id: 'guns-germs-steel',
    titles: ['총 균 쇠'],
    authors: ['다이아몬드', 'diamond'],
  },
  { id: 'cosmos', titles: ['코스모스'], authors: ['세이건', 'sagan'] },
  { id: 'sapiens', titles: ['사피엔스'], authors: ['하라리', 'harari'] },
  {
    id: 'selfish-gene',
    titles: ['이기적 유전자'],
    authors: ['도킨스', 'dawkins'],
  },
  {
    id: 'thinking-fast-and-slow',
    titles: ['생각에 관한 생각'],
    authors: ['카너먼', 'kahneman'],
  },
  {
    id: 'why-nations-fail',
    titles: ['국가는 왜 실패하는가'],
    authors: ['애쓰모글루', '아세모글루', 'acemoglu'],
  },
  {
    id: 'moby-dick',
    titles: ['모비 딕', '모비딕'],
    authors: ['멜빌', 'melville'],
    volumes: 2,
  },
  {
    id: 'crime-and-punishment',
    titles: ['죄와 벌'],
    authors: ['도스토옙스키', '도스토예프스키', 'dostoevsky'],
    volumes: 2,
  },
  {
    id: 'anna-karenina',
    titles: ['안나 카레니나', '안나 까레니나'],
    authors: ['톨스토이', '똘스또이', 'tolstoy'],
    volumes: 3,
  },
  {
    id: 'don-quixote',
    titles: ['돈키호테', '돈 끼호떼'],
    authors: ['세르반테스', 'cervantes'],
    volumes: 2,
  },
] as const satisfies readonly {
  id: string;
  titles: readonly string[];
  authors: readonly string[];
  volumes?: number;
}[];

export type BrickWorkId = (typeof BRICK_COLLECTION)[number]['id'];

export const BRICK_COLLECTION_SIZE = BRICK_COLLECTION.length;

const MIN_PAGES = 300;

const normalize = (value: string) =>
  value.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

/** "죄와 벌 1" · "죄와 벌 - 하" · "안나 카레니나 3 (무선)" → 제목과 권 표기 */
const splitVolume = (raw: string) => {
  // 판본 표기 (양장)·[큰글자] 를 지우고, 부제(" : ...")는 뗀다.
  // " - 상/하" 는 권 표기라 부제로 떼기 전에 먼저 읽는다.
  const cleaned = raw.replace(/\([^)]*\)|\[[^\]]*\]/g, ' ').trim();
  const dashed = cleaned.match(/^(.*?)\s+[-–—]\s+(상|중|하)\s*$/);
  if (dashed) return { title: dashed[1]!, volume: dashed[2]! };
  const base = cleaned.split(/\s+[-–—:]\s+|\s*:\s+/)[0]!.trim();
  const numbered = base.match(/^(.*\D)\s+(\d{1,2})$/);
  if (numbered) return { title: numbered[1]!, volume: numbered[2]! };
  return { title: base, volume: null };
};

/** 이 완독 기록이 채우는 벽돌책 작품 — 해당 없으면 null */
export const brickWorkOf = (
  book: Pick<Book, 'title' | 'author' | 'page_count'>
): BrickWorkId | null => {
  if (!book.author) return null;
  const { title, volume } = splitVolume(book.title);
  const normalizedTitle = normalize(title);
  const author = normalize(book.author.split(/[,，]/)[0]!);

  const work = BRICK_COLLECTION.find(
    (item) =>
      item.titles.some((alias) => normalize(alias) === normalizedTitle) &&
      item.authors.some((alias) => author.includes(normalize(alias)))
  );
  if (!work) return null;
  if (book.page_count !== null && book.page_count < MIN_PAGES) return null;

  if (volume === null || volume === '하') return work.id;
  const volumes = 'volumes' in work ? work.volumes : undefined;
  return volumes !== undefined && Number(volume) === volumes ? work.id : null;
};
