import { balancedWrap } from './balanceLines';
import { fitCover, type FittedCoverSource } from './coverFit';
import { STAGE_BACKGROUND } from './StageCard';
import { STORY_GUTTER, STORY_HEADER_TOP, StoryFooter } from './StoryCard';
import { OG_COLORS, truncate } from './theme';

/**
 * 독서 케미 스토리 이미지 (1080×1920) — 케미 결과 화면의 공유 버튼.
 *
 * 12/4 HJ: 점수를 큰 링으로 강조(4안), 아래는 "각자의 책장에서 한 권씩 건네기", 브랜드 파랑으로 밝게.
 * 예전 흰 면(점수 + 구간 문장)은 같은 점수대면 누구와 하든 같아 허전했다 — 둘에게만 있는
 * "서로 건네는 책"을 올려 카드마다 달라진다.
 *
 * 세로 배치(피드 4:5 로 잘리는 285~1635 안): 두 사람 줄 → 점수 링 → 타입 이름·한 줄 → 건네는 책 두 장.
 * 위아래 250px 은 인스타가 덮는 자리라 비워 둔다.
 */

type Palette = {
  background: Record<string, string>;
  text: string;
  soft: string;
  ringTrack: string;
  ringFill: string;
  chipBg: string;
  chipText: string;
  avatarBorder: string;
  footer: 'dark' | 'light';
  score: string;
};

const PALETTES = {
  blue: {
    background: { backgroundImage: STAGE_BACKGROUND },
    text: '#ffffff',
    soft: 'rgba(255, 255, 255, 0.85)',
    ringTrack: 'rgba(255,255,255,0.22)',
    ringFill: '#ffffff',
    chipBg: 'rgba(255, 255, 255, 0.18)',
    chipText: '#ffffff',
    avatarBorder: '#ffffff',
    footer: 'light',
    score: '#ffffff',
  },
  paper: {
    background: { background: '#f7f3ea' },
    text: OG_COLORS.ink,
    soft: OG_COLORS.inkSoft,
    ringTrack: 'rgba(30,105,203,0.12)',
    ringFill: OG_COLORS.brand,
    chipBg: '#ffffff',
    chipText: OG_COLORS.accentDeep,
    avatarBorder: '#f7f3ea',
    footer: 'dark',
    score: OG_COLORS.brand,
  },
  tint: {
    background: {
      backgroundImage:
        'radial-gradient(60% 40% at 15% 5%, rgba(147,192,251,0.55), rgba(147,192,251,0)), radial-gradient(55% 45% at 95% 30%, rgba(110,231,183,0.22), rgba(110,231,183,0)), linear-gradient(180deg, #f2f7fe 0%, #dce9fb 100%)',
    },
    text: OG_COLORS.ink,
    soft: OG_COLORS.inkSoft,
    ringTrack: 'rgba(30,105,203,0.14)',
    ringFill: OG_COLORS.brand,
    chipBg: '#ffffff',
    chipText: OG_COLORS.accentDeep,
    avatarBorder: '#ffffff',
    footer: 'dark',
    score: OG_COLORS.brand,
  },
  split: {
    background: {
      backgroundImage:
        'linear-gradient(180deg, #3a83e2 0%, #1e69cb 1000px, #f2f6fc 1000px, #f2f6fc 100%)',
    },
    text: '#ffffff',
    soft: 'rgba(255, 255, 255, 0.85)',
    ringTrack: 'rgba(255,255,255,0.22)',
    ringFill: '#ffffff',
    chipBg: 'rgba(255, 255, 255, 0.18)',
    chipText: '#ffffff',
    avatarBorder: '#ffffff',
    footer: 'dark',
    score: '#ffffff',
  },
} satisfies Record<string, Palette>;

const P: Palette = PALETTES.tint;
const TEXT_SOFT = P.soft;

const AVATAR = 84;
const AVATAR_OVERLAP = 22;
const NAME_MAX_WIDTH = 9;

const RING_SIZE = 340;
const RING_STROKE = 20;

const TYPE_SIZE = 68;
const TAGLINE_SIZE = 32;

/** 건네는 책 두 장 — 흰 카드 나란히. 표지는 높이를 맞추고 너비는 원본 비율(coverFit) */
const CARDS_TOP = 1095;
const CARD_GAP = 28;
const CARD_WIDTH = (1080 - 75 * 2 - CARD_GAP) / 2;
const COVER_HEIGHT = 220;
const COVER_MAX_WIDTH = 200;
const PLACEHOLDER_WIDTH = 148;
const TITLE_SIZE = 32;
const REASON_SIZE = 25;
/** 각자의 책장에서 한 권씩(HJ 12/4) */
export const BOOKS_MAX = 2;

const TOPIC_LIMIT = 3;
const TOPIC_MAX_WIDTH = 8;

export type CompatibilityPerson = {
  name: string;
  photoUrl: string | null;
};

