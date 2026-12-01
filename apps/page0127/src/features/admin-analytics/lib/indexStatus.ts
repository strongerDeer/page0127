/**
 * URL 검사 결과(verdict) → 화면 말.
 * coverageState(영문 사유, 예: 'Crawled - currently not indexed')는 그대로 툴팁에 둔다 —
 * 번역하다 뜻이 바뀌면 서치 콘솔에서 같은 문구로 찾기 어려워진다.
 */
export type IndexTone = 'good' | 'warn' | 'bad' | 'unknown';

export const indexLabel = (
  verdict: string | undefined
): { label: string; tone: IndexTone } => {
  switch (verdict) {
    case 'PASS':
      return { label: '색인됨', tone: 'good' };
    case 'NEUTRAL':
      return { label: '색인 안 됨', tone: 'warn' };
    case 'PARTIAL':
    case 'FAIL':
      return { label: '색인 오류', tone: 'bad' };
    case undefined:
      return { label: '검사 전', tone: 'unknown' };
    default:
      return { label: '확인 안 됨', tone: 'unknown' };
  }
};
