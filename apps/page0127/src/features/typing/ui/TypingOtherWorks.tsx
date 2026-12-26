import Image from 'next/image';
import Link from 'next/link';

import { ArrowRight } from 'lucide-react';

import { typingCards, type TypingWorkSlug } from '../model/typingCards';
export type { TypingWorkSlug } from '../model/typingCards';

export const TypingOtherWorks = ({ current }: { current: TypingWorkSlug }) => {
  const others = typingCards.filter((w) => w.slug !== current);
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