export type CompatibilityStoryBook = {
  /** 누구의 책장에서 — "민지" */
  fromName: string;
  title: string;
  /** 미리 받아 크기를 읽은 표지(loadCover) — 못 받았으면 null(제목 판형) */
  cover: FittedCoverSource | null;
  /** AI 추천 이유 — user1/user2 는 route 에서 이름으로 바꿔 온다 */
  reason: string;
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
  /** 각자의 책장에서 한 권씩(공개 책만, 최대 BOOKS_MAX) — 비면 주제 칩만 크게 */
  books: CompatibilityStoryBook[];
};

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
    border: `5px solid ${P.avatarBorder}`,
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
        fontSize: 36,
        fontWeight: 800,
      }}
    >
      {/* 서로게이트 쌍(이모지)을 반으로 자르지 않게 코드 포인트 단위로 뗀다 */}
      {[...person.name][0] ?? ''}
    </div>
  );
};

/**
 * 점수 링 — satori 는 conic-gradient 를 못 그려서 SVG 원 두 개(바탕·채움)를 그림으로 넣는다.
 * 채움은 stroke-dasharray 로 둘레의 score% 만 긋고, -90° 돌려 12시에서 시작한다.
 */
const ringSrc = (score: number) => {
  const r = (RING_SIZE - RING_STROKE) / 2 - 2;
  const c = 2 * Math.PI * r;
  const mid = RING_SIZE / 2;
  const svg =
    `<svg xmlns='http://www.w3.org/2000/svg' width='${RING_SIZE}' height='${RING_SIZE}' viewBox='0 0 ${RING_SIZE} ${RING_SIZE}'>` +
    `<circle cx='${mid}' cy='${mid}' r='${r}' fill='none' stroke='${P.ringTrack}' stroke-width='${RING_STROKE}'/>` +
    (score > 0
      ? `<circle cx='${mid}' cy='${mid}' r='${r}' fill='none' stroke='${P.ringFill}' stroke-width='${RING_STROKE}' stroke-linecap='round' stroke-dasharray='${((c * score) / 100).toFixed(1)} ${c.toFixed(1)}' transform='rotate(-90 ${mid} ${mid})'/>`
      : '') +
    '</svg>';
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
};

/** 건네는 책 한 장 — "민지의 책장에서" → 표지 → 제목 → "HJ에게" 이유 두 줄 */
const GiftCard = ({ book }: { book: CompatibilityStoryBook }) => {
  const titleLines = balancedWrap(
    book.title,
    (CARD_WIDTH - 72) / TITLE_SIZE,
    1
  );
  const reasonLines = book.reason
    ? balancedWrap(book.reason, ((CARD_WIDTH - 64) / REASON_SIZE) * 1.04, 2)
    : [];

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        width: CARD_WIDTH,
        padding: '36px 32px 34px',
        borderRadius: 40,
        background: OG_COLORS.paper,
        color: OG_COLORS.ink,
        boxShadow: '0 20px 40px rgba(4, 30, 80, 0.22)',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          padding: '8px 22px',
          borderRadius: 30,
          background: '#eaf2fd',
          color: OG_COLORS.accentDeep,
          fontSize: 26,
          fontWeight: 700,
        }}
      >
        {/* 민트는 점으로만 — 유일한 비(非)블루 포인트 */}
        <div
          style={{
            display: 'flex',
            width: 12,
            height: 12,
            marginRight: 10,
            borderRadius: 6,
            background: OG_COLORS.mint,
          }}
        />
        {`${truncate(book.fromName, 6)}의 책장에서`}
      </div>
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'center',
          height: COVER_HEIGHT,
          marginTop: 26,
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
              boxShadow: '0 12px 24px rgba(4, 30, 80, 0.22)',
            }}
          />
        ) : (
          // 표지 없는 책 — 제목을 적은 판형(빈 상자만 두면 무슨 책인지 모른다)
          <div
            style={{
              display: 'flex',
              width: PLACEHOLDER_WIDTH,
              height: COVER_HEIGHT,
              padding: 18,
              borderRadius: 6,
              backgroundImage: STAGE_BACKGROUND,
              color: '#ffffff',
              fontSize: 22,
              fontWeight: 800,
              lineHeight: 1.3,
            }}
          >
            {truncate(book.title, 16)}
          </div>
        )}
      </div>
      <div
        style={{
          display: 'flex',
          marginTop: 24,
          fontSize: TITLE_SIZE,
          fontWeight: 800,
          letterSpacing: -0.5,
        }}
      >
        {titleLines[0] ?? ''}
      </div>
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          marginTop: 8,
          fontSize: REASON_SIZE,
          fontWeight: 500,
          lineHeight: 1.45,
          color: OG_COLORS.inkSoft,
        }}
      >
        {reasonLines.map((line, i) => (
          <div key={i} style={{ display: 'flex' }}>
            {line}
          </div>
        ))}
      </div>
    </div>
  );
};

