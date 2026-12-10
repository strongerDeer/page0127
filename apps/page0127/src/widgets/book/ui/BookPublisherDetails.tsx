import { decodeHtmlEntities } from '@/shared/lib/htmlEntities';

export const BookPublisherDetails = ({
  description,
  toc,
}: {
  description: string | null;
  toc: string | null;
}) => {
  const introduction = description?.trim();
  const contents = toc?.trim();

  return (
    <>
      {introduction && (
        <section className='border-t border-line pt-6'>
          <h2 className='heading-2'>책 소개</h2>
          <p className='mt-3 whitespace-pre-line wrap-anywhere break-keep leading-[1.8] text-text-body'>
            {decodeHtmlEntities(introduction)}
          </p>
        </section>
      )}

      {contents && (
        <details className='group border-t border-line pt-6'>
          <summary className='flex cursor-pointer list-none items-center justify-between [&::-webkit-details-marker]:hidden'>
            <h2 className='heading-2'>목차</h2>
            <span
              aria-hidden='true'
              className='text-sm font-medium text-text-subtle group-hover:text-text-strong'
            >
              <span className='group-open:hidden'>펼치기</span>
              <span className='hidden group-open:inline'>접기</span>
            </span>
          </summary>
          <p className='mt-3 whitespace-pre-line wrap-anywhere break-keep text-sm leading-[1.8] text-text-body'>
            {decodeHtmlEntities(contents)}
          </p>
        </details>
      )}
    </>
  );
};
