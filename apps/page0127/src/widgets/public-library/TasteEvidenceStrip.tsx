import { ClipboardCheck } from 'lucide-react';

import { IntentPrefetchLink } from '@/shared/ui/IntentPrefetchLink';

import type { PublicTasteTestBadge } from '@/entities/taste-test/server';

const pillClassName = 'rounded-full border border-line px-2 py-0.5';

export const TasteEvidenceStrip = ({
  topics,
  testResult,
}: {
  topics: string[];
  testResult: PublicTasteTestBadge | null;
}) => {
  const keywords = topics.slice(0, 3);
  if (keywords.length === 0 && !testResult) return null;

  return (
    <ul
      aria-label='독서 취향'
      className='mt-2.5 flex flex-wrap items-center gap-1.5 text-[0.8125rem] leading-5 break-keep text-text-body [overflow-wrap:anywhere] max-[359px]:text-xs'
    >
      {keywords.map((topic) => (
        <li key={topic} className={`min-w-0 ${pillClassName}`}>
          #{topic}
        </li>
      ))}
      {testResult && (
        <li className='flex min-w-0'>
          <IntentPrefetchLink
            href={`/taste-test/${testResult.slug}`}
            className={`inline-flex max-w-full items-center gap-1.5 font-medium text-text-strong hover:border-primary hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${pillClassName}`}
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
  );
};
