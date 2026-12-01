import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { createAdminClient } from '@/shared/config/supabase/admin';
import { renderOg } from '@/shared/lib/og/render';
import { STORY_SIZE } from '@/shared/lib/og/theme';
import { TypingStoryCard } from '@/shared/lib/og/TypingStoryCard';

import { findTypingSheet } from '@/entities/typing/content/works';

import { MAX_CPM } from '../model/cpmLimit';
import { shareRankFor } from '../model/rankRows';

import type { TypingWorkId } from '@/entities/typing';

// 온라인 필사 결과 스토리 이미지 (1080×1920) — 결과 창의 공유 버튼이 받아 간다(HJ 2026-11-30 A안).
// 작품마다 주소는 다르고(app/(typing)/typing/<작품>/story-image) 그리는 일은 여기서 같이 한다(2026-12-01).
//
// GET <작품 주소>/story-image?k=<쪽 열쇠>&cpm=<타수>&acc=<정확도>&t=<초>[&j=1]
//
// 왜 주소에 숫자를 싣는가
// - 비회원도 공유한다 → 쿠키로 "이번 쪽 기록"을 읽을 수 없다. 그림에 필요한 것을 주소가 들고 와야 한다.
// - 원문 **글자**는 주소에 담지 않는다(오늘의 문장과 같은 이유 — 아무 글이나 로고 찍힌 그림이 된다).
//   쪽 열쇠(k)만 받고 글자는 서버가 원고에서 읽는다. 없는 열쇠는 404.
// - 숫자는 주소를 고치면 바뀐다. 그래서 범위만 막고(타수 1~MAX_CPM, 정확도 0~100, 시간 1초~2시간)
//   순위는 주소로 받지 않는다 — j=1(랭킹에 이름을 올렸다)일 때만 서버가 타수 랭킹을 읽어
//   "같은 쪽 + 같은 타수"가 1~3위에 있으면 넣는다(shareRankFor, HJ 2026-11-30). 가짜 1위는 못 만든다.
//
// 캐시: j 가 없으면 DB 를 안 읽어 같은 주소 = 같은 그림 → 공개 캐시 1시간.
//       j=1 은 순위가 바뀔 수 있어 5분만. 이름을 올리면 j 가 붙어 주소가 바뀌므로 순위 없는 옛 그림이 남지 않는다.

const MAX_SECONDS = 2 * 60 * 60;
const RANKED_CACHE_CONTROL = 'public, max-age=300, s-maxage=300';
/** 같은 타수가 여럿이면 3위 안에 4줄 넘게 있을 수 있어 조금 넉넉히 읽는다 */
const RANK_ROWS = 10;

/** 지금 타수 랭킹에서 이 결과의 순위(1~3위만). 못 읽으면 순위 없이 그린다 — 공유는 막지 않는다 */
const readShareRank = async (
  workId: TypingWorkId,
  pageKey: string,
  cpm: number
) => {
  try {
    const { data, error } = await createAdminClient().rpc(
      'get_typing_ranking',
      { p_work: workId, p_board: 'speed', p_limit: RANK_ROWS }
    );
    if (error) throw error;
    const rows = (
      (data ?? []) as { value: number; page_key: string | null }[]
    ).map((r) => ({ value: r.value, pageKey: r.page_key }));
    return shareRankFor(rows, pageKey, cpm);
  } catch (error) {
    console.error('필사 공유 순위 읽기 실패:', error);
    return null;
  }
};

/** "12" 처럼 숫자만 쓴 정수인지 — Number('') === 0, Number('1e3') 같은 함정을 막는다 */
const toInt = (raw: string | null): number | null =>
  raw !== null && /^\d{1,5}$/.test(raw) ? Number(raw) : null;

/** 작품의 기쁜 얼굴 PNG(public/ 기준 경로) → data URI. 그림이 아직 없는 작품은 null */
// 경로를 public/og 아래로 못박아야 빌드가 그 폴더만 함수에 싣는다.
// 변수 하나로 된 경로(join(cwd, file))는 Turbopack 이 "어디든 읽을 수 있다"고 보고 프로젝트 전체를 싣는다(빌드 경고).
const readFace = (file: string | null | undefined) =>
  file
    ? `data:image/png;base64,${readFileSync(join(process.cwd(), 'public', 'og', file)).toString('base64')}`
    : null;

export const typingStoryImageResponse = async (
  request: Request,
  workId: TypingWorkId
) => {
  const params = new URL(request.url).searchParams;
  const found = findTypingSheet(workId, params.get('k') ?? '');
  const cpm = toInt(params.get('cpm'));
  const accuracy = toInt(params.get('acc'));
  const seconds = toInt(params.get('t'));

  if (!found) return new Response('없는 쪽', { status: 404 });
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

  const { work, sheet } = found;
  const joined = params.get('j') === '1';
  const rank = joined ? await readShareRank(work.id, sheet.key, cpm) : null;

  return renderOg(
    <TypingStoryCard
      rank={rank}
      sheetTitle={sheet.title}
      text={sheet.text}
      cpm={cpm}
      accuracy={accuracy}
      seconds={seconds}
      kidSrc={readFace(work.art?.storyFace)}
      bookTitle={work.title}
      address={`page0127.com${work.path}`}
    />,
    STORY_SIZE,
    joined ? RANKED_CACHE_CONTROL : undefined
  );
};