export const CompatibilityStoryCard = ({
  me,
  target,
  score,
  typeName,
  tagline,
  interests,
  books,
}: CompatibilityStoryCardProps) => {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const taglineLines = balancedWrap(
    tagline,
    Math.floor(((1080 - STORY_GUTTER * 2) / TAGLINE_SIZE) * 10) / 10,
    2
  );
  const gifts = books.slice(0, BOOKS_MAX);
  const topics = interests
    .slice(0, TOPIC_LIMIT)
    .map((topic) => `#${truncate(topic, TOPIC_MAX_WIDTH)}`);

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        position: 'relative',
        ...P.background,
        color: P.text,
      }}
    >
      {/* 위 — 두 사람 → 점수 링 → 타입 이름 → 한 줄 */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          position: 'absolute',
          // 두 사람 줄은 피드 4:5 선(285) 바로 아래 — 머리줄을 위로 올린 다른 스토리와 달리 가운데 정렬이라 선 안에 둔다
          top: STORY_HEADER_TOP + 135,
          left: STORY_GUTTER,
          right: STORY_GUTTER,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <PairAvatar person={me} offset={0} />
          <PairAvatar person={target} offset={-AVATAR_OVERLAP} />
          <div
            style={{
              display: 'flex',
              marginLeft: 20,
              fontSize: 34,
              fontWeight: 700,
            }}
          >
            {`${truncate(me.name, NAME_MAX_WIDTH)} & ${truncate(
              target.name,
              NAME_MAX_WIDTH
            )}`}
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            position: 'relative',
            alignItems: 'center',
            justifyContent: 'center',
            width: RING_SIZE,
            height: RING_SIZE,
            marginTop: 32,
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={ringSrc(clamped)}
            alt=''
            width={RING_SIZE}
            height={RING_SIZE}
            style={{ position: 'absolute', left: 0, top: 0 }}
          />
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
            }}
          >
            <div
              style={{
                display: 'flex',
                fontSize: 26,
                fontWeight: 700,
                letterSpacing: 2,
                color: TEXT_SOFT,
              }}
            >
              AI 독서 케미
            </div>
            <div
              style={{
                display: 'flex',
                fontSize: 132,
                fontWeight: 800,
                color: P.score,
                lineHeight: 1,
                letterSpacing: -5,
              }}
            >
              {String(clamped)}
            </div>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            marginTop: 30,
            fontSize: TYPE_SIZE,
            fontWeight: 800,
            letterSpacing: -2,
          }}
        >
          {truncate(typeName, 13)}
        </div>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            marginTop: 14,
            fontSize: TAGLINE_SIZE,
            fontWeight: 500,
            lineHeight: 1.4,
            color: TEXT_SOFT,
          }}
        >
          {taglineLines.map((line, i) => (
            <div key={i} style={{ display: 'flex' }}>
              {line}
            </div>
          ))}
        </div>

        {/* 함께 좋아하는 주제 — 책 카드가 있을 때는 여기 작게(없으면 아래에 크게) */}
        {gifts.length > 0 && topics.length > 0 && (
          <div style={{ display: 'flex', marginTop: 28 }}>
            {topics.map((topic) => (
              <div
                key={topic}
                style={{
                  display: 'flex',
                  margin: '0 6px',
                  padding: '8px 22px',
                  borderRadius: 30,
                  background: P.chipBg,
                  color: P.chipText,
                  fontSize: 28,
                  fontWeight: 700,
                }}
              >
                {topic}
              </div>
            ))}
          </div>
        )}
      </div>

      {gifts.length > 0 ? (
        // 아래 — 각자의 책장에서 한 권씩. 한 권뿐이면 가운데 한 장
        <div
          style={{
            display: 'flex',
            position: 'absolute',
            top: CARDS_TOP,
            left: 0,
            right: 0,
            justifyContent: 'center',
            alignItems: 'stretch',
          }}
        >
          {gifts.map((book, i) => (
            <div
              key={`${book.fromName}-${book.title}`}
              style={{ display: 'flex', marginLeft: i === 0 ? 0 : CARD_GAP }}
            >
              <GiftCard book={book} />
            </div>
          ))}
        </div>
      ) : (
        // 건넬 책이 없으면(옛 분석·모두 비공개) 함께 좋아하는 주제를 칩으로 크게
        topics.length > 0 && (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              position: 'absolute',
              top: CARDS_TOP + 120,
              left: STORY_GUTTER,
              right: STORY_GUTTER,
            }}
          >
            <div
              style={{
                display: 'flex',
                fontSize: 30,
                fontWeight: 700,
                color: TEXT_SOFT,
              }}
            >
              함께 좋아하는 주제
            </div>
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'center',
                marginTop: 24,
              }}
            >
              {topics.map((topic) => (
                <div
                  key={topic}
                  style={{
                    display: 'flex',
                    margin: '6px 8px',
                    padding: '14px 32px',
                    borderRadius: 44,
                    background: P.chipBg,
                    color: P.chipText,
                    fontSize: 36,
                    fontWeight: 700,
                  }}
                >
                  {topic}
                </div>
              ))}
            </div>
          </div>
        )
      )}

      <StoryFooter tone={P.footer} cta='에서 케미 알아보기' />
    </div>
  );
};
