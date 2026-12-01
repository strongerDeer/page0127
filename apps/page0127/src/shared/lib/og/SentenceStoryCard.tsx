import {
  WREATH_TOP_EXTRA,
  WREATH_VIEWBOX,
  wreathDataUri,
} from '../christmasWreath';
import {
  NEW_YEAR_PAPER,
  SUN_CROP_HEIGHT,
  SUN_VIEWBOX,
  sunDataUri,
} from '../newYearSun';
import { toQuoteLines } from './QuoteStoryCard';
import {
  STORY_GUTTER,
  STORY_HEADER_DROP,
  STORY_HEADER_TOP,
  STORY_SAFE_Y,
  StoryFooter,
} from './StoryCard';
import { truncate } from './theme';

/**
 * 오늘의 문장 결과 화면(SentenceBook 의 .leaf) 색 — SentenceBook.module.css 라이트 값과 같다.
 * 이미지는 테마와 무관한 그림이라 라이트 값으로 고정한다.
 */
const SENTENCE_COLORS = {
  page: '#f3f5f9',
  ink: '#14294e',
  sub: '#5b6b85',
  line: '#dbe3ee',
  blue: '#2d78db',
  chip: '#ffffff',
} as const;

/** 점수 구간 색 — 결과 화면 원형 게이지와 같다(90↑ 파랑 · 80대 민트 · 70대 보라) */
const toneColor = (score: number) =>
  score >= 90 ? '#2d78db' : score >= 80 ? '#14b8a6' : '#7a5cf0';

const SOURCE_MAX_WIDTH = 30;

/**
 * 크리스마스(12/24·25) 판 — 화면과 같은 파란 무대(연말 응원 카드 색) + 눈 + 크림 종이 + 아래 빨강·흰 띠 (HJ 12/01).
 * 글 읽는 부분은 종이 위에 그대로 두고, 종이 위 가운데에 리스(잎·열매만)를 걸친다.
 */
const CHRISTMAS = {
  stageTop: '#1e69cb',
  stageBottom: '#0b4fae',
  paper: '#fffdf8',
  red: '#d64554',
} as const;

/**
 * 눈(크리스마스)·색종이(새해) — 점 몇 개를 SVG 한 장으로(satori 는 CSS 무늬 반복을 못 해서 그림으로 깐다).
 * 머리글(≈150px)·주소 줄(≈1720px) 자리는 비운다 — 글자 위에 점이 앉으면 읽기 어렵다.
 */
