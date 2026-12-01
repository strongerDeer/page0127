import { balancedWrap } from './balanceLines';
import {
  STORY_GUTTER,
  STORY_HEADER_DROP,
  STORY_HEADER_TOP,
  STORY_SAFE_Y,
  StoryFooter,
} from './StoryCard';

/**
 * 필사 화면(TypingRoom.module.css) 색 — 옛 타자 연습 창의 베이지·갈색 틀, 크림 종이, 진초록 LCD.
 * 이미지는 테마와 무관한 그림이라 화면의 라이트 값으로 고정한다.
 */
const TYPING_COLORS = {
  page: '#f6efdd',
  win: '#e2cfa9',
  face: '#ecdcbb',
  hi: '#fff7e6',
  lo: '#a98b5f',
  dk: '#6b5233',
  paper: '#fdfcf6',
  ink: '#262019',
  soft: '#6d604e',
  /** 원문 줄(파란 글씨) */
  src: '#3b3fc4',
  lcd: '#24392d',
  lcdOn: '#e6f59a',
  navy: '#0f2350',
} as const;

/** 원문 발췌 — 44px 글씨로 한 줄 약 17자, 4줄까지(넘치면 말줄임) */
const EXCERPT = { fontSize: 44, maxWidth: 17, maxLines: 4 } as const;

/** 1초 → "2분 31초" (1시간 넘게 걸린 쪽은 없지만 분으로 다 센다) */
export const formatTypingDuration = (seconds: number): string => {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  if (m === 0) return `${s}초`;
  return s === 0 ? `${m}분` : `${m}분 ${s}초`;
};

/** 원문 발췌 줄 — 쪽 안 줄바꿈은 이어 붙이고 이미지 폭에 맞춰 다시 나눈다 */
export const toExcerptLines = (text: string): string[] =>
  balancedWrap(
    text.replace(/\s*\n\s*/g, ' '),
    EXCERPT.maxWidth,
    EXCERPT.maxLines
  );

/** LCD 한 칸 — 화면 상태 줄의 진초록 숫자판 */
const LcdStat = ({ label, value }: { label: string; value: string }) => (
  <div
    style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '18px 28px',
      borderRadius: 14,
      background: TYPING_COLORS.lcd,
      border: `3px solid ${TYPING_COLORS.dk}`,
    }}
  >
    <div
      style={{
        display: 'flex',
        fontSize: 28,
        fontWeight: 500,
        color: 'rgba(230, 245, 154, 0.7)',
      }}
    >
      {label}
    </div>
    <div
      style={{
        display: 'flex',
        fontSize: 46,
        fontWeight: 800,
        color: TYPING_COLORS.lcdOn,
        letterSpacing: 1,
      }}
    >
      {value}
    </div>
  </div>
);

export type TypingStoryCardProps = {
  /** 머리줄 "21장 3쪽" · "명문장 · 21장 비밀" */
  sheetTitle: string;
  /** 그 쪽의 원문 — 앞부분만 발췌한다 */
  text: string;
  cpm: number;
  accuracy: number;
  /** 필사 시간(초) */
  seconds: number;
  /** 도트 아이(기쁨) PNG data URI — satori 는 webp 를 못 읽는다. 없으면(그림 전 작품) 숫자 칸만 */
  kidSrc: string | null;
  /** 타수 랭킹 1~3위면 그 순위 — 서버가 랭킹표로 확인한 값만(route 참고). 없으면 순위 줄을 안 그린다 */
  rank?: number | null;
  /** 오른쪽 위 책 이름(『』 없이) — 기본 '어린 왕자' */
  bookTitle?: string;
  /** 아래 주소 — 기본 'page0127.com/typing/little-prince' */
  address?: string;
};

/**
 * 온라인 필사(어린 왕자·크리스마스 캐럴) 결과 스토리 이미지 (1080×1920) — 결과 창의 공유 버튼(HJ 2026-11-30 A안).
 *
 * 결과 창(TypingRoom "필사 결과")을 그대로 옮긴다: 갈색 제목줄 창 안에
 * "○장 ○쪽 끝까지 썼어요" → 크림 종이에 그 쪽 원문 앞부분(파란 글씨) → LCD 숫자 세 칸 + 기쁜 아이.
 * 1~3위면 제목 위에 "타수 랭킹 ○위" 띠를 단다(HJ 2026-11-30) — 순위는 서버가 랭킹표로 확인한 것만 온다.
 * 본문은 피드 4:5 안전 영역(위아래 285px + 틈 40px) 안에서 끝난다.
 */
