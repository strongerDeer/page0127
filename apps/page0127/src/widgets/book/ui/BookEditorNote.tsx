import { PenLine } from 'lucide-react';

/** "2026.12" — 언제 쓴 글인지만 대략. 날짜가 깨졌으면 숨긴다 */
const formatYearMonth = (iso: string | null | undefined): string | null => {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return `${date.getFullYear()}.${String(date.getMonth() + 1).padStart(2, '0')}`;
};

/**
 * 책 상세 "page0127. 에디터" 칸 (HJ 2026-12-04, PR3).
 *
 * 왜 따로 있나: 한 줄평이 적은 책은 방문자에게 이 책을 읽은 사람의 말이 거의 안 보인다.
 * 그렇다고 리더 한 줄평을 지어 넣으면 가짜 후기다 → 출처를 밝힌 운영자 글을 따로 둔다.
 * - 라벨로 "누가 쓴 글인지"를 먼저 보인다 — 리더 기록처럼 읽히지 않게
 * - 리더 수·별점 분포·한 줄평 개수에는 섞지 않는다
 * - 서버 컴포넌트: ISR HTML 에 실려 검색엔진이 읽는다. 쓰기는 어드민(service_role)만(DB 트리거로 막음)
 */
export const BookEditorNote = ({
  note,
  updatedAt,
}: {
  note: string | null | undefined;
  updatedAt?: string | null;
}) => {
  const text = note?.trim();
  if (!text) return null;
  const written = formatYearMonth(updatedAt);

  return (
    <section
      aria-labelledby='editor-note-heading'
      className='rounded-2xl border border-line p-4 sm:p-5'
    >
      <h2
        id='editor-note-heading'
        className='flex items-center gap-1.5 text-xs font-semibold text-primary'
      >
        <PenLine aria-hidden='true' className='size-3.5' />
        page0127. 에디터
      </h2>
      <p className='mt-2 whitespace-pre-line break-keep leading-[1.75] text-text-strong'>
        {text}
      </p>
      {written && (
        <p className='mt-2 text-xs text-text-subtle tabular-nums'>
          {written} 씀
        </p>
      )}
    </section>
  );
};
