/**
 * 서재 맨 위 성향 이름 아래 — "왜 이런 이름이 붙었는지"를 키워드 한 줄로(최신 분석의 좋아하는 주제 앞 3개 — 폰에서 한 줄에 들어가게).
 *
 * 2026-12-04 HJ: 처음엔 근거 책 세 권(표지·제목·이유)을 넣었는데 서재 머리가 너무 길어졌다.
 * 방문자는 서재를 훑지 자세히 읽지 않고, 표지는 공유 이미지에 이미 크게 나온다 → 키워드만.
 * 주제 이름은 책 제목이 아니라서 비공개 책이 드러나지 않는다.
 */
export const TasteEvidenceStrip = ({ topics }: { topics: string[] }) => {
  const keywords = topics.slice(0, 3);
  if (keywords.length === 0) return null;

  return (
    <ul aria-label='이 성향의 키워드' className='mt-3 flex flex-wrap gap-1.5'>
      {keywords.map((topic) => (
        <li
          key={topic}
          className='rounded-full bg-card px-2.5 py-0.5 text-xs font-medium text-text-body'
        >
          #{topic}
        </li>
      ))}
    </ul>
  );
};
