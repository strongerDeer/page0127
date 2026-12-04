import { balancedWrap, balanceLines } from './balanceLines';
import { fitCover, type FittedCoverSource } from './coverFit';
import { STAGE_BACKGROUND, STAGE_TEXT_SOFT } from './StageCard';
import {
  PANEL_RADIUS,
  STORY_CONTENT_BOTTOM,
  STORY_CONTENT_WIDTH,
  STORY_GUTTER,
  STORY_HEADER_TOP,
  STORY_HEADLINE_GAP,
  STORY_PANEL_TOP,
  StoryFooter,
} from './StoryCard';
import { EvidenceLabel } from './TasteStoryCard';
import { OG_COLORS, truncate } from './theme';

/** 파랑·흰 면의 경계 — 스토리 이미지 전부 같은 자리(STORY_PANEL_TOP) */
const PANEL_TOP = STORY_PANEL_TOP;

const AVATAR = 132;
/** 두 사진이 겹치는 폭 — 둘이 나란히 붙어 "한 쌍"으로 읽힌다 */
const AVATAR_OVERLAP = 36;
const NAME_MAX_WIDTH = 9;

const HEADLINE_SIZE = 88;
const HEADLINE_LINE_WIDTH =
  Math.floor((STORY_CONTENT_WIDTH / HEADLINE_SIZE) * 10) / 10 - 0.3;

/** 구간 한 줄 — 타입 이름 바로 아래(파란 면). 취향 스토리의 한 줄 요약과 같은 크기·줄 수 */
const TAGLINE_SIZE = 38;
const TAGLINE_LINES = 2;
const TOPIC_LIMIT = 3;
const TOPIC_MAX_WIDTH = 8;

export type CompatibilityPerson = {
  name: string;
  photoUrl: string | null;
};

export type CompatibilityStoryCardProps = {
  /** 공유하는 사람(나) — 왼쪽 */
  me: CompatibilityPerson;
  /** 상대 — 오른쪽 */
  target: CompatibilityPerson;
  /** 0-100 */
  score: number;
  /** 궁합 타입 이름 ("나란히 걷는 독서가") — 점수 구간으로 서버가 정한 이름 */
  typeName: string;
  /** 타입 한 줄 설명 */
  tagline: string;
  /** 공통 관심사 — 앞에서 몇 개만 */
  interests: string[];
  /** 서로에게 건네는 책 — 방향마다 한 권(공개 책만). 비면 칩과 점수만 그린다 */
  books: CompatibilityStoryBook[];
};

export type CompatibilityStoryBook = {
  /** "민지 → 나" — 누구 책장에서 누구에게 */
  direction: string;
  title: string;
  /** 미리 받아 크기를 읽은 표지(loadCover) — 못 받았으면 null */
  cover: FittedCoverSource | null;
  /** AI 추천 이유 — user1/user2 는 route 에서 이름으로 바꿔 온다 */
  reason: string;
};

/**
 * 건네는 책 한 줄 — 취향 스토리의 근거 책 줄(TasteStoryCard)과 같은 치수.
 * 표지는 높이를 맞추고 너비는 원본 비율(coverFit), 칸 폭은 고정이라 두 표지가 한 세로줄에 선다.
 */
const COVER_HEIGHT = 138;
const COVER_MAX_WIDTH = 120;
const COVER_SLOT = 104;
const BOOK_ROW_WIDTH = 860;
const BOOK_TEXT_GAP = 28;
const BOOK_TEXT_WIDTH = BOOK_ROW_WIDTH - COVER_SLOT - BOOK_TEXT_GAP;
const BOOK_GAP = 36;
const TITLE_SIZE = 36;
const REASON_SIZE = 27;
/** 한 줄 폭(한글 글자 수) — TasteStoryCard·QuoteStoryCard 와 같은 보정 */
const lineWidth = (fontSize: number, width: number) =>
  Math.floor((width / fontSize) * 1.04 * 10) / 10;

/** 한 사람의 사진 — 사진이 없으면 이름 첫 글자 */
const PairAvatar = ({
  person,
  offset,
}: {
  person: CompatibilityPerson;
  offset: number;
}) => {
  const frame = {
    display: 'flex',
    width: AVATAR,
    height: AVATAR,
    marginLeft: offset,
    borderRadius: AVATAR / 2,
    border: '6px solid #ffffff',
  } as const;

  return person.photoUrl ? (
    // satori 는 next/image 를 렌더하지 못한다 — 이 파일은 브라우저로 나가지 않는다
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={person.photoUrl}
      alt=''
      width={AVATAR}
      height={AVATAR}
      style={{ ...frame, objectFit: 'cover' }}
    />
  ) : (
    <div
      style={{
        ...frame,
        alignItems: 'center',
        justifyContent: 'center',
        background: OG_COLORS.paper,
        color: OG_COLORS.brand,
        fontSize: 56,
        fontWeight: 800,
      }}
    >
      {/* 서로게이트 쌍(이모지)을 반으로 자르지 않게 코드 포인트 단위로 뗀다 */}
      {[...person.name][0] ?? ''}
    </div>
  );
};

