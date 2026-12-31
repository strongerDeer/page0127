'use client';
import { useState } from 'react';

import Image from 'next/image';
import Link from 'next/link';

import { ChevronRight, Keyboard } from 'lucide-react';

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
        <Link href='/typing/little-prince' prefetch={false}>
          <Image
            unoptimized
            width={54}
            height={48}
            src='/images/discover/little-prince.webp'
            alt=''
          />
          어린 왕자
          <ChevronRight />
        </Link>
        <Link href='/typing/christmas-carol' prefetch={false}>
          <Image
            unoptimized
            width={54}
            height={48}
            src='/images/discover/christmas-carol.webp'
            alt=''
          />
          크리스마스 캐럴
          <ChevronRight />
        </Link>
      </nav>
    </>
  );
};
