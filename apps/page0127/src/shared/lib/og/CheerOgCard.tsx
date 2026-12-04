import { toCheerPatternSrc } from './CheerStoryCard';
import { OG_FONT_FAMILY } from './render';
import { OG_COLORS, OG_SIZE, OG_TEXT_SIZE } from './theme';

const BLUE = '#1e69cb';
const BLUE_DEEP = '#0b4fae';
const RED = '#d64554';
const RED_DEEP = '#a8303e';

const PATTERN_SRC = toCheerPatternSrc(OG_SIZE.width, OG_SIZE.height, 1.6);
const GIFT_SIZE = 218;
const RIBBON_SIZE = 28;
const RIBBON_OFFSET = (GIFT_SIZE - RIBBON_SIZE) / 2;

/** 리본 매듭 — 화면(CheerScene)의 매듭 그림과 같다 */
const BOW_SRC = `data:image/svg+xml;utf8,${encodeURIComponent(
  "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 84 56'>" +
    `<path d='M42 28 C20 0 0 6 6 26 C10 40 30 36 42 28Z M42 28 C64 0 84 6 78 26 C74 40 54 36 42 28Z' fill='${RED}'/>` +
    `<circle cx='42' cy='28' r='9' fill='${RED_DEEP}'/></svg>`
)}`;

const Gift = () => (
  <div
    style={{
      display: 'flex',
      position: 'relative',
      width: GIFT_SIZE,
      height: GIFT_SIZE,
      borderRadius: 24,
      background: OG_COLORS.paper,
      boxShadow: '0 18px 38px rgba(0, 0, 0, 0.22)',
      transform: 'rotate(-4deg)',
    }}
  >
    <div
      style={{
        position: 'absolute',
        top: 0,
        left: RIBBON_OFFSET,
        width: RIBBON_SIZE,
        height: GIFT_SIZE,
        background: RED,
      }}
    />
    <div
      style={{
        position: 'absolute',
        top: RIBBON_OFFSET,
        left: 0,
        width: GIFT_SIZE,
        height: RIBBON_SIZE,
        background: RED,
      }}
    />
    {/* eslint-disable-next-line @next/next/no-img-element -- satori 는 img 만 그린다 */}
    <img
      src={BOW_SRC}
      width={112}
      height={75}
      alt=''
      style={{ position: 'absolute', left: 53, top: 72 }}
    />
  </div>
);

/** 메시지와 선물 상자를 가운데에 세워 정사각형 미리보기에도 모두 남긴다. */
export const CheerOgCard = ({ year }: { year: number }) => (
  <div
    style={{
      display: 'flex',
      position: 'relative',
      width: OG_SIZE.width,
      height: OG_SIZE.height,
      justifyContent: 'center',
      background: `linear-gradient(180deg, ${BLUE} 0%, ${BLUE_DEEP} 100%)`,
      color: OG_COLORS.paper,
      fontFamily: OG_FONT_FAMILY,
    }}
  >
    {/* eslint-disable-next-line @next/next/no-img-element -- satori 는 img 만 그린다 */}
    <img
      src={PATTERN_SRC}
      width={OG_SIZE.width}
      height={OG_SIZE.height}
      alt=''
      style={{ position: 'absolute', top: 0, left: 0 }}
    />
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        width: 560,
        height: OG_SIZE.height - 16,
      }}
    >
      <div
        style={{
          display: 'flex',
          fontSize: OG_TEXT_SIZE.supporting,
          fontWeight: 700,
        }}
      >
        {year} 연말 선물
      </div>
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          marginTop: 12,
          fontSize: OG_TEXT_SIZE.title,
          fontWeight: 800,
          lineHeight: 1.18,
        }}
      >
        <div>한 해 수고한 당신에게</div>
        <div>응원이 도착했어요</div>
      </div>
      <div style={{ display: 'flex', marginTop: 34 }}>
        <Gift />
      </div>
      <div
        style={{
          display: 'flex',
          marginTop: 30,
          fontSize: OG_TEXT_SIZE.supporting,
        }}
      >
        리본을 풀어 열어 보세요
      </div>
      <div
        style={{
          display: 'flex',
          marginTop: 16,
          fontSize: 28,
          fontWeight: 800,
        }}
      >
        page0127.
      </div>
    </div>
    <div
      style={{
        position: 'absolute',
        left: 0,
        bottom: 0,
        width: OG_SIZE.width,
        height: 16,
        background: `repeating-linear-gradient(90deg, ${RED} 0px, ${RED} 28px, #ffffff 28px, #ffffff 56px)`,
      }}
    />
  </div>
);