/**
 * 독서 케미 스토리 이미지 (1080×1920) — 케미 결과 화면의 공유 버튼.
 *
 * 12/4 HJ B안 "서로에게 건네는 책": AI 취향 스토리(TasteStoryCard)와 같은 틀.
 * 위 파란 무대: 두 사람 사진 + "AI 독서 케미 · 82점" + 타입 이름 + 구간 한 줄.
 * 아래 흰 면: 함께 좋아하는 주제 칩 → "서로에게 건네는 책" 머리 → 방향마다 한 권(표지·제목·이유 두 줄).
 * 예전엔 흰 면이 점수 + 구간 문장뿐이라 같은 점수대면 누구와 하든 카드가 같았다 —
 * 둘에게만 있는 건 "서로의 책장에서 고른 책"이라 그걸 올린다.
 * 위아래 250px 은 인스타가 덮는 자리, 흰 면 내용은 피드 4:5 로 잘리는 선(STORY_CONTENT_BOTTOM) 위.
 */
export const CompatibilityStoryCard = ({
  me,
  target,
  score,
  typeName,
  tagline,
  interests,
  books,
}: CompatibilityStoryCardProps) => {
  const headline = balanceLines(typeName, HEADLINE_LINE_WIDTH);
  const taglineLines = balancedWrap(
    tagline,
    lineWidth(TAGLINE_SIZE, STORY_CONTENT_WIDTH),
    TAGLINE_LINES
  );
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const shownTopics = interests.slice(0, TOPIC_LIMIT);
  // 건네는 책이 없으면(옛 분석·둘 다 비공개 책) 흰 면이 비니 점수를 크게 — 예전 모양
  const scoreAlone = books.length === 0;

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        position: 'relative',
        backgroundImage: STAGE_BACKGROUND,
      }}
    >
      {/* 흰 면 — 높이가 고정이라 누구의 케미든 경계가 같은 자리에 선다 */}
      <div
        style={{
          display: 'flex',
          position: 'absolute',
          top: PANEL_TOP,
          left: 0,
          right: 0,
          bottom: 0,
          borderTopLeftRadius: PANEL_RADIUS,
          borderTopRightRadius: PANEL_RADIUS,
          background: OG_COLORS.paper,
        }}
      />

      {/* 위 — 파란 면의 내용 */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          padding: `${STORY_HEADER_TOP}px ${STORY_GUTTER}px 0`,
          color: '#ffffff',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <PairAvatar person={me} offset={0} />
          <PairAvatar person={target} offset={-AVATAR_OVERLAP} />
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              marginLeft: 32,
            }}
          >
            {/* 점수는 꼬리표로 — 흰 면을 책에 내주고, 숫자는 이름 위 한 줄에서 읽힌다 */}
            <div
              style={{
                display: 'flex',
                fontSize: 30,
                fontWeight: 500,
                color: STAGE_TEXT_SOFT,
              }}
            >
              AI 독서 케미
              {!scoreAlone && (
                <div
                  style={{
                    display: 'flex',
                    marginLeft: 10,
                    fontWeight: 800,
                    color: '#ffffff',
                  }}
                >
                  {`· ${clamped}점`}
                </div>
              )}
            </div>
            <div style={{ display: 'flex', fontSize: 44, fontWeight: 800 }}>
              {`${truncate(me.name, NAME_MAX_WIDTH)} & ${truncate(
                target.name,
                NAME_MAX_WIDTH
              )}`}
            </div>
          </div>
        </div>

        {/* 줄은 손으로 나눈다(balanceLines) — 한 단어만 다음 줄로 떨어지지 않게 */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            marginTop: STORY_HEADLINE_GAP,
            fontSize: HEADLINE_SIZE,
            fontWeight: 800,
            lineHeight: 1.18,
            letterSpacing: -2,
          }}
        >
          {headline.map((line) => (
            <div key={line} style={{ display: 'flex' }}>
              {line}
            </div>
          ))}
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            marginTop: 18,
            fontSize: TAGLINE_SIZE,
            fontWeight: 500,
            lineHeight: 1.4,
            letterSpacing: -0.5,
            color: STAGE_TEXT_SOFT,
          }}
        >
          {taglineLines.map((line, i) => (
            <div key={i} style={{ display: 'flex' }}>
              {line}
            </div>
          ))}
        </div>
      </div>

      {/* 아래 — 흰 면의 내용. 피드 4:5 로 잘리는 자리 위 칸의 가운데 */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          position: 'absolute',
          top: PANEL_TOP,
          left: 0,
          right: 0,
          bottom: STORY_CONTENT_BOTTOM,
          padding: `48px ${STORY_GUTTER}px 0`,
          color: OG_COLORS.ink,
        }}
      >
        {scoreAlone && (
          <div style={{ display: 'flex', alignItems: 'baseline' }}>
            <div
              style={{
                display: 'flex',
                fontSize: 200,
                fontWeight: 800,
                lineHeight: 1,
                letterSpacing: -6,
                color: OG_COLORS.brand,
              }}
            >
              {String(clamped)}
            </div>
            <div
              style={{
                display: 'flex',
                marginLeft: 12,
                fontSize: 56,
                fontWeight: 700,
                color: OG_COLORS.inkSoft,
              }}
            >
              점
            </div>
          </div>
        )}

        {shownTopics.length > 0 && (
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'center',
              marginTop: scoreAlone ? 40 : 0,
            }}
          >
            {shownTopics.map((topic) => (
              <div
                key={topic}
                style={{
                  display: 'flex',
                  margin: '6px 6px',
                  padding: '10px 26px',
                  borderRadius: 40,
                  // 옅은 브랜드 파랑 면 — 흰 면 위에서 칩으로 읽히는 가장 옅은 파랑(blue/50 근처)
                  background: '#eaf2fd',
                  color: OG_COLORS.accentDeep,
                  fontSize: 30,
                  fontWeight: 700,
                }}
              >
                {`#${truncate(topic, TOPIC_MAX_WIDTH)}`}
              </div>
            ))}
          </div>
        )}

        {books.length > 0 && (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              marginTop: shownTopics.length > 0 ? 50 : 0,
            }}
          >
            <EvidenceLabel label='서로에게 건네는 책' />
            {books.map((book, i) => (
              <StoryBookRow
                key={`${book.direction}-${book.title}`}
                book={book}
                first={i === 0}
              />
            ))}
          </div>
        )}
      </div>

      <StoryFooter cta='에서 케미 알아보기' />
    </div>
  );
};

