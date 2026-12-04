import { balanceLines } from './balanceLines';
import {
  FEED_CROP_Y,
  STORY_CONTENT_WIDTH,
  STORY_GUTTER,
  STORY_HEADER_TOP,
  StoryFooter,
} from './StoryCard';
import { OG_COLORS } from './theme';

/**
 * 독서 성향 테스트 결과 스토리 이미지(1080×1920) — 크림 바탕 위 결과 카드 한 장(2026-12-04 HJ B안).
 *
 * 왜 파란 무대(다른 스토리 이미지)가 아닌가: 테스트 결과는 "내 서재"가 아니라 가볍게 나누는 결과지라
 * 결과 화면(크림 종이)과 같은 인상으로 그린다. 그림·이름·꼬리표·체크 3개가 한 카드에 모여
 * 피드 4:5 안전 영역(위아래 285px 잘림) 안에 통째로 들어간다.
 */

/** 바탕 — 결과 화면의 크림 종이 */
const BACKGROUND = '#f5eedd';
/** 카드 — 바탕보다 한 톤 밝은 종이 */
const CARD = '#fdfcf8';
/** 꼬리표 칩 바탕 — 파랑 tint */
const CHIP_BG = '#e4effd';
/** 체크 줄 위 점선 */
const DIVIDER = '#e3dccb';
/** 머리줄 — 크림 위 옅은 갈색 */
const HEADER_INK = '#7a6a4f';

const CARD_PADDING_X = 56;
const CARD_INNER_WIDTH = STORY_CONTENT_WIDTH - CARD_PADDING_X * 2;

const ART_SIZE = 260;
const NAME_SIZE = 74;
/** 한 줄 폭(한글 글자 수) — 무게 800 은 글자 크기보다 살짝 넓다 */
const NAME_LINE_WIDTH =
  Math.floor((CARD_INNER_WIDTH / NAME_SIZE) * 0.98 * 10) / 10;

const CHECK_SIZE = 32;
const CHECK_BOX = 30;
const CHECK_GAP = 16;

export type TasteTestStoryCardProps = {
  /** 타입 그림 data URI(readTasteTypeArt) */
  art: string;
  /** 타입 이름 — "인물 곁에 오래 머무는 사람" */
  name: string;
  /** 꼬리표 라벨("#별점은짜게") — 주소에 답이 없으면 빈 배열(칩 줄을 그리지 않는다) */
  tags: readonly string[];
  /** "몇 개나 맞나요?" 앞 3개 */
  checks: readonly string[];
};

/** 파란 네모 안 흰 체크 — 결과 화면 ResultChecks 의 체크와 같은 모양 */
const CheckBox = () => (
  <div
    style={{
      display: 'flex',
      width: CHECK_BOX,
      height: CHECK_BOX,
      flexShrink: 0,
      marginTop: 6,
      borderRadius: 8,
      backgroundColor: OG_COLORS.brand,
      alignItems: 'center',
      justifyContent: 'center',
    }}
  >
    <svg width='18' height='18' viewBox='0 0 24 24'>
      <path
        d='M5 12.5l4.5 4.5L19 7.5'
        fill='none'
        stroke='#ffffff'
        strokeWidth='3.2'
        strokeLinecap='round'
        strokeLinejoin='round'
      />
    </svg>
  </div>
);

export const TasteTestStoryCard = ({
  art,
  name,
  tags,
  checks,
}: TasteTestStoryCardProps) => {
  const nameLines = balanceLines(name, NAME_LINE_WIDTH);

  return (
    <div
      style={{
        display: 'flex',
        position: 'relative',
        width: '100%',
        height: '100%',
        backgroundColor: BACKGROUND,
        fontFamily: 'Pretendard',
      }}
    >
      {/* 머리줄 — 피드로 잘리는 칸(위 285px) 안에 통째로 둔다(STORY_HEADER_TOP) */}
      <div
        style={{
          display: 'flex',
          position: 'absolute',
          top: STORY_HEADER_TOP,
          left: STORY_GUTTER,
          right: STORY_GUTTER,
          justifyContent: 'space-between',
          fontSize: 30,
          fontWeight: 500,
          color: HEADER_INK,
        }}
      >
        <div style={{ display: 'flex' }}>page0127. 독서 성향 테스트</div>
        <div style={{ display: 'flex' }}>나의 결과</div>
      </div>

      {/* 카드는 피드 4:5 안전 영역(위아래 FEED_CROP_Y 잘림)의 가운데 — 꼬리표가 없어 짧아져도 가운데에 남는다 */}
      <div
        style={{
          display: 'flex',
          position: 'absolute',
          top: FEED_CROP_Y,
          bottom: FEED_CROP_Y,
          left: STORY_GUTTER,
          width: STORY_CONTENT_WIDTH,
          alignItems: 'center',
        }}
      >
        <div
          style={{
            display: 'flex',
            width: STORY_CONTENT_WIDTH,
            flexDirection: 'column',
            alignItems: 'center',
            padding: `88px ${CARD_PADDING_X}px 52px`,
            borderRadius: 40,
            backgroundColor: CARD,
            boxShadow: '0 24px 60px rgba(122, 106, 79, 0.16)',
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- satori 는 img 만 그린다 */}
          <img src={art} alt='' width={ART_SIZE} height={ART_SIZE} />

          <div
            style={{
              display: 'flex',
              marginTop: 28,
              fontSize: 30,
              fontWeight: 700,
              color: OG_COLORS.brand,
            }}
          >
            나의 독서 성향은
          </div>
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              marginTop: 10,
              fontSize: NAME_SIZE,
              fontWeight: 800,
              lineHeight: 1.12,
              letterSpacing: -2,
              color: OG_COLORS.ink,
            }}
          >
            {nameLines.map((line) => (
              <div key={line} style={{ display: 'flex' }}>
                {line}
              </div>
            ))}
          </div>

          {tags.length > 0 && (
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'center',
                marginTop: 32,
              }}
            >
              {tags.map((tag) => (
                <div
                  key={tag}
                  style={{
                    display: 'flex',
                    margin: '0 8px',
                    padding: '8px 22px',
                    borderRadius: 999,
                    backgroundColor: CHIP_BG,
                    fontSize: 30,
                    fontWeight: 700,
                    color: OG_COLORS.brand,
                  }}
                >
                  {tag}
                </div>
              ))}
            </div>
          )}

          <div
            style={{
              display: 'flex',
              width: '100%',
              marginTop: 36,
              borderTop: `2px dashed ${DIVIDER}`,
            }}
          />

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              width: '100%',
              marginTop: 30,
            }}
          >
            {checks.map((check, i) => (
              <div
                key={check}
                style={{
                  display: 'flex',
                  marginTop: i === 0 ? 0 : 14,
                  gap: CHECK_GAP,
                }}
              >
                <CheckBox />
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    fontSize: CHECK_SIZE,
                    fontWeight: 500,
                    lineHeight: 1.4,
                    color: OG_COLORS.ink,
                  }}
                >
                  {check}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <StoryFooter
        address='page0127.com/taste-test'
        cta='에서 나도 테스트하기'
      />
    </div>
  );
};
