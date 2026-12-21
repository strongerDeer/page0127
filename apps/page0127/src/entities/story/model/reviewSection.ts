export const FIRST_HEADING_MAX = 60;

export function defaultFirstHeading(slug: string, isReview: boolean) {
  if (!isReview) return '';
  return slug === 'brahms' ? '줄거리와 인물관계도' : '독후감';
}

// 저장된 원문은 건드리지 않는다. 자동 제목을 숨기면 본문이 직접 h2부터 시작한다.
export function storySection(body: string, heading: string) {
  const result = { heading, body, duplicate: false };
  if (!heading) return result;
  // 도입 문단 뒤 첫 소제목까지만 확인한다. 관계도·결말·코드 안은 보존한다.
  const lines = body.split('\n');
  for (const [index, line] of lines.entries()) {
    const text = line.trim();
    if (
      text.startsWith('[[') ||
      text.startsWith('```') ||
      text.startsWith('~~~')
    )
      break;
    if (!text.startsWith('#')) continue;
    if (
      /^ {0,3}#{1,2}[ \t]+/.test(line) &&
      text.replace(/^#{1,2}[ \t]+/, '') === heading
    ) {
      // 편집기에서 뒤쪽 소제목을 눌렀을 때 원문 위치가 밀리지 않도록 길이를 유지한다.
      lines[index] = line.replace(/[^\r]/g, ' ');
      return { heading, body: lines.join('\n'), duplicate: true };
    }
    break;
  }
  return result;
}