/** 건네는 책 한 줄 — 왼쪽 표지 칸(고정 폭), 오른쪽 방향·제목·이유 */
const StoryBookRow = ({
  book,
  first,
}: {
  book: CompatibilityStoryBook;
  first: boolean;
}) => {
  const titleLines = balancedWrap(
    book.title,
    lineWidth(TITLE_SIZE, BOOK_TEXT_WIDTH) * 0.96,
    2
  );
  const reasonLines = book.reason
    ? balancedWrap(book.reason, lineWidth(REASON_SIZE, BOOK_TEXT_WIDTH), 2)
    : [];

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        width: BOOK_ROW_WIDTH,
        marginTop: first ? 32 : BOOK_GAP,
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          width: COVER_SLOT,
          height: COVER_HEIGHT,
          flexShrink: 0,
        }}
      >
        {book.cover ? (
          // 너비·높이를 둘 다 준다 — 높이만 주면 죽은 주소에서 satori 가 통째로 실패한다(coverFit.ts)
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={book.cover.src}
            alt=''
            {...fitCover(book.cover.ratio, COVER_HEIGHT, COVER_MAX_WIDTH)}
            style={{
              borderRadius: 6,
              boxShadow: '0 8px 20px rgba(4, 30, 80, 0.18)',
            }}
          />
        ) : (
          // 표지 없는 책 — 작은 남색 판형만. 제목은 바로 옆에 크게 있다
          <div
            style={{
              display: 'flex',
              width: 92,
              height: COVER_HEIGHT,
              borderRadius: 6,
              background: OG_COLORS.ink,
            }}
          />
        )}
      </div>
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          marginLeft: BOOK_TEXT_GAP,
          width: BOOK_TEXT_WIDTH,
        }}
      >
        <div
          style={{
            display: 'flex',
            fontSize: 26,
            fontWeight: 700,
            color: OG_COLORS.inkSoft,
          }}
        >
          {book.direction}
        </div>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            marginTop: 4,
            fontSize: TITLE_SIZE,
            fontWeight: 800,
            lineHeight: 1.25,
            letterSpacing: -0.5,
          }}
        >
          {titleLines.map((line, l) => (
            <div key={l} style={{ display: 'flex' }}>
              {line}
            </div>
          ))}
        </div>
        {reasonLines.length > 0 && (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              marginTop: 8,
              fontSize: REASON_SIZE,
              fontWeight: 500,
              lineHeight: 1.4,
              color: OG_COLORS.inkSoft,
            }}
          >
            {reasonLines.map((line, l) => (
              <div key={l} style={{ display: 'flex' }}>
                {line}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