export const TypingStoryCard = ({
  sheetTitle,
  text,
  cpm,
  accuracy,
  seconds,
  kidSrc,
  rank = null,
  bookTitle = '어린 왕자',
  address = 'page0127.com/typing/little-prince',
}: TypingStoryCardProps) => {
  const excerpt = toExcerptLines(text);

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        position: 'relative',
        padding: `${STORY_HEADER_TOP}px ${STORY_GUTTER}px ${STORY_SAFE_Y}px`,
        background: TYPING_COLORS.page,
        color: TYPING_COLORS.ink,
      }}
    >
      {/* 머리줄 — 왼쪽 서비스·기능, 오른쪽 책 */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          fontSize: 30,
          fontWeight: 500,
        }}
      >
        <div style={{ display: 'flex', color: TYPING_COLORS.dk }}>
          page0127. 온라인 필사
        </div>
        <div style={{ display: 'flex', color: TYPING_COLORS.soft }}>
          『{bookTitle}』
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          flex: 1,
          paddingTop: STORY_HEADER_DROP,
        }}
      >
        {/* 결과 창 — 베이지 틀 + 갈색 제목줄. 입체감은 테두리 두 겹으로(satori 는 inset 그림자를 못 그린다) */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            borderRadius: 24,
            background: TYPING_COLORS.win,
            border: `3px solid ${TYPING_COLORS.dk}`,
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              padding: '18px 32px',
              background: `linear-gradient(90deg, #7a5a35, #b48c5c)`,
              color: '#ffffff',
              fontSize: 32,
              fontWeight: 700,
            }}
          >
            필사 결과
          </div>

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              padding: '40px 40px 44px',
              borderTop: `3px solid ${TYPING_COLORS.hi}`,
            }}
          >
            {rank !== null && (
              <div style={{ display: 'flex', marginBottom: 20 }}>
                {/* 남색 알약 — 필사 화면의 저장 버튼 색. 큰 면은 민트를 쓰지 않는다 */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    padding: '10px 26px',
                    borderRadius: 999,
                    background: TYPING_COLORS.navy,
                    color: '#ffffff',
                    fontSize: 32,
                    fontWeight: 800,
                  }}
                >
                  {`타수 랭킹 ${rank}위`}
                </div>
              </div>
            )}
            <div
              style={{
                display: 'flex',
                fontSize: 50,
                fontWeight: 800,
                letterSpacing: -1,
              }}
            >
              {`${sheetTitle} 끝까지 썼어요`}
            </div>

            {/* 원문 — 화면의 파란 원문 줄처럼, 종이 위 파란 글씨 */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                marginTop: 32,
                padding: '32px 36px',
                borderRadius: 16,
                background: TYPING_COLORS.paper,
                border: `2px solid ${TYPING_COLORS.lo}`,
                color: TYPING_COLORS.src,
                fontSize: EXCERPT.fontSize,
                fontWeight: 500,
                lineHeight: 1.6,
              }}
            >
              {excerpt.map((line, i) => (
                <div key={i} style={{ display: 'flex' }}>
                  {line}
                </div>
              ))}
            </div>

            {/* 숫자 세 칸 + 기쁜 아이 — 결과 창의 왼쪽 글·오른쪽 얼굴 배치 */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                marginTop: 36,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  flex: 1,
                  gap: 16,
                }}
              >
                <LcdStat label='평균타수' value={`${cpm}타`} />
                <LcdStat label='정확도' value={`${accuracy}%`} />
                <LcdStat
                  label='필사시간'
                  value={formatTypingDuration(seconds)}
                />
              </div>
              {kidSrc && (
                // eslint-disable-next-line @next/next/no-img-element -- satori 는 img 만 그린다
                <img
                  src={kidSrc}
                  alt=''
                  width={240}
                  height={240}
                  style={{
                    marginLeft: 32,
                    borderRadius: 16,
                    border: `3px solid ${TYPING_COLORS.dk}`,
                  }}
                />
              )}
            </div>
          </div>
        </div>
      </div>

      <StoryFooter address={address} cta='에서 나도 필사하기' />
    </div>
  );
};
