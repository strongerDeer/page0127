import { MissingSpineArt } from '@/widgets/not-found';

type EmptyShelfNoteProps = {
  title: string;
  description: string;
};

/**
 * 방문자가 보는 빈 서재 안내 — 숫자판 대신 그림 한 장과 한 줄.
 *
 * 왜: 완독 0권 서재를 방문자가 열면 "누적 완독 0권 · 하루 평균 0쪽 · 약 0일의 독서"가
 * 먼저 보였다(2026-11-29 브랜드 점검). 처음 온 사람에게는 빈 성적표라 page0127.이
 * 무엇을 보여 주는 곳인지 전해지지 않는다. 0을 세지 않고 "아직 비어 있다"고만 말한다.
 *
 * 주인 시점 빈 상태는 첫 책 이탈 진단 작업과 맞춰야 해서 여기서 건드리지 않는다.
 */
export const EmptyShelfNote = ({ title, description }: EmptyShelfNoteProps) => (
  <div className='flex flex-col items-center gap-3 py-6 text-center'>
    <MissingSpineArt className='h-20 w-32' />
    <p className='font-medium text-foreground'>{title}</p>
    <p className='text-sm text-muted-foreground'>{description}</p>
  </div>
);
