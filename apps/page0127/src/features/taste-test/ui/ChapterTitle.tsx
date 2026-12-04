/** 결과 안의 작은 장 제목 — 앞에 짧은 선을 그어 책의 장 머리처럼 */
export const ChapterTitle = ({
  children,
  id,
}: {
  children: React.ReactNode;
  /** aria-labelledby 로 섹션 이름을 걸 때 */
  id?: string;
}) => (
  <h2
    id={id}
    className='flex items-center gap-2.5 text-base font-bold text-text-strong'
  >
    <span aria-hidden className='h-0.5 w-4 rounded-full bg-primary' />
    {children}
  </h2>
);
