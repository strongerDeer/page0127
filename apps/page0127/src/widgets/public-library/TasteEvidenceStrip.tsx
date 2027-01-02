import { toIdentityLabel } from './model/readerCard';

import type { LibraryTaste } from './model/libraryTaste';
import type { ReaderIdentity } from './model/readerCard';

const headlineClass =
  'mt-1.5 text-left text-lg leading-snug font-semibold break-keep text-text-strong [overflow-wrap:anywhere] md:text-[1.1875rem]';
export const TasteEvidenceStrip = ({
  identity,
  taste,
}: {
  identity: ReaderIdentity | null;
  taste: LibraryTaste | null;
}) => {
  const analysis = identity?.source === 'analysis' ? taste : null;
  const topics = analysis?.topics ?? [];
  const headline = identity && (
    <>
      <span className='sr-only'>{toIdentityLabel(identity)} </span>
      {analysis?.headline || identity.name}
    </>
  );

  return (
    <>
      {headline && <p className={headlineClass}>{headline}</p>}
      {topics.length > 0 && (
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
        </ul>
      )}
    </>
  );
};
