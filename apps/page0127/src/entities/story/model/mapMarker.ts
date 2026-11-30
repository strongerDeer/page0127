/**
 * 본문 속 인물관계도 자리 표시 (HJ 2026-11-30 A안).
 *
 * 왜 필요한가: 관계도 섹션은 원래 본문·출처가 다 끝난 뒤 맨 끝에 붙었다. 글 흐름상 "인물 소개"
 * 문단 바로 아래처럼 중간에 두고 싶을 때가 있어, 본문에 아래 한 줄만 적으면 그 자리에 그린다.
 *
 *   [[인물관계도]]
 *
 * 표시가 없으면 예전처럼 맨 끝에 나온다(이미 올린 글은 손대지 않아도 그대로).
 *
 * 그리는 쪽(StoryMarkdown)은 마크다운이 이 줄을 "글자가 이것뿐인 문단"으로 넘겨 줄 때 바꿔 끼운다.
 * 코드 블록 안에 적은 표시는 문단이 아니라서 바뀌지 않는다 — hasMapMarker 도 코드 블록 안은 건너뛴다.
 */
export const MAP_MARKER = '[[인물관계도]]';

/** 문단 글자가 표시 한 줄뿐인지 (앞뒤 공백은 무시) */
export const isMapMarkerText = (text: string): boolean =>
  text.trim() === MAP_MARKER;

/** ``` 또는 ~~~ 로 여닫는 코드 블록 줄 */
const FENCE = /^\s{0,3}(```|~~~)/;

/**
 * 본문에 표시 줄이 있는지 — 있으면 페이지가 맨 끝 관계도 섹션을 다시 그리지 않는다.
 * 줄 단위로만 본다: 표시는 꼭 한 줄에 혼자 있어야 한다(문장 안에 섞이면 표시가 아니다).
 */
export const hasMapMarker = (body: string): boolean => {
  let fence: string | null = null;
  for (const line of body.split(/\r?\n/)) {
    const open = FENCE.exec(line);
    if (open) {
      if (fence === null) fence = open[1];
      else if (open[1] === fence) fence = null;
      continue;
    }
    if (fence === null && isMapMarkerText(line)) return true;
  }
  return false;
};
