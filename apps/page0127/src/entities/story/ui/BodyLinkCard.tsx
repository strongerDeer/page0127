import Image from 'next/image';
import Link from 'next/link';

import { ArrowRight } from 'lucide-react';

import type { LinkCardData } from '../model/linkCardMarker';

/**
 * 본문 속 가로형 링크 카드(노션 북마크 모양, HJ 2026-12-13).
 *
 * 카드 전체가 하나의 <Link> 라 눌리는 곳이 넓고, 검색엔진은 그냥 내부 링크로 읽는다.
 * 왼쪽에 글자(종류·제목·설명), 오른쪽에 정사각 썸네일. 폰에서도 가로를 유지해 높이를 낮게 둔다.
 * 바탕은 흰색(bg-card)+테두리 — 큰 민트 면은 쓰지 않는다(HJ 규칙). 이미지는 이미 줄여 올린 파일이라 unoptimized.
 */
export const BodyLinkCard = ({ card }: { card: LinkCardData }) => (
  <Link
    href={card.href}
    className='group mt-6 flex items-stretch overflow-hidden rounded-2xl border border-line bg-card no-underline transition-colors hover:border-primary focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none first:mt-0'
  >
    <span className='flex min-w-0 flex-1 flex-col justify-center gap-1 px-4 py-4 break-keep sm:px-5'>
      <span className='text-xs font-medium text-text-subtle'>{card.label}</span>
      <span className='line-clamp-2 font-semibold text-text-strong'>
        {card.title}
      </span>
      {card.description && (
        <span className='line-clamp-2 text-sm leading-relaxed text-text-subtle'>
          {card.description}
        </span>
      )}
      <span className='mt-1 inline-flex items-center gap-1 text-sm text-primary'>
        바로가기
        <ArrowRight
          aria-hidden
          className='size-4 transition-transform group-hover:translate-x-0.5'
        />
      </span>
    </span>
    {card.image && (
      <span className='relative w-28 shrink-0 bg-sunken sm:w-40'>
        <Image
          src={card.image.src}
          width={card.image.width}
          height={card.image.height}
          alt=''
          aria-hidden='true'
          unoptimized
          loading='lazy'
          className='absolute inset-0 size-full object-cover'
          style={{ objectPosition: card.imagePosition ?? 'center' }}
        />
      </span>
    )}
  </Link>
);
