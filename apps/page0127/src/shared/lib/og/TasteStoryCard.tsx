import { balanceLines } from './balanceLines';
import { balancedWrap } from './balanceLines';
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
  StoryProfile,
} from './StoryCard';
import { OG_COLORS, truncate } from './theme';

/** 성향 이름 — 서재 스토리(StoryCard)와 같은 크기·같은 줄 나누기라 두 이미지가 한 틀로 읽힌다 */
const HEADLINE_SIZE = 92;
const HEADLINE_MAX_WIDTH = 18;
const HEADLINE_LINE_WIDTH =
  Math.floor((STORY_CONTENT_WIDTH / HEADLINE_SIZE) * 10) / 10 - 0.3;

/** 파랑·흰 면 경계 — 스토리 이미지 전부 같은 자리(STORY_PANEL_TOP) */
const PANEL_TOP = STORY_PANEL_TOP;

/**
 * 한 줄 요약 — 성향 이름 바로 아래(파란 면). 서재 머리와 같은 순서(이름 → 한 줄)라 한 틀로 읽힌다(HJ 12/4).
 * 파란 면 남은 높이에 두 줄까지만 들어간다(성향 이름 두 줄 + 요약 두 줄 = 흰 면 위에서 끝).
 */
const SUMMARY = { size: 38, lines: 2 } as const;
/** 옛 분석(근거 책·키워드 없음) — 흰 면을 설명 혼자 채우니 크게 여섯 줄 */
const DESCRIPTION_ALONE = { size: 48, lines: 6 } as const;
/** 한 줄 폭(한글 글자 수) — QuoteStoryCard 와 같은 보정(무게 500 한글은 글자 크기보다 조금 좁다) */
const lineWidth = (fontSize: number, width: number = STORY_CONTENT_WIDTH) =>
  Math.floor((width / fontSize) * 1.04 * 10) / 10;

/** 좋아하는 주제 키워드 — 서재 머리처럼 세 개를 한 번만. 칩을 책마다 붙이면 8자에서 잘렸다(12/4) */
const KEYWORD_MAX = 3;
const KEYWORD_MAX_WIDTH = 12;

/**
 * 근거 책 한 줄 — 표지 옆에 제목·"이 책에서 본 결".
 * 표지는 높이를 맞추고 너비는 원본 비율 그대로(route 가 미리 받아 읽은 비율, coverFit) — 판형마다 달라도
 * 잘리지 않는다(BookCover 의 "높이는 같게, 너비는 원본 비율" 규칙과 같다, HJ 12/4 "표지 안 잘리게").
 * 가로로 아주 넓은 판형만 COVER_MAX_WIDTH 에서 멈춘다(그때는 높이가 줄어든다 — 잘리진 않는다).
 */
const COVER_HEIGHT = 138;
const COVER_MAX_WIDTH = 120;
/** 표지 칸 폭 — 판형이 달라도 제목이 한 세로줄에서 시작하도록 칸은 고정, 표지는 칸 가운데 */
const COVER_SLOT = 104;
const EVIDENCE_GAP = 24;
const EVIDENCE_ROW_WIDTH = 860;
const EVIDENCE_TEXT_GAP = 28;
const EVIDENCE_TEXT_WIDTH = EVIDENCE_ROW_WIDTH - COVER_SLOT - EVIDENCE_TEXT_GAP;
const TITLE_SIZE = 36;
const REASON_SIZE = 27;

/** "이렇게 본 이유" 양옆 선 색 — 키워드 칩(#eaf2fe)보다 한 단계 진한 옅은 파랑 */
const LABEL_LINE = '#d3e2f8';

/**
 * "이렇게 본 이유" 머리 — 가운데 글자 양옆으로 선(HJ 12/4 1안).
 * 선 끝을 근거 책 줄 폭(EVIDENCE_ROW_WIDTH)에 맞춰 아래 책 묶음의 시작으로 읽힌다.
 * 케미 스토리의 "서로에게 건네는 책"도 같은 머리를 쓴다(12/4 B안) — 글자만 바꿔 넘긴다.
 */
export const EvidenceLabel = ({
  label = '이렇게 본 이유',
}: { label?: string } = {}) => (
  <div
    style={{
      display: 'flex',
      alignItems: 'center',
      width: EVIDENCE_ROW_WIDTH,
    }}
  >
    <div
      style={{ display: 'flex', flex: 1, height: 2, background: LABEL_LINE }}
    />
    <div
      style={{
        display: 'flex',
        margin: '0 28px',
        fontSize: 30,
        fontWeight: 700,
        color: OG_COLORS.brand,
      }}
    >
      {label}
    </div>
    <div
      style={{ display: 'flex', flex: 1, height: 2, background: LABEL_LINE }}
    />
  </div>
);

export type TasteStoryEvidence = {
  title: string;
  /** 미리 받아 크기를 읽은 표지(loadCover) — 못 받았으면 null */
  cover: FittedCoverSource | null;
  /** 이 책에서 본 결 — AI 한 줄(최대 60자). 비면 제목만 */
  reason: string;
};

export type TasteStoryCardProps = {
  photoUrl: string | null;
  name: string;
  /** 이미지 안에 적는 서재 주소 — 인스타 스토리엔 링크를 바로 걸 수 없다 */
  address: string;
  personalityType: string;
  /** 성향 색 — 라벨 칩 안의 점 */
  accent: string | null;
  /** 한 줄 요약(없으면 설명 첫 문장) */
  description: string;
  /** 좋아하는 주제(preference_profile.liked.topics) — 앞에서 세 개 */
  keywords: string[];
  /** 공개 책만, 최대 세 권 — 비면 설명만 그린다 */
  evidence: TasteStoryEvidence[];
};

