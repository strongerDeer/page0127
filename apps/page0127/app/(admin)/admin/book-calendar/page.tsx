import { getAdminBookEvents } from '@/features/admin-book-calendar/api/getAdminBookEvents';
import { BookEventManager } from '@/features/admin-book-calendar/ui/BookEventManager';

/**
 * 책 달력 어드민(2026-12-05 HJ) — 행사·전시·기념일을 직접 골라 넣는다. 자동 수집은 하지 않는다.
 * 공개한 줄은 오늘의 문장 위 한 줄과 책 달력 페이지가 함께 읽는다.
 */
export default async function AdminBookCalendarPage() {
  const events = await getAdminBookEvents();
  return (
    <section>
      <h1 className='mb-1 text-base font-medium'>책 달력</h1>
      <p className='mb-4 text-xs text-text-subtle'>
        도서전 같은 전국 단위 행사·책 전시·책 기념일을 넣어요. 출처로 확인한
        날짜만 넣어 주세요. 전시는 시작하는 날과 끝나기 7일 전부터만 오늘의 문장
        위에 떠요.
      </p>
      <BookEventManager events={events} />
    </section>
  );
}
