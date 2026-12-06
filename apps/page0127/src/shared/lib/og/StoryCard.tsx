import { BrandSymbol } from '@/shared/lib/brand/BrandSymbol';

import { balanceLines } from './balanceLines';
import { fitChips } from './fitChips';
import {
  Cover,
  type CoverSource,
  PlainCover,
  STAGE_BACKGROUND,
  STAGE_TEXT_SOFT,
} from './StageCard';
import {
  bookWidth,
  SHELF_BOOK_GAP,
  type StoryShelfItem,
  toShelfLayout,
} from './storyShelfLayout';
import { OG_COLORS, STORY_SIZE, truncate } from './theme';

export type { StoryShelfItem } from './storyShelfLayout';

/**
 * 인스타 스토리가 위·아래를 덮는 높이 — 위는 프로필 줄, 아래는 답장 입력창.
 * 중요한 것은 이 둘 사이에만 둔다(인스타 권장 안전 영역 ≈ 위아래 250px).
 */
export const STORY_SAFE_Y = 250;
/**
 * 피드(4:5)로 올릴 때 가운데 1080×1350 만 남는다 — 위아래 285px 씩 잘린다.
 * 프로필 줄·맨 아래 한 줄(STORY_FOOTER)은 잘려도 괜찮지만(HJ 11/28), 본문(책장·숫자·근거 책)은
 * 이 칸 안에서 숨 쉴 틈(40px)을 두고 끝나야 한다 → 아래로 붙는 본문은 STORY_CONTENT_BOTTOM 위에서 끝낸다.
 */
export const FEED_CROP_Y = (STORY_SIZE.height - (STORY_SIZE.width * 5) / 4) / 2;
export const STORY_CONTENT_BOTTOM = FEED_CROP_Y + 40;
/**
 * 맨 위 머리줄(프로필·"오늘의 문장"·"연말 선물")의 위치 — 4:5 로 자르는 선(285)에 반쯤 걸리면
 * 이름이 잘려 보였다(HJ 11/28) → 잘리는 칸 안으로 통째로 올린다(프로필 112px 이 262 에서 끝난다).
 * 본문 자리는 그대로 두려고, 머리줄 바로 다음 요소에 STORY_HEADER_DROP 만큼 간격을 더한다.
 */
export const STORY_HEADER_TOP = 150;
export const STORY_HEADER_DROP = STORY_SAFE_Y - STORY_HEADER_TOP;
export const STORY_GUTTER = 88;
export const STORY_CONTENT_WIDTH = STORY_SIZE.width - STORY_GUTTER * 2;
const CONTENT_WIDTH = STORY_CONTENT_WIDTH;

const HEADLINE_SIZE = 92;
const HEADLINE_MAX_WIDTH = 18;
/** 한 줄에 들어가는 성향 이름 폭(한글 글자 수) — 본문 폭 ÷ 글자 크기, 여유를 조금 둔다 */
const HEADLINE_LINE_WIDTH =
  Math.floor((CONTENT_WIDTH / HEADLINE_SIZE) * 10) / 10 - 0.3;
const NAME_MAX_WIDTH = 12;
const ADDRESS_MAX_WIDTH = 24;

/** 선반 널 두께와 다음 단까지의 틈 */
const SHELF_BOARD = 12;
const SHELF_ROW_GAP = 36;

/** 표지 일렬 (책이 적을 때) — 5장이 본문 폭(904px)에 꼭 맞는 크기 */
const ROW_COVER = { width: 168, height: 252 } as const;
const ROW_COVER_GAP = 16;
/**
 * 표지가 한두 장이면 기본 크기로는 흰 면 가운데 작은 점처럼 보인다 → 키워서 세운다.
 * 세 장부터는 기본 크기(다섯 장이 한 줄에 들어가야 한다)
 */
const FEW_COVER_SIZE: Record<number, { width: number; height: number }> = {
  1: { width: 232, height: 348 },
  2: { width: 208, height: 312 },
};

/** 흰 면 위로 올라온 카드의 둥근 위 모서리 */
export const PANEL_RADIUS = 56;
/**
 * 파랑·흰 면의 경계 — **스토리 이미지 전부 같은 자리**(서재·목표·책 기록·문장·케미·취향).
 * 예전엔 카드마다 780~900 으로 달라 나란히 보면 뒤죽박죽이었다(HJ 11/28).
 * 위 면에서 가장 긴 경우(서재: 라벨 + 이름 두 줄 + 태그)가 ≈745px 에서 끝난다.
 */
