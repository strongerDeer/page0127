import { useId, useState } from 'react';

import { BookCover } from '@repo/ui';
import { ChevronDown, ChevronRight, ClipboardCheck } from 'lucide-react';

import { IntentPrefetchLink } from '@/shared/ui/IntentPrefetchLink';

import { toCoverSource } from '@/entities/book/model/coverSource';
import { isOfficialUsername } from '@/entities/profile/model/officialLibrary';

import { toIdentityLabel } from './model/readerCard';

import type { LibraryTaste } from './model/libraryTaste';
import type { ReaderIdentity } from './model/readerCard';
import type { PublicTasteTestBadge } from '@/entities/taste-test/server';

const headlineClass =
  'mt-1.5 text-left text-lg leading-snug font-semibold break-keep text-text-strong [overflow-wrap:anywhere] md:text-[1.1875rem]';
const interactive =
  'hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';

export const TasteEvidenceStrip = ({
  identity,
  taste,
  username,
  isOwnProfile,
  testResult,
}: {
  identity: ReaderIdentity | null;
  taste: LibraryTaste | null;
  username: string;
  isOwnProfile: boolean;
  testResult: PublicTasteTestBadge | null;
}) => {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const analysis = identity?.source === 'analysis' ? taste : null;
  const books = analysis?.books ?? [];
  const topics = analysis?.topics ?? [];
  const detailHref = !analysis
    ? null
    : isOwnProfile
      ? `/dashboard/taste-analysis/${analysis.id}`
      : isOfficialUsername(username)
        ? `/${username}/taste`
        : null;
  const headline = identity && (
    <>
      <span className='sr-only'>{toIdentityLabel(identity)} </span>
      {analysis?.headline || identity.name}
    </>
  );

  return (
    <>
      {books.length > 0 ? (
        <button
          type='button'
          className={`${headlineClass} ${interactive}`}
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen(!open)}
        >
          {headline}
          <span className='sr-only'> 취향이 드러나는 책</span>
          <ChevronDown
            aria-hidden
            className={`ml-1 inline-block size-5 text-primary ${open ? 'rotate-180' : ''}`}
          />
        </button>
      ) : detailHref ? (
        <IntentPrefetchLink
          href={detailHref}
          className={`block w-fit ${headlineClass} ${interactive}`}
        >
          {headline}
          <ChevronRight
            aria-hidden
            className='ml-1 inline-block size-5 text-primary'
          />
        </IntentPrefetchLink>
      ) : (
        headline && <p className={headlineClass}>{headline}</p>
      )}
      {(topics.length > 0 || testResult) && (
        <ul
          aria-label='독서 취향'
          className='mt-2 flex flex-wrap items-center gap-1.5 text-xs leading-5 font-normal break-keep text-text-body [overflow-wrap:anywhere] md:text-[0.8125rem]'
        >
          {topics.map((topic) => (
            <li
              key={topic}
              className='min-w-0 rounded-full bg-muted px-2.5 py-0.5 dark:bg-card'
            >
              #{topic}
            </li>
          ))}
          {testResult && (
            <li className='flex min-w-0'>
              <IntentPrefetchLink
                href={`/taste-test/${testResult.slug}`}
                className={`inline-flex max-w-full items-center gap-1.5 rounded-full border border-line px-2 py-0.5 font-medium text-text-strong hover:border-primary ${interactive}`}
              >
                <ClipboardCheck
                  aria-hidden
                  className='size-3.5 shrink-0 text-primary'
                />
                <span>
                  <span className='sr-only'>성향 테스트 결과: </span>
                  {testResult.name}
                </span>
              </IntentPrefetchLink>
            </li>
          )}
        </ul>
      )}
      {books.length > 0 && (
        <section
          id={panelId}
          hidden={!open}
          className='mt-4 max-w-lg rounded-2xl border border-line-soft bg-card px-4 pt-4 sm:px-5'
        >
          {open && (
            <>
              <h2 className='pb-3 text-base font-bold text-text-strong'>
                취향이 드러나는 책
              </h2>
              <ul>
                {books.map((book) => (
                  <li key={book.id} className='border-t border-line-soft'>
                    <IntentPrefetchLink
                      href={`/${username}/${book.id}${isOwnProfile ? '' : '/info'}`}
                      className={`flex items-center gap-3 py-3 text-text-strong ${interactive}`}
                    >
                      <span className='relative h-[72px] w-12 shrink-0'>
                        <BookCover
                          {...toCoverSource(book)}
                          title={book.title}
                          decorative
                          size='fill'
                          sizes='48px'
                          small
                        />
                      </span>
                      <span className='grid min-w-0 flex-1 gap-0.5 break-keep [overflow-wrap:anywhere]'>
                        {book.topic && (
                          <span className='text-xs text-primary'>
                            #{book.topic}
                          </span>
                        )}
                        <strong className='text-sm sm:text-base'>
                          {book.title}
                        </strong>
                        {book.author && (
                          <span className='text-xs text-text-body'>
                            {book.author}
                          </span>
                        )}
                      </span>
                      <ChevronRight
                        aria-hidden
                        className='size-4 shrink-0 text-text-body'
                      />
                    </IntentPrefetchLink>
                  </li>
                ))}
              </ul>
              {detailHref && (
                <IntentPrefetchLink
                  href={detailHref}
                  className={`flex items-center justify-end gap-1 border-t border-line-soft py-3 text-sm font-semibold text-primary ${interactive}`}
                >
                  취향 분석 전체 보기{' '}
                  <ChevronRight aria-hidden className='size-4' />
                </IntentPrefetchLink>
              )}
            </>
          )}
        </section>
      )}
    </>
  );
};
