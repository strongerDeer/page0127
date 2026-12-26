import { toKstDateKey } from '@/shared/lib/date';

// 본문을 불러오지 않고 둘러보기 배너와 필사 페이지의 다른 작품 안내에 같은 목록을 쓴다.
export type TypingWorkSlug = 'little-prince' | 'christmas-carol';

export const typingCards: {
  slug: TypingWorkSlug;
  href: string;
  title: string;
  desc: string;
  face: string;
  hero: string;
  theme: string;
}[] = [
  {
    slug: 'little-prince',
    href: '/typing/little-prince',
    title: '『어린 왕자』',
    desc: '한글 번역 전문 27장 · 한타',
    hero: '/typing/hero-typing-still.webp',
    theme: 'from-[#122955] to-[#325896]',
    face: '/typing/kid-happy.webp',
  },
  {
    slug: 'christmas-carol',
    href: '/typing/christmas-carol',
    title: '『크리스마스 캐럴』',
    desc: '1장 한글 번역 · 영어 원문',
    hero: '/typing/carol/hero-1080.webp',
    theme: 'from-[#274a39] via-[#182d1f] to-[#182d1f]',
    face: '/typing/carol/face-happy.webp',
  },
];

export function orderedTypingCards(at: Date) {
  if (toKstDateKey(at).slice(5, 7) !== '12') return typingCards;
  return [...typingCards].sort(
    (a, b) =>
      Number(b.slug === 'christmas-carol') -
      Number(a.slug === 'christmas-carol')
  );
}