export const STORY_PANEL_TOP = 820;
const PANEL_TOP = STORY_PANEL_TOP;
/** 머리줄(프로필) 아래 첫 요소(라벨·제목)까지 — 머리줄을 올린 만큼 벌리되, 흰 면 경계와 겹치지 않게 */
export const STORY_HEADLINE_GAP = 104;

/**
 * 책등 이미지가 없는 책의 색 — 흰 면 위라 흰색은 쓰지 않는다. 남색·브랜드 파랑·옅은 파랑을 번갈아 세운다
 */
const PLAIN_SPINES = [
  { bg: '#14294e', fg: '#ffffff' },
  { bg: OG_COLORS.brand, fg: '#ffffff' },
  { bg: '#93c0fb', fg: OG_COLORS.ink },
  { bg: '#0f1f3d', fg: '#ffffff' },
  { bg: '#d6e6fd', fg: OG_COLORS.ink },
] as const;

export type StoryCover = { title: string; src: CoverSource | null };

export type StoryCardProps = {
  photoUrl: string | null;
  name: string;
  /** 이미지 안에 적는 주소 — 인스타 게시물엔 링크를 걸 수 없다 */
  address: string;
  /** 성향 라벨 칩 ("AI 독서 성향") — 성향이 없으면 null */
  label: string | null;
  /** 가장 큰 줄 — 성향 이름, 없으면 슬로건 */
  headline: string;
  /** 성향 색 — 라벨 칩 안의 점 */
  accent: string | null;
  topics: string[];
  /** 책장 (최대 2단) — null 이면 covers 를 일렬로 */
  shelf: StoryShelfItem[] | null;
  covers: StoryCover[];
  /** 권수 대신 표지 아래 한 줄 — 기본은 "최근에 꽂은 책", 읽는 중 표지면 그렇게 말한다 */
  coversLabel?: string;
  /** 크게 보일 권수 하나 */
  count: { label: string; value: number } | null;
  /** 권수 아래 한 줄 ("목표 20권 · 10월 12일 달성") — 권수가 있을 때만 */
  note?: string | null;
};

const Avatar = ({ src, name }: { src: string | null; name: string }) =>
  src ? (
    // satori 는 next/image 를 렌더하지 못한다 — 이 파일은 브라우저로 나가지 않는다
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=''
      width={112}
      height={112}
      style={{
        borderRadius: 56,
        objectFit: 'cover',
        border: '4px solid #ffffff',
      }}
    />
  ) : (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: 112,
        height: 112,
        borderRadius: 56,
        background: OG_COLORS.paper,
        color: OG_COLORS.brand,
        fontSize: 48,
        fontWeight: 800,
      }}
    >
      {/* 서로게이트 쌍(이모지)을 반으로 자르지 않게 코드 포인트 단위로 뗀다 */}
      {[...name][0] ?? ''}
    </div>
  );

/**
 * 맨 위 프로필 줄 — 사진·이름·주소, 오른쪽 끝은 브랜드 심볼. 파란 면 위에 흰 글자.
 * 서재·책 스토리 이미지가 같은 줄로 시작해야 같은 서비스의 이미지로 읽힌다.
 */
export const StoryProfile = ({
  photoUrl,
  name,
  address,
}: {
  photoUrl: string | null;
  name: string;
  address: string;
}) => (
  <div style={{ display: 'flex', alignItems: 'center', color: '#ffffff' }}>
    <Avatar src={photoUrl} name={name} />
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        flex: 1,
        marginLeft: 28,
      }}
    >
      <div style={{ display: 'flex', fontSize: 46, fontWeight: 800 }}>
        {truncate(name, NAME_MAX_WIDTH)}
      </div>
      <div
        style={{
          display: 'flex',
          marginTop: 4,
          fontSize: 30,
          fontWeight: 500,
          color: STAGE_TEXT_SOFT,
        }}
      >
        {truncate(address, ADDRESS_MAX_WIDTH)}
      </div>
    </div>
    <BrandSymbol size={64} />
  </div>
);

