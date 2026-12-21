// 글 종류와 #review 앵커를 그대로 두고, 공개 화면과 편집기에 같은 제목을 쓴다.
export function customReviewSection(slug: string, body: string) {
  if (slug !== 'brahms') return undefined;

  const heading = '줄거리와 인물관계도';
  // 도입 문단 뒤 첫 소제목만 큰 제목으로 옮긴다. 관계도·결말·코드 안의
  // 같은 문구는 건드리지 않고, 편집기의 소제목 이동을 위해 원문 길이를 지킨다.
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
    if (/^ {0,3}##[ \t]+/.test(line) && text.slice(2).trim() === heading) {
      lines[index] = line.replace(/[^\r]/g, ' ');
    }
    break;
  }
  return { heading, body: lines.join('\n') };
}