const dotsSrc = (seed: number, colors: readonly string[], minR: number) => {
  let s = seed;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const isTextBand = (y: number) =>
    (y > 110 && y < 230) || (y > 1680 && y < 1790);
  const dots = Array.from({ length: 90 }, (_, i) => {
    const r = minR + rnd() * 4;
    const o = 0.55 + rnd() * 0.45;
    const x = Math.round(rnd() * 1080);
    const y = Math.round(rnd() * 1920);
    return isTextBand(y)
      ? ''
      : `<circle cx="${x}" cy="${y}" r="${r.toFixed(1)}" fill="${colors[i % colors.length]}" fill-opacity="${o.toFixed(2)}"/>`;
  }).join('');
  return `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920" viewBox="0 0 1080 1920">${dots}</svg>`)}`;
};

const SNOW_SRC = dotsSrc(11, ['#fff'], 2);

/**
 * 새해 첫 문장(1/1) 판 — 화면과 같은 한지 미색 + 흰 종이(옅은 테두리) + 종이 위 가로줄 해 (HJ 12/01 N3, 아래 선 없음).
 */
const NEW_YEAR = {
  stage: NEW_YEAR_PAPER,
  paper: '#fffdf8',
  paperLine: '#eadfc9',
} as const;

/** 종이 위에 얹는 해 — 폭(px), 높이는 가로줄 아래에서 자른 만큼 */
const SUN_SIZE = 300;
const SUN_HEIGHT = (SUN_SIZE * SUN_CROP_HEIGHT) / SUN_VIEWBOX;

const WREATH_SIZE = 250;
/** 꼭대기 당근이 링 위로 나온 만큼(px) — 리스 그림은 이만큼 위로 길다 */
const WREATH_TOP_PX = (WREATH_SIZE * WREATH_TOP_EXTRA) / WREATH_VIEWBOX;
/** 종이 좌우 — 본문 폭(904px)은 그대로 두고 종이를 그 바깥 48px 까지 */
const PAPER_PAD_X = 48;
const STRIPE_CELL = 40;

/** 원형 게이지 — 화면의 ScoreArc 를 2.5배로(56px → 140px). 12시에서 시계 방향으로 찬다 */
const RING = { size: 140, radius: 60, stroke: 12 } as const;

const ScoreRing = ({ score }: { score: number }) => {
  const c = RING.size / 2;
  const length = 2 * Math.PI * RING.radius;
  return (
    <div
      style={{
        display: 'flex',
        position: 'relative',
        alignItems: 'center',
        justifyContent: 'center',
        width: RING.size,
        height: RING.size,
        flexShrink: 0,
      }}
    >
      <svg
        width={RING.size}
        height={RING.size}
        viewBox={`0 0 ${RING.size} ${RING.size}`}
        style={{ position: 'absolute', top: 0, left: 0 }}
      >
        <circle
          cx={c}
          cy={c}
          r={RING.radius}
          fill='none'
          stroke={SENTENCE_COLORS.line}
          strokeWidth={RING.stroke}
        />
        <circle
          cx={c}
          cy={c}
          r={RING.radius}
          fill='none'
          stroke={toneColor(score)}
          strokeWidth={RING.stroke}
          strokeLinecap='round'
          strokeDasharray={`${length}`}
          strokeDashoffset={length * (1 - score / 100)}
          transform={`rotate(-90 ${c} ${c})`}
        />
      </svg>
      <div style={{ display: 'flex', fontSize: 46, fontWeight: 800 }}>
        {score}
      </div>
    </div>
  );
};

const ChapLine = () => (
  <div
    style={{
      display: 'flex',
      width: 80,
      borderTop: `2px solid ${SENTENCE_COLORS.line}`,
    }}
  />
);

export type SentenceStoryCardProps = {
  /** 머리글 날짜 ("11월 27일") */
  dateLabel: string;
  text: string;
  /** 출처 한 줄 — 《책》 · 저자 · 옮긴이 · p. (formatSentenceSource) */
  source: string;
  score: number;
  /** 점수에 맞춘 한 줄 (commentFor) */
  comment: string;
  /** 특별한 날 테마 — entities/daily-sentence 의 resolveSentenceTheme 이 정한다 */
  theme?: 'christmas' | 'newyear' | null;
};

/**
 * 오늘의 문장 스토리 이미지 (1080×1920) — /sentence 결과 화면의 공유 버튼(HJ B안, 2026-11-27).
 *
 * 결과 화면(SentenceBook 결과 쪽)을 그대로 옮긴다(HJ 11/27 "기존 오늘의 문장 디자인 따르기 · 가운데 정렬"):
 * 위 머리글(page0127. 오늘의 문장 | 날짜 · 오늘의 독서운) → 가운데 "오늘의 한 줄" + 굵은 문장 + 출처 →
 * 원형 게이지 독서운 → 맨 아래 "page0127.com/sentence 에서 나도 뽑기".
 * 누구의 결과인지(프로필)는 없다 — 비회원도 공유하는 화면이라 그릴 사람이 없다.
 * 위아래 250px 은 인스타가 덮는 자리라 비워 둔다.
 */
export const SentenceStoryCard = ({
  dateLabel,
  text,
  source,
  score,
  comment,
  theme = null,
}: SentenceStoryCardProps) => {
  const christmas = theme === 'christmas';
  const newYear = theme === 'newyear';
  /** 무대가 있는 날(크리스마스·새해) — 종이 카드·흰 머리글·아래 띠를 같이 쓴다 */
  const staged = christmas || newYear;
  // 문장 안 줄바꿈은 결과 화면에서도 한 문단으로 읽힌다 → 공백으로 잇고 이미지 폭에 맞춰 다시 나눈다
  const quote = toQuoteLines(text.replace(/\s*\n\s*/g, ' '));

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        position: 'relative',
        padding: `${STORY_HEADER_TOP}px ${STORY_GUTTER}px ${STORY_SAFE_Y}px`,
        background: christmas
          ? `linear-gradient(180deg, ${CHRISTMAS.stageTop} 0%, ${CHRISTMAS.stageBottom} 100%)`
          : newYear
            ? NEW_YEAR.stage
            : SENTENCE_COLORS.page,
        color: SENTENCE_COLORS.ink,
      }}
    >
      {christmas && (
        // eslint-disable-next-line @next/next/no-img-element -- satori 전용(브라우저로 나가지 않는다)
        <img
          src={SNOW_SRC}
          alt=''
          width={1080}
          height={1920}
          style={{ position: 'absolute', top: 0, left: 0 }}
        />
      )}
      {/* 머리글 — 화면의 .runhead: 왼쪽 파랑, 오른쪽 옅게 */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          fontSize: 30,
          fontWeight: 500,
        }}
      >
        <div
          style={{
            display: 'flex',
            color: christmas ? '#ffffff' : SENTENCE_COLORS.blue,
          }}
        >
          {christmas
            ? 'page0127. 크리스마스 문장'
            : newYear
              ? 'page0127. 새해 첫 문장'
              : 'page0127. 오늘의 문장'}
        </div>
        <div
          style={{
            display: 'flex',
            color: christmas ? 'rgba(255, 255, 255, 0.8)' : SENTENCE_COLORS.sub,
          }}
        >{`${dateLabel} · 오늘의 독서운`}</div>
      </div>

      {/* 가운데 — 화면의 .body: 모두 가운데 정렬 */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          flex: 1,
          // 머리글만 위로 올렸다 — 본문 가운데 자리는 그대로
          paddingTop: STORY_HEADER_DROP,
          textAlign: 'center',
        }}
      >
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            position: 'relative',
            ...(staged
              ? {
                  margin: `0 -${PAPER_PAD_X}px`,
                  padding: `${christmas ? WREATH_SIZE / 2 + 24 : 72}px ${PAPER_PAD_X}px 56px`,
                  borderRadius: 40,
                  background: christmas ? CHRISTMAS.paper : NEW_YEAR.paper,
                  // 미색 바탕 위 흰 종이는 경계가 흐려서 옅은 테두리를 두른다
                  ...(newYear
                    ? { border: `2px solid ${NEW_YEAR.paperLine}` }
                    : {}),
                }
              : {}),
          }}
        >
          {christmas && (
            // eslint-disable-next-line @next/next/no-img-element -- satori 전용
            <img
              src={wreathDataUri()}
              alt=''
              width={WREATH_SIZE}
              height={WREATH_SIZE + WREATH_TOP_PX}
              style={{
                position: 'absolute',
                top: -WREATH_SIZE / 2 - WREATH_TOP_PX,
                left: '50%',
                marginLeft: -WREATH_SIZE / 2,
              }}
            />
          )}
          {newYear && (
            // eslint-disable-next-line @next/next/no-img-element -- satori 전용
            <img
              src={sunDataUri()}
              alt=''
              width={SUN_SIZE}
              height={SUN_HEIGHT}
              style={{
                position: 'absolute',
                top: -SUN_HEIGHT - 12,
                left: '50%',
                marginLeft: -SUN_SIZE / 2,
              }}
            />
          )}
          {/* "— 오늘의 한 줄 —" — 화면의 .chap 처럼 양옆에 같은 길이의 선, 가운데 축(HJ 11/27) */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              fontSize: 30,
              fontWeight: 500,
              color: SENTENCE_COLORS.sub,
            }}
          >
            <ChapLine />
            <div style={{ display: 'flex', margin: '0 22px' }}>
              {christmas
                ? '크리스마스의 한 줄'
                : newYear
                  ? '새해 첫 한 줄'
                  : '오늘의 한 줄'}
            </div>
            <ChapLine />
          </div>

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              marginTop: 44,
              fontSize: quote.size,
              fontWeight: 800,
              lineHeight: 1.5,
              letterSpacing: -1,
            }}
          >
            {quote.lines.map((line, i) => (
              <div key={i} style={{ display: 'flex' }}>
                {line}
              </div>
            ))}
          </div>

          <div
            style={{
              display: 'flex',
              marginTop: 40,
              fontSize: 30,
              fontWeight: 500,
              color: SENTENCE_COLORS.sub,
            }}
          >
            {`— ${truncate(source, SOURCE_MAX_WIDTH)}`}
          </div>

          {/* 독서운 — 화면의 .fortune: 흰 알약 안에 원형 게이지 + 두 줄 */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              marginTop: 64,
              padding: '22px 52px 22px 22px',
              borderRadius: 999,
              background: SENTENCE_COLORS.chip,
              border: `2px solid ${SENTENCE_COLORS.line}`,
            }}
          >
            <ScoreRing score={score} />
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                marginLeft: 32,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  fontSize: 27,
                  fontWeight: 500,
                  color: SENTENCE_COLORS.sub,
                }}
              >
                오늘의 독서운
              </div>
              <div
                style={{
                  display: 'flex',
                  marginTop: 6,
                  fontSize: 34,
                  fontWeight: 700,
                }}
              >
                {comment}
              </div>
            </div>
          </div>
        </div>
      </div>

      <StoryFooter
        tone={christmas ? 'light' : 'dark'}
        address='page0127.com/sentence'
        cta='에서 나도 뽑기'
      />

      {/* 맨 아래 빨강·흰 띠 — 화면(.desk::before)과 같다(새해 판은 띠 없음) */}
      {christmas && (
        <div
          style={{
            display: 'flex',
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            height: 24,
          }}
        >
          {Array.from({ length: Math.ceil(1080 / STRIPE_CELL) }, (_, i) => (
            <div
              key={i}
              style={{
                display: 'flex',
                width: STRIPE_CELL,
                height: 24,
                background: i % 2 ? '#ffffff' : CHRISTMAS.red,
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
};