/**
 * 맨 아래 한 줄 — 처음 보는 사람에게 "어디서 만든 책장인지"와 "나도 만들 수 있다"를 말한다.
 * 위 프로필 줄의 주소는 "이 사람의 서재" 주소라, 서비스 이름으로는 잘 읽히지 않았다.
 *
 * 자리: 흰 면 아래 안전 영역(250px) 안쪽의 위쪽. 본문(책장·권수)은 안전 영역 위에서 끝나서
 * 겹치지 않는다. 인스타 답장 입력창은 이보다 아래(≈ 아래 180px)라 가리지 않는다.
 * 주소만 굵게(브랜드 파랑), 나머지는 옅게 — 인스타 홍보 카드와 같은 "키워드만 굵게" 문법.
 */
export const STORY_FOOTER_BOTTOM = 172;

export const StoryFooter = ({
  tone = 'dark',
  address = 'page0127.com',
  cta = '에서 내 책장 만들기',
}: {
  /** 'dark' = 흰 면 위(파란 주소 + 옅은 남색), 'light' = 짙은 바탕 위(흰 주소 + 옅은 흰색) */
  tone?: 'dark' | 'light';
  /** 굵게 적는 주소 — 오늘의 문장처럼 들어갈 곳이 따로 있으면 그 주소("page0127.com/sentence") */
  address?: string;
  /** 주소 뒤 한 줄 — 이미지마다 "나도 해 볼 것"이 다르다(책장 만들기·취향 분석받기·나도 뽑기) */
  cta?: string;
}) => (
  <div
    style={{
      display: 'flex',
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: STORY_FOOTER_BOTTOM,
      justifyContent: 'center',
      alignItems: 'baseline',
      fontSize: 34,
      letterSpacing: -0.5,
    }}
  >
    <div
      style={{
        display: 'flex',
        fontWeight: 800,
        color: tone === 'dark' ? OG_COLORS.brand : '#ffffff',
      }}
    >
      {address}
    </div>
    {/* 조사(에서)는 주소에 붙여 쓴다 — 띄우면 "page0127.com 에서"로 끊겨 읽힌다 */}
    <div
      style={{
        display: 'flex',
        fontWeight: 500,
        color: tone === 'dark' ? OG_COLORS.inkSoft : 'rgba(255, 255, 255, 0.8)',
      }}
    >
      {cta}
    </div>
  </div>
);

/** 제목을 세로로 쌓는다 — satori 는 writing-mode 를 모른다. 한글은 원래 글자를 쌓는 세로쓰기다 */
const StackedTitle = ({
  title,
  color,
  height,
}: {
  title: string;
  color: string;
  height: number;
}) => {
  const font = Math.min(30, Math.max(16, Math.round(height * 0.09)));
  const fit = Math.floor((height - 24) / (font + 2));
  const chars = [...title.replace(/\s+/g, '')].slice(0, fit);
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        paddingTop: 12,
        color,
        fontSize: font,
        fontWeight: 700,
        lineHeight: 1.1,
      }}
    >
      {chars.map((ch, i) => (
        <div key={i} style={{ display: 'flex' }}>
          {ch}
        </div>
      ))}
    </div>
  );
};

const ShelfBook = ({
  item,
  index,
  height,
}: {
  item: StoryShelfItem;
  index: number;
  height: number;
}) => {
  const width = bookWidth(item, height);

  if (item.kind === 'spine') {
    // 폭까지 정해 준다 — 단 나누기를 이 폭으로 계산했다(ratio 는 이미지 헤더에서 읽은 값)
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={item.src} alt='' width={width} height={height} />;
  }

  if (item.kind === 'cover') {
    return item.src ? (
      <Cover src={item.src} width={width} height={height} />
    ) : (
      <PlainCover title={item.title} width={width} height={height} />
    );
  }

  const palette = PLAIN_SPINES[index % PLAIN_SPINES.length];
  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'center',
        width,
        height,
        borderRadius: 3,
        background: palette.bg,
      }}
    >
      <StackedTitle title={item.title} color={palette.fg} height={height} />
    </div>
  );
};

/** 선반 널 — 책장·표지 일렬·빈 책장이 같은 널 위에 선다 */
const ShelfBoard = () => (
  <div
    style={{
      display: 'flex',
      width: CONTENT_WIDTH,
      height: SHELF_BOARD,
      borderRadius: 3,
      background: OG_COLORS.line,
      boxShadow: '0 8px 16px rgba(20, 41, 78, 0.12)',
    }}
  />
);

