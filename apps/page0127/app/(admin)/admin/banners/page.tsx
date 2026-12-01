import { getAllCovers } from '@/features/admin-banners/api/getAllCovers';
import { getAllSlides } from '@/features/admin-banners/api/getAllSlides';
import { getSlideEvents } from '@/features/admin-banners/api/getSlideEvents';
import { BannerManager } from '@/features/admin-banners/ui/BannerManager';
import { CoverManager } from '@/features/admin-banners/ui/CoverManager';

/**
 * 홈 표지·띠지 관리 — 2026-12-01 HJ "배너랑 표지 분리".
 * 표지(cover_themes)는 기간 동안 하나, 띠지(hero_slides)는 여러 개가 7초마다 돌아간다.
 */
export default async function AdminBannersPage() {
  const [slides, covers, events] = await Promise.all([
    getAllSlides(),
    getAllCovers(),
    getSlideEvents(),
  ]);
  return (
    <section className='flex flex-col gap-10'>
      <div>
        <h1 className='mb-4 text-base font-medium'>표지</h1>
        <CoverManager initial={covers} />
      </div>
      <div>
        <h1 className='mb-4 text-base font-medium'>띠지 배너</h1>
        <BannerManager initial={slides} events={events} />
      </div>
    </section>
  );
}
