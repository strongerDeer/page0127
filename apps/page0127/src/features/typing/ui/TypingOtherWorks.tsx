import Image from 'next/image';
import Link from 'next/link';

import { ArrowRight } from 'lucide-react';

/**
 * "다른 작품도 필사해 보기" — 필사 페이지끼리 서로 잇는 카드 (서버 컴포넌트, HJ 2026-12-01 A안).
 *
 * 필사 페이지는 GNB 없는 단독 화면이라, 한 작품을 다 치고 나면 다른 작품으로 갈 길이 없었다.
 * 지금 보는 작품만 빼고 나머지를 보여 준다. 작품이 늘면 아래 목록에 한 줄 더한다.
 * (☰ 목차 widgets/Gnb/model/tocLinks.ts 의 '온라인 필사' 줄도 같이)
 */
export type TypingWorkSlug = 'little-prince' | 'christmas-carol';

const WORKS: {
  slug: TypingWorkSlug;
  href: string;
  title: string;
  desc: string;
  face: string;
}[] = [
  {
    slug: 'little-prince',
    href: '/typing/little-prince',
    title: '『어린 왕자』',
    desc: '한글 번역 전문 27장 · 한타',
    face: '/typing/kid-happy.webp',
  },
  {
    slug: 'christmas-carol',
    href: '/typing/christmas-carol',
    title: '『크리스마스 캐럴』',
    desc: '1장 한글 번역 · 영어 원문',
    face: '/typing/carol/face-happy.webp',
  },
];

export const TypingOtherWorks = ({ current }: { current: TypingWorkSlug }) => {
  const others = WORKS.filter((w) => w.slug !== current);
  if (others.length === 0) return null;
  return (
    <section
      aria-labelledby='typing-other-works'
      className='flex flex-col gap-3'
    >
      <h2
        id='typing-other-works'
        className='text-lg font-bold text-text-strong'
      >
        다른 작품도 필사해 보기
      </h2>
      <ul className='grid gap-3 sm:grid-cols-2'>
        {others.map((w) => (
          <li key={w.slug}>
            <Link
              href={w.href}
              className='group flex items-center gap-4 rounded-2xl border border-line-soft bg-card p-4 transition-colors hover:bg-accent'
            >
              <Image
                src={w.face}
                alt=''
                aria-hidden='true'
                width={56}
                height={56}
                // public/typing 의 150px 로컬 WebP — 변환 한도를 쓰지 않게 그대로 그린다
                unoptimized
                // 픽셀 그림 — 흐리게 늘리지 않는다
                className='size-14 shrink-0 rounded-xl [image-rendering:pixelated]'
              />
              <span className='flex min-w-0 flex-1 flex-col gap-0.5'>
                <span className='font-bold text-text-strong'>
                  {w.title} 온라인 필사
                </span>
                <span className='text-sm text-text-subtle'>{w.desc}</span>
              </span>
              <ArrowRight
                aria-hidden
                className='size-5 shrink-0 text-text-subtle transition-transform group-hover:translate-x-0.5'
              />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
};