/** 책장 — 최대 2단, 각 단은 가운데. 몇 단으로 나눌지는 toShelfLayout 이 정한다 */
const Shelf = ({ items }: { items: StoryShelfItem[] }) => {
  const { rows, bookHeight } = toShelfLayout(items, CONTENT_WIDTH);
  let index = 0;
  return (
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      {rows.map((row, r) => (
        <div
          key={r}
          style={{
            display: 'flex',
            flexDirection: 'column',
            marginTop: r === 0 ? 0 : SHELF_ROW_GAP,
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'flex-end',
              width: CONTENT_WIDTH,
              height: bookHeight,
              overflow: 'hidden',
            }}
          >
            {row.map((item, i) => (
              <div
                key={item.key}
                style={{
                  display: 'flex',
                  marginLeft: i === 0 ? 0 : SHELF_BOOK_GAP,
                }}
              >
                <ShelfBook item={item} index={index++} height={bookHeight} />
              </div>
            ))}
          </div>
          <ShelfBoard />
        </div>
      ))}
    </div>
  );
};

/** 책이 적을 때(5권 미만) — 표지를 앞으로 세운 한 줄. 한두 장이면 키운다 */
const CoverShelf = ({ covers }: { covers: StoryCover[] }) => {
  const size = FEW_COVER_SIZE[covers.length] ?? ROW_COVER;
  return (
    <div
      style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}
    >
      <div style={{ display: 'flex', justifyContent: 'center' }}>
        {covers.map(({ src, title }, i) => (
          <div
            key={i}
            style={{
              display: 'flex',
              marginLeft: i === 0 ? 0 : ROW_COVER_GAP,
            }}
          >
            {src ? (
              <Cover src={src} {...size} />
            ) : (
              <PlainCover title={title} {...size} />
            )}
          </div>
        ))}
      </div>
      <ShelfBoard />
    </div>
  );
};

/**
 * 서재 스토리 이미지 (1080×1920).
 *
 * 위는 파란 무대(공유 카드와 같은 바탕) — 누구인지·어떤 독자인지.
 * 아래는 흰 면 — 책장과 권수. 책은 흰 바탕에서 표지·책등 색이 제대로 산다(서재 화면과 같은 바탕).
 * 위아래 250px 은 인스타가 덮는 자리라 비워 둔다. 폰트를 못 받으면 글자가 사라질 수 있어(theme.ts)
 * 뼈대는 파란 면·흰 면·책장 같은 면이 진다.
 */