/**
 * AI 취향 분석 스토리 이미지 (1080×1920) — 분석 결과 화면 "독서 성향" 카드의 공유 버튼(HJ B안, 2026-11-27).
 *
 * 위 파란 무대: 프로필 줄 + "AI 독서 성향" 칩 + 성향 이름 + 한 줄 요약(서재 머리와 같은 순서, 12/4).
 * 아래 흰 면: 좋아하는 주제 키워드 세 개(한 번만) → "이렇게 본 이유" 근거 책 세 권(표지·제목·이 책에서 본 결).
 * 12/4 전에는 책마다 주제 칩을 붙였는데 8자에서 잘려 거의 늘 "…"였고, 세 칩이 비슷해 정보도 없었다.
 * 위아래 250px 은 인스타가 덮는 자리라 비워 둔다.
 */
export const TasteStoryCard = ({
  photoUrl,
  name,
  address,
  personalityType,
  accent,
  description,
  keywords,
  evidence,
}: TasteStoryCardProps) => {
  const headlineLines = balanceLines(
    truncate(personalityType, HEADLINE_MAX_WIDTH),
    HEADLINE_LINE_WIDTH
  );
  const shownKeywords = keywords.slice(0, KEYWORD_MAX);
  // 근거 책도 키워드도 없는 옛 분석 — 흰 면이 비니 설명을 아래에 크게(위에는 안 쓴다)
  const alone = evidence.length === 0 && shownKeywords.length === 0;
  const summaryLines = alone
    ? []
    : balancedWrap(description, lineWidth(SUMMARY.size), SUMMARY.lines);
  const aloneLines = alone
    ? balancedWrap(
        description,
        lineWidth(DESCRIPTION_ALONE.size),
        DESCRIPTION_ALONE.lines
      )
    : [];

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
      {/* 흰 면 — 위 모서리를 둥글게 해 파란 무대 위로 올라온 카드처럼 */}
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
        <StoryProfile photoUrl={photoUrl} name={name} address={address} />

        {/* 라벨은 흰 칩 — 서재 스토리와 같다(성향 색은 파란 계열이라 칩 안의 점으로) */}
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
            AI 독서 성향
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            marginTop: 24,
            fontSize: HEADLINE_SIZE,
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

        {summaryLines.length > 0 && (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              marginTop: 18,
              fontSize: SUMMARY.size,
              fontWeight: 500,
              lineHeight: 1.4,
              letterSpacing: -0.5,
              color: STAGE_TEXT_SOFT,
            }}
          >
            {summaryLines.map((line, i) => (
              <div key={i} style={{ display: 'flex' }}>
                {line}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 아래 — 흰 면의 내용. 피드 4:5 로 잘리는 자리(STORY_CONTENT_BOTTOM) 위 칸의 가운데 */}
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
        {aloneLines.length > 0 && (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              fontSize: DESCRIPTION_ALONE.size,
              fontWeight: 500,
              lineHeight: 1.5,
              letterSpacing: -0.5,
            }}
          >
            {aloneLines.map((line, i) => (
              <div key={i} style={{ display: 'flex' }}>
                {line}
              </div>
            ))}
          </div>
        )}

        {shownKeywords.length > 0 && (
          // 줄바꿈 허용 — 긴 주제가 셋이면 두 줄로 내려간다(자르지 않는다)
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'center',
              maxWidth: STORY_CONTENT_WIDTH,
            }}
          >
            {shownKeywords.map((keyword) => (
              <div
                key={keyword}
                style={{
                  display: 'flex',
                  margin: '6px 7px',
                  padding: '8px 22px',
                  borderRadius: 30,
                  background: '#eaf2fe',
                  color: OG_COLORS.brand,
                  fontSize: 30,
                  fontWeight: 700,
                }}
              >
                {`#${truncate(keyword, KEYWORD_MAX_WIDTH)}`}
              </div>
            ))}
          </div>
        )}

        {evidence.length > 0 && (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              marginTop: shownKeywords.length > 0 ? 40 : 0,
            }}
          >
            <EvidenceLabel />
            {evidence.map((item, i) => {
              const titleLines = balancedWrap(
                item.title,
                lineWidth(TITLE_SIZE, EVIDENCE_TEXT_WIDTH) * 0.96,
                2
              );
              const reasonLines = item.reason
                ? balancedWrap(
                    item.reason,
                    lineWidth(REASON_SIZE, EVIDENCE_TEXT_WIDTH),
                    2
                  )
                : [];
              return (
                <div
                  key={`${item.title}-${i}`}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    // 표지 칸·글 칸 폭을 고정해 줄마다 표지가 한 세로줄에 선다
                    width: EVIDENCE_ROW_WIDTH,
                    marginTop: i === 0 ? 24 : EVIDENCE_GAP,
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
                    {item.cover ? (
                      // 너비·높이를 둘 다 준다 — 높이만 주면 죽은 주소에서 satori 가 통째로 실패한다(coverFit.ts)
                      // satori 는 next/image 를 렌더하지 못한다 — 이 파일은 브라우저로 나가지 않는다
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.cover.src}
                        alt=''
                        {...fitCover(
                          item.cover.ratio,
                          COVER_HEIGHT,
                          COVER_MAX_WIDTH
                        )}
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
                      marginLeft: EVIDENCE_TEXT_GAP,
                      width: EVIDENCE_TEXT_WIDTH,
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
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
            })}
          </div>
        )}
      </div>

      <StoryFooter cta='에서 내 취향 분석받기' />
    </div>
  );
};
