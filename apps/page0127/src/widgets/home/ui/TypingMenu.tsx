'use client';
import { useState } from 'react';

import Image from 'next/image';
import Link from 'next/link';

import { isPreOptimizedImageSrc } from '@repo/ui';
import { ChevronRight, Keyboard } from 'lucide-react';

const works = [
  { slug: 'little-prince', title: '어린 왕자' },
  { slug: 'christmas-carol', title: '크리스마스 캐럴' },
];

export const TypingMenu = () => {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type='button'
        aria-expanded={open}
        aria-controls='typing-books'
        onClick={() => setOpen(!open)}
      >
        <Keyboard />
        <span>
          온라인 필사<small>한 줄씩 타이핑</small>
        </span>
      </button>
      <nav id='typing-books' hidden={!open} aria-label='필사할 작품 선택'>
        {works.map(({ slug, title }) => {
          const src = '/images/discover/' + slug + '.webp';
          return (
            <Link key={slug} href={'/typing/' + slug} prefetch={false}>
              <Image
                unoptimized={isPreOptimizedImageSrc(src)}
                width={54}
                height={48}
                src={src}
                alt=''
              />
              {title}
              <ChevronRight />
            </Link>
          );
        })}
      </nav>
    </>
  );
};