export const StoryCard = ({
  photoUrl,
  name,
  address,
  label,
  headline,
  accent,
  topics,
  shelf,
  covers,
  coversLabel = '최근에 꽂은 책',
  count,
  note = null,
}: StoryCardProps) => {
  const headlineSize = label ? HEADLINE_SIZE : 76;
  // 칩은 자르지 않고 한 줄에 통째로 들어가는 만큼만(fitChips, 2026-12-04)
  const shownTopics = fitChips(topics, {
    maxWidth: CONTENT_WIDTH,
    fontSize: 30,
    paddingX: 22,
    gap: 12,
  });
  const headlineLines = balanceLines(
    truncate(headline, HEADLINE_MAX_WIDTH),
    label ? HEADLINE_LINE_WIDTH : (CONTENT_WIDTH / headlineSize) * 0.95
  );

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        position: 'relative',
        backgroundImage: STAGE_BACKGROUND,
      }}
    >
      {/* 위 — 파란 면. 높이가 고정이라 내용이 짧으면 아래가 숨을 쉰다 */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          flexShrink: 0,
          height: PANEL_TOP + PANEL_RADIUS,
          padding: `${STORY_HEADER_TOP}px ${STORY_GUTTER}px 0`,
          color: '#ffffff',
        }}
      >
        {/* 누구의 서재인지 — 사진·이름·주소. 오른쪽 끝은 브랜드 심볼 */}
        <StoryProfile photoUrl={photoUrl} name={name} address={address} />

        {/* 라벨은 흰 칩 — 성향 색은 대부분 파란 계열이라 파란 바탕에 점만 두면 속 빈 테두리로 보인다 */}
        {label && (
          <div style={{ display: 'flex', marginTop: STORY_HEADLINE_GAP }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                padding: '12px 28px',
                borderRadius: 40,
                background: OG_COLORS.paper,
                color: OG_COLORS.ink,
                fontSize: 32,
                fontWeight: 700,
              }}
            >
              {accent && (
                <div
                  style={{
                    display: 'flex',
                    width: 22,
                    height: 22,
                    marginRight: 14,
                    borderRadius: 11,
                    background: accent,
                  }}
                />
              )}
              {label}
            </div>
          </div>
        )}
        {/* 줄은 손으로 나눈다(balanceLines) — 한 단어만 다음 줄로 떨어지지 않게 */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            marginTop: label ? 24 : STORY_HEADLINE_GAP,
            fontSize: headlineSize,
            fontWeight: 800,
            lineHeight: 1.18,
            letterSpacing: -2,
          }}
        >
          {headlineLines.map((line) => (
            <div key={line} style={{ display: 'flex' }}>
              {line}
            </div>
          ))}
        </div>

        {shownTopics.length > 0 && (
          <div style={{ display: 'flex', marginTop: 24 }}>
            {shownTopics.map((topic, i) => (
              <div
                key={topic}
                style={{
                  display: 'flex',
                  marginLeft: i === 0 ? 0 : 12,
                  padding: '8px 22px',
                  borderRadius: 30,
                  background: 'rgba(255, 255, 255, 0.18)',
                  fontSize: 30,
                  fontWeight: 500,
                }}
              >
                {`#${topic}`}
              </div>
            ))}
          </div>
        )}
      </div>

      {/*
        아래 — 흰 면. 위 모서리를 둥글게 해 파란 무대 위로 올라온 카드처럼.
        책장과 권수는 한 덩어리(책장 + 캡션)라 둘 다 가운데 — 책만 가운데고 숫자가 왼쪽이면 어긋나 보인다.
        세로도 가운데: 아래 STORY_CONTENT_BOTTOM(피드 4:5 로 잘리는 자리 + 틈)을 뺀 남은 칸의 한가운데
      */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          flex: 1,
          marginTop: -PANEL_RADIUS,
          padding: `64px ${STORY_GUTTER}px ${STORY_CONTENT_BOTTOM}px`,
          borderTopLeftRadius: PANEL_RADIUS,
          borderTopRightRadius: PANEL_RADIUS,
          background: OG_COLORS.paper,
          color: OG_COLORS.ink,
        }}
      >
        {shelf ? (
          <Shelf items={shelf} />
        ) : (
          covers.length > 0 && <CoverShelf covers={covers} />
        )}

        {/* 권수가 없을 만큼 적을 때(3권 미만)·읽는 중 표지일 때 — 무슨 책인지만 한 줄로 말한다. 숫자 '1권'은 크게 세우지 않는다 */}
        {!shelf && covers.length > 0 && !count && (
          <div
            style={{
              display: 'flex',
              marginTop: 44,
              fontSize: 34,
              fontWeight: 500,
              color: OG_COLORS.inkSoft,
            }}
          >
            {coversLabel}
          </div>
        )}

        {/* 숫자는 권수 하나만 크게 — 서재 통계 카드와 같은 문법(큰 숫자 + 작은 단위) */}
        {count && (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              marginTop: 40,
            }}
          >
            <div
              style={{
                display: 'flex',
                fontSize: 34,
                fontWeight: 500,
                color: OG_COLORS.inkSoft,
              }}
            >
              {count.label}
            </div>
            <div style={{ display: 'flex', alignItems: 'baseline' }}>
              <div
                style={{
                  display: 'flex',
                  fontSize: 120,
                  fontWeight: 800,
                  lineHeight: 1,
                  letterSpacing: -4,
                }}
              >
                {count.value.toLocaleString('ko-KR')}
              </div>
              <div
                style={{
                  display: 'flex',
                  marginLeft: 10,
                  fontSize: 48,
                  fontWeight: 700,
                  color: OG_COLORS.inkSoft,
                }}
              >
                권
              </div>
            </div>
            {note && (
              <div
                style={{
                  display: 'flex',
                  marginTop: 20,
                  padding: '10px 28px',
                  borderRadius: 40,
                  // brand/accent — 이미지에서 유일한 비(非)블루라 "해냈다"가 색으로 읽힌다
                  background: OG_COLORS.mint,
                  fontSize: 32,
                  fontWeight: 700,
                }}
              >
                {note}
              </div>
            )}
          </div>
        )}
      </div>

      <StoryFooter />
    </div>
  );
};
