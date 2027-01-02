import { notFound } from 'next/navigation';

import { renderBookCalendar } from '../../../../(book-calendar)/book-calendar/BookCalendarScreen';

export { metadata } from '../../../../(book-calendar)/book-calendar/BookCalendarScreen';

export const dynamic = 'force-static';
export const revalidate = 300;
export const generateStaticParams = () => [];

export default async function PublicCalendar({
  params,
}: {
  params: Promise<{ day: string; view: string }>;
}) {
  const { day, view } = await params;
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(day) ||
    (view !== 'calendar' && view !== 'list')
  )
    notFound();

  return renderBookCalendar({
    today: day,
    month: day.slice(0, 7),
    filter: 'all',
    view,
    guest: true,
  });
}
