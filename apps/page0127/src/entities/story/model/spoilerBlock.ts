/**
 * 본문 속 결말(스포일러) 접기 구간 (HJ 2026-12-01 A안).
 *
 * 왜 필요한가: 독후감에 결말 이야기가 들어가는 글(브람스·모순)이 있다. 아직 안 읽은 사람이
 * 실수로 보지 않게, 그 구간만 처음엔 접어 두고 누르면 펼친다. 본문에 아래처럼 적는다.
 *
 *   [[스포주의]]
 *   결말 이야기 …
 *   [[/스포주의]]
 *
 * 왜 [[인물관계도]]처럼 StoryMarkdown 의 p 바꿔 끼우기로 안 되나: react-markdown 은 문단을
 * 하나씩 따로 그리므로 "여기부터 저기까지" 여러 문단을 한 상자로 묶을 수 없다. 그래서 그리기 전에
 * 본문 글자를 표시 줄 기준으로 나누고, 결말 구간만 <details> 로 감싼다(StoryMarkdown).
 *
 * 규칙
 * - 표시는 한 줄에 혼자 있어야 한다(앞뒤 공백 무시). 문장 안에 섞이면 그냥 글자다.
 * - 코드 블록(``` · ~~~) 안의 표시는 건너뛴다 — mapMarker 와 같은 규칙.
 * - 닫는 줄을 빼먹으면 글 끝까지 접는다(결말이 보이는 쪽보다 접히는 쪽이 안전하다).
 * - 열린 구간 안의 [[스포주의]]·짝 없는 [[/스포주의]] 은 지운다(중첩 접기는 만들지 않는다).
 */
export const SPOILER_OPEN = '[[스포주의]]';
export const SPOILER_CLOSE = '[[/스포주의]]';

export type BodySegment = {
  spoiler: boolean;
  body: string;
  lineOffsets?: number[];
};

/** ``` 또는 ~~~ 로 여닫는 코드 블록 줄 */
const FENCE = /^\s{0,3}(```|~~~)/;

/**
 * 본문 → 차례대로 [일반, 결말, 일반 …] 조각. 비어 있는 조각(공백만)은 뺀다.
 * 표시가 없으면 본문 통째로 일반 조각 하나 — 이미 올린 글은 그대로 그려진다.
 */
export const splitSpoilers = (
  body: string,
  includeOffsets = false
): BodySegment[] => {
  const segments: BodySegment[] = [];
  let lines: string[] = [];
  let lineOffsets: number[] = [];
  let offset = 0;
  let spoiler = false;
  let fence: string | null = null;

  const flush = () => {
    const text = lines.join('\n');
    if (text.trim())
      segments.push({
        spoiler,
        body: text,
        ...(includeOffsets && { lineOffsets }),
      });
    lines = [];
    lineOffsets = [];
  };

  for (const line of body.split(/\r?\n/)) {
    const start = offset;
    offset += line.length + (body[start + line.length] === '\r' ? 2 : 1);
    const open = FENCE.exec(line);
    if (open) {
      if (fence === null) fence = open[1];
      else if (open[1] === fence) fence = null;
      lines.push(line);
      if (includeOffsets) lineOffsets.push(start);
      continue;
    }
    if (fence === null) {
      const text = line.trim();
      if (text === SPOILER_OPEN) {
        if (!spoiler) {
          flush();
          spoiler = true;
        }
        continue;
      }
      if (text === SPOILER_CLOSE) {
        if (spoiler) {
          flush();
          spoiler = false;
        }
        continue;
      }
    }
    lines.push(line);
    if (includeOffsets) lineOffsets.push(start);
  }
  flush();
  return segments;
};
