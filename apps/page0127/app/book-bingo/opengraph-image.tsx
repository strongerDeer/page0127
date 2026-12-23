import { renderOg } from '@/shared/lib/og/render';
import {
  OBJECT_TOP,
  STAGE_CENTER,
  StageCard,
  StageCrop,
  StageSlogan,
} from '@/shared/lib/og/StageCard';
import { OG_COLORS, OG_SIZE } from '@/shared/lib/og/theme';

// 독서인 빙고(/book-bingo)의 공유 그림 (2026-12-23)
//
// 이 페이지는 metadata.openGraph(제목·설명)를 직접 적는다. 그 순간 루트의 opengraph-image 가
// 함께 지워져 링크 미리보기에 그림이 없었다(Next 는 openGraph 객체를 통째로 갈아 끼운다 —
// 필사·badges·books/all 에서도 같은 일을 겪었다). 같은 폴더에 파일 규칙으로 두면
// Next 가 og:image·twitter:image 를 알아서 붙인다.
//
// 구성은 /updates 카드와 같다: 슬로건 아래 가운데에 빙고판을 세우고 아래는 흰 띠에서 잘린다.
// 칸 안은 글자 없이 비운다 — 문항은 판(edition)마다 바뀌고, 작게 줄이면 읽히지도 않는다.
// 뜨끔한 칸(파랑 점)만 몇 개 찍어 "눌러서 채우는 판"이라는 것만 보여 준다.
// 주소에 변수가 없고 DB 도 읽지 않아 빌드 때 한 번 그려진다.
//
// runtime 을 지정하지 않는다(= Node.js) — 이유는 app/opengraph-image.tsx 참조.

export const alt = '독서인 양심고백 빙고 | page0127.';
export const size = OG_SIZE;
export const contentType = 'image/png';

const COLUMNS = 4;
const CELL = 96;
const GAP = 10;
const BOARD_WIDTH = COLUMNS * CELL + (COLUMNS - 1) * GAP;

/** 뜨끔해서 눌러 둔 칸(0부터, 왼쪽 위에서 오른쪽으로) — 한 줄이 거의 찬 모양 */
const MARKED = new Set([0, 2, 5, 6, 7, 10, 13]);
const CELL_COUNT = 16;

const Cell = ({ marked }: { marked: boolean }) => (
  <div
    style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      width: CELL,
      height: CELL,
      borderRadius: 16,
      background: marked ? '#dbe7fb' : OG_COLORS.paper,
      border: `3px solid ${marked ? OG_COLORS.brand : '#c9d6ea'}`,
    }}
  >
    {marked && (
      <div
        style={{
          display: 'flex',
          width: 30,
          height: 30,
          borderRadius: 15,
          background: OG_COLORS.brand,
        }}
      />
    )}
  </div>
);

const Board = () => (
  <div
    style={{
      display: 'flex',
      flexWrap: 'wrap',
      position: 'absolute',
      left: STAGE_CENTER - BOARD_WIDTH / 2,
      top: OBJECT_TOP,
      width: BOARD_WIDTH,
      gap: GAP,
    }}
  >
    {Array.from({ length: CELL_COUNT }, (_, i) => (
      <Cell key={i} marked={MARKED.has(i)} />
    ))}
  </div>
);

const Image = () =>
  renderOg(
    <StageCard cta='빙고 해 보기'>
      <StageSlogan lines={['16칸 중 몇 개가', '내 얘기일까요?']} />
      <StageCrop>
        <Board />
      </StageCrop>
    </StageCard>
  );

export default Image;
