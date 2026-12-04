import Image from 'next/image';
import Link from 'next/link';

import { getTasteTestResult, slugOfTypeName } from '@/entities/taste-test';

/** 잘 맞는·서로 추천 책장 — 그 타입 그림과 함께, 누르면 그 타입 결과로 건너간다 */
export const PairCard = ({
  label,
  name,
  why,
}: {
  label: string;
  name: string;
  why: string;
}) => {
  const slug = slugOfTypeName(name);
  const other = slug ? getTasteTestResult(slug) : null;
  const body = (
    <>
      {other && (
        <Image
          src={other.image}
          alt=''
          aria-hidden
          width={72}
          height={72}
          unoptimized
          className='size-16 shrink-0 object-contain sm:size-[72px]'
        />
      )}
      <span className='min-w-0'>
        <span className='block text-xs text-text-subtle'>{label}</span>
        <span className='mt-0.5 block font-bold break-keep text-text-strong'>
          {name}
        </span>
        <span className='mt-1 block text-sm break-keep text-text-body'>
          {why}
        </span>
      </span>
    </>
  );
  const box =
    'flex items-center gap-3 rounded-xl border border-line bg-card p-3.5 sm:gap-4 sm:p-4';
  return slug ? (
    <Link
      href={`/taste-test/${slug}`}
      className={`${box} transition-colors hover:border-primary`}
    >
      {body}
    </Link>
  ) : (
    <div className={box}>{body}</div>
  );
};
