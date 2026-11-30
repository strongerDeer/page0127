import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { renderOg } from '@/shared/lib/og/render';
import { STORY_SIZE } from '@/shared/lib/og/theme';
import { TypingStoryCard } from '@/shared/lib/og/TypingStoryCard';

import { FAMOUS_SHEETS, FULL_SHEETS } from '@/entities/typing';

import { MAX_CPM } from '@/features/typing/lib/recordCheck';

// 어린 왕자 온라인 필사 결과 스토리 이미지 (1080×1920) — 결과 창의 공유 버튼이 받아 간다(HJ 2026-11-30 A안).
//
// GET /typing/little-prince/story-image?k=<쪽 열쇠>&cpm=<타수>&acc=<정확도>&t=<초>
//
// 왜 주소에 숫자를 싣는가
// - 비회원도 공유한다 → 쿠키로 "이번 쪽 기록"을 읽을 수 없다. 그림에 필요한 것을 주소가 들고 와야 한다.
// - 원문 **글자**는 주소에 담지 않는다(오늘의 문장과 같은 이유 — 아무 글이나 로고 찍힌 그림이 된다).
//   쪽 열쇠(k)만 받고 글자는 서버가 원고에서 읽는다. 없는 열쇠는 404.
// - 숫자는 주소를 고치면 바뀐다. 그래서 범위만 막고(타수 1~MAX_CPM, 정확도 0~100, 시간 1초~2시간)
//   **순위는 그리지 않는다** — 꾸민 숫자가 "랭킹 1위"로 보이면 랭킹을 믿을 수 없다.
//
// DB 를 읽지 않는다 → 같은 주소면 늘 같은 그림이라 공개 캐시(renderOg 기본 1시간)에 올린다.
// runtime 을 지정하지 않는다 = Node.js 런타임 (next/og 번들이 Edge 한도를 넘는다 — theme.ts).

const MAX_SECONDS = 2 * 60 * 60;

const SHEETS = new Map(
  [...FULL_SHEETS, ...FAMOUS_SHEETS].map((sheet) => [sheet.key, sheet])
);

/** "12" 처럼 숫자만 쓴 정수인지 — Number('') === 0, Number('1e3') 같은 함정을 막는다 */
const toInt = (raw: string | null): number | null =>
  raw !== null && /^\d{1,5}$/.test(raw) ? Number(raw) : null;

const readKid = () =>
  `data:image/png;base64,${readFileSync(
    join(process.cwd(), 'public/og/typing-kid-happy.png')
  ).toString('base64')}`;

export const GET = (request: Request) => {
  const params = new URL(request.url).searchParams;
  const sheet = SHEETS.get(params.get('k') ?? '');
  const cpm = toInt(params.get('cpm'));
  const accuracy = toInt(params.get('acc'));
  const seconds = toInt(params.get('t'));

  if (!sheet) return new Response('없는 쪽', { status: 404 });
  if (
    cpm === null ||
    cpm < 1 ||
    cpm > MAX_CPM ||
    accuracy === null ||
    accuracy > 100 ||
    seconds === null ||
    seconds < 1 ||
    seconds > MAX_SECONDS
  ) {
    return new Response('잘못된 요청', { status: 400 });
  }

  return renderOg(
    <TypingStoryCard
      sheetTitle={sheet.title}
      text={sheet.text}
      cpm={cpm}
      accuracy={accuracy}
      seconds={seconds}
      kidSrc={readKid()}
    />,
    STORY_SIZE
  );
};
