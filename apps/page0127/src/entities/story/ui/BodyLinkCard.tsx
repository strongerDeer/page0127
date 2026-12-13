import Image from 'next/image';
import Link from 'next/link';

import { ArrowRight } from 'lucide-react';

import type { LinkCardData } from '../model/linkCardMarker';

/**
 * 본문 속 링크 카드 — 책 정보 페이지의 "책 이야기 카드"(widgets/story/StoryLinkBanner)와 같은 모양(HJ 2026-12-13).
 *
 * 좁으면(컨테이너 36rem 미만) 그림이 위, 넓으면 그림이 왼쪽 38%. 그림 칸은 공유용 가로 비율(1200×630)로
 * 잡고 cover 로 채운다. 폭 기준은 화면이 아니라 컨테이너(@container)라 본문 칸 폭에 맞춰 바뀐다.
 * 카드 전체가 하나의 <Link> 라 버튼 모양은 <span> 이다(링크 안에 버튼을 넣지 않는다).
 * 이미지는 이미 줄여 올린 파일이라 unoptimized. 큰 민트 면은 쓰지 않는다(흰 바탕+테두리).
 */
export const BodyLinkCard = ({ card }: { card: LinkCardData }) => (
  <div className='@container/story mt-6 first:mt-0'>
    <Link
      href={card.href}
      className='group block overflow-hidden rounded-2xl border border-line bg-card no-underline transition-shadow hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary @min-[36rem]/story:flex'
    >
      {card.image && (
        <span className='relative block aspect-[1200/630] shrink-0 overflow-hidden border-b border-line-soft bg-sunken @min-[36rem]/story:aspect-auto @min-[36rem]/story:w-[min(38%,20rem)] @min-[36rem]/story:border-r @min-[36rem]/story:border-b-0'>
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
      <span className='block min-w-0 p-4 @min-[36rem]/story:flex @min-[36rem]/story:flex-1 @min-[36rem]/story:flex-col @min-[36rem]/story:p-5'>
        <span className='block text-xs font-semibold text-primary'>
          page0127. {card.label}
        </span>
        <span className='mt-1 block font-semibold wrap-anywhere break-keep text-text-strong'>
          {card.title}
        </span>
        {card.description && (
          <span className='mt-1 line-clamp-2 block text-sm wrap-anywhere break-keep text-text-subtle'>
            {card.description}
          </span>
        )}
        <span className='mt-4 flex items-center justify-between gap-3 border-t border-line pt-3 text-sm font-semibold text-text-strong'>
          {card.cta}
          <span className='flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none'>
            <ArrowRight aria-hidden='true' className='size-4' />
          </span>
        </span>
      </span>
    </Link>
  </div>
);
