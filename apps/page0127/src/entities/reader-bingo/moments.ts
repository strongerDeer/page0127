import type { BingoSource } from './sources';

export const momentsTitle = '독서인 양심고백 빙고';

// 24×24 아이콘 경로와 줄바꿈을 화면(SVG)과 저장 이미지(Path2D)가 공유한다.
export const moments = [
  {
    text: '눈은 세 쪽\n읽었는데 뇌는\n아직 첫 줄',
    icon: 'M2 12Q12 -3 22 12Q12 27 2 12Z M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0M12 2V4M4 4L5.5 6M20 4L18.5 6',
  },
  {
    text: '오늘도 책을\n읽진 않고\n산책시켰다',
    icon: 'M8 6V5a4 3 0 0 1 8 0v1 M4 12a8 6 0 0 1 16 0v7q0 2-2 2H6q-2 0-2-2Z M8 21v-5q0-2 2-2h4q2 0 2 2v5M11 10h2',
  },
  {
    text: '밑줄 안 친\n문장이 더\n눈에 띈다',
    icon: 'M5 13L16 2l6 6-11 11-6-6ZM6 14l-4 5h6l2-1M11 21h10M13 5l6 6',
  },
  {
    text: '‘한 장만 더’\n했더니 새가\n울었다',
    icon: 'M2 16h20M6 16a6 6 0 0 1 12 0M12 3v3M3 7l2 2M21 7l-2 2M5 20h14',
  },
  {
    text: '예쁜 책갈피\n사놓고\n영수증을 끼운다',
    icon: 'M5 3l2 1.5L10 3l2 1.5L14 3l3 1.5L19 3v18l-3-2-4 2-4-2-3 2ZM9 9h6M9 13h4',
  },
  {
    text: '어제 본\n등장인물과\n오늘도 초면',
    icon: 'M3 20q0-6 6-6t6 6M13 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M16 5c0-3 6-3 6 .3 0 2-3 2.2-3 4.2M19 13h.01',
  },
  {
    text: '책 사는 취미와\n읽는 취미는\n별개다',
    icon: 'M2 3h3l3 12h11l3-9H6M10 19a1.3 1.3 0 1 1-2.6 0 1.3 1.3 0 1 1 2.6 0M20 19a1.3 1.3 0 1 1-2.6 0 1.3 1.3 0 1 1 2.6 0M11 10h5',
  },
  {
    text: '책 살 때만큼은\n미래의 나를\n믿는다',
    icon: 'M6 17a8 8 0 1 1 12 0ZM6 17l-2 4h16l-2-4M12 5q0 5 4 5-4 0-4 4 0-4-4-4 4 0 4-5Z',
  },
  {
    text: '카페에서\n책은 소품이고\n주연은 폰이다',
    icon: 'M3 9h14v5q0 6-7 6t-7-6ZM17 10h2q5 0 2 5-1 1-4 1M7 6c2-2-2-2 0-4M12 6c2-2-2-2 0-4',
  },
  {
    text: '좋은 문장은\n사진첩에\n영구 봉인했다',
    icon: 'M4 7h3l2-3h6l2 3h3q2 0 2 2v9q0 2-2 2H4q-2 0-2-2V9q0-2 2-2ZM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0M19 10h.01',
  },
  {
    text: '독서보다 남은\n쪽수 계산에\n진심이었다',
    icon: 'M7 2h10q2 0 2 2v16q0 2-2 2H7q-2 0-2-2V4q0-2 2-2ZM9 7h6M9 12h.01M12 12h.01M15 12h.01M9 16h.01M12 16h.01M15 16h.01',
  },
  {
    text: '누워서 읽다가\n책으로\n안면 강타.',
    icon: 'M2 7q5-2 10 1 5-3 10-1v12q-5-2-10 1-5-3-10-1ZM12 8v12M12 2v2M4 2l1 1M20 2l-1 1',
  },
  {
    text: '스포는 싫고\n결말은 미리\n보고 싶다',
    icon: 'M2 13q10-15 20 0-10 15-20 0ZM15 13a3 3 0 1 1-6 0 3 3 0 1 1 6 0M3 3l18 18',
  },
  {
    text: '완독의 기준은\n‘결말 해석’\n검색까지다',
    icon: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6M7 10l2 2 4-4',
  },
  {
    text: '기억력이\n나빠서 재독도\n초독이다',
    icon: 'M20 9A9 9 0 0 0 4 7L2 10M2 5v5h5M4 15a9 9 0 0 0 16 2l2-3M22 19v-5h-5',
  },
  {
    text: '책은 끝났는데\n나만 아직\n거기 산다',
    icon: 'M12 21C-8 8 7-2 12 7c5-9 20 1 0 14Z',
  },
];

export const titleLimit = 20;
export function validateTitle(value: unknown) {
  if (typeof value !== 'string' || !value.trim())
    return '빙고 제목을 입력해 주세요.';
  if (
    /\p{Cc}|[\u2028\u2029]/u.test(value) ||
    Array.from(value.trim()).length > titleLimit
  )
    return '제목은 한 줄로 20자까지 입력할 수 있어요.';
  return null;
}
export type Edition = {
  version: number;
  title: string;
  labels: string[];
  created_at: string;
};
export type ThreadPostStats = Omit<BingoTotals, 'counts'> & {
  code: string;
  label: string;
  createdAt: string;
  reach: number;
};
export type BingoMetrics = BingoTotals & {
  posts: ThreadPostStats[];
  sources: Record<BingoSource, BingoTotals>;
};
export type BingoTotals = {
  visitors: number;
  participants: number;
  guests: number;
  signups: number;
  downloads: number;
  counts: number[];
};
export const BINGO_COOKIE = 'p27_bingo';
export const validId = (value: unknown): value is string =>
  typeof value === 'string' &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(
    value
  );

export function normalizeLabel(value: string) {
  return value
    .normalize('NFC')
    .split(/\r?\n/)
    .map((line) => line.trim().replace(/[ \t]+/g, ' '))
    .join('\n');
}

// The longest lines fit seven Korean characters. Wide Latin capitals need less space than Hangul.
export function labelIssue(text: string) {
  const lines = normalizeLabel(text).split('\n');
  if (lines.length > 3 || lines.some((line) => !line))
    return '빈 줄 없이 1~3줄로 적어 주세요.';
  if (
    lines.some(
      (line) =>
        Array.from(line).reduce((n, c) => n + (c === ' ' ? 0.35 : 1), 0) > 7.45
    )
  )
    return '한 줄에 7자 정도로 줄이거나 줄을 나눠 주세요.';
  return null;
}

export function validateLabels(values: unknown): string | null {
  if (
    !Array.isArray(values) ||
    values.length !== 16 ||
    values.some((v) => typeof v !== 'string')
  )
    return '16개 문항이 필요해요.';
  const seen = new Set<string>();
  for (const [i, value] of values.entries()) {
    const error = labelIssue(value);
    if (error) return i + 1 + '번 · ' + error;
    const key = normalizeLabel(value).replace(/\s+/g, '').toLowerCase();
    if (seen.has(key)) return i + 1 + '번 문항이 다른 문항과 같아요.';
    seen.add(key);
  }
  return null;
}

export function rankLabels(labels: string[], counts: number[]) {
  return labels
    .map((text, index) => ({
      text,
      index,
      count: counts[index],
      rank: 1 + counts.filter((c) => c > counts[index]).length,
    }))
    .sort((a, b) => b.count - a.count || a.index - b.index);
}
