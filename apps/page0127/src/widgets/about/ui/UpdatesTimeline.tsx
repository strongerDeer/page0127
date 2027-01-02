import Link from 'next/link';

import {
  AI_POLICY_NOTICE,
  CHANGELOG,
  type ChangelogEntry,
} from '@/widgets/landing/model/siteInfo';

import { Reveal } from './Reveal';
import { SectionHead } from './SectionHead';

type UpdatesTimelineProps = {
  limit?: number;
  /** 페이지 첫 제목으로 쓸 때 h1 */
  headingAs?: 'h1' | 'h2';
};

/** 세로 선 — 두 목록(처음 보이는 것·접힌 것)이 같은 선 위에 이어져 보이게 */
const LINE =
  'relative before:absolute before:bottom-2 before:left-[11px] before:top-2 before:w-0.5 before:bg-line';

type EntryProps = { entry: ChangelogEntry; latest?: boolean; folded?: boolean };

const Entry = ({ entry, latest, folded }: EntryProps) => {
  // 접힌 이력은 브라우저가 details를 열 때 바로 표시한다. 항목마다 화면 진입을 감시하지 않는다.
  const Body = folded ? 'div' : Reveal;
  return (
    <li className='relative pb-9 pl-12'>
      <span
        aria-hidden='true'
        className={`absolute left-1 top-1.5 size-4 rounded-full border-[3px] ${
          latest
            ? 'border-primary bg-primary ring-4 ring-accent'
            : 'border-line bg-card'
        }`}
      />
      <Body>
        <time className='text-sm font-bold text-primary'>{entry.date}</time>
        {/* text-xl(20px) 은 07 스케일의 heading 단계. 목록 항목이라 h3 로 올리지 않는다 */}
        <p className='mt-1 text-xl font-bold text-text-strong'>
          {entry.updatesTitle ?? entry.title}
        </p>
        {entry.description && (
          <p className='mt-1.5 text-balance text-base text-text-subtle'>
            {entry.description}
          </p>
        )}
      </Body>
    </li>
  );
};

const PolicyNotice = () => (
  <section aria-labelledby='notices-title' className='mt-9'>
    <h2 id='notices-title' className='text-sm font-bold text-text-strong'>
      공지사항
    </h2>
    <details
      id='policy-notice-2027-01-01'
      className='mt-1 scroll-mt-24 border-b border-line text-sm'
    >
      <summary className='cursor-pointer rounded-sm py-2 text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2'>
        {AI_POLICY_NOTICE.updatesTitle}{' '}
        <time
          dateTime={AI_POLICY_NOTICE.date.replaceAll('.', '-')}
          className='inline-block pl-1 text-xs tabular-nums text-text-subtle'
        >
          {AI_POLICY_NOTICE.date}
        </time>
      </summary>
      <p className='mt-1 text-text-subtle'>{AI_POLICY_NOTICE.description}</p>
      <ul className='mt-3 flex flex-wrap gap-x-5 gap-y-2 pb-4 font-semibold text-primary underline-offset-4 [&_a]:underline [&_a:focus-visible]:outline-2 [&_a:focus-visible]:outline-offset-2'>
        <li>
          <Link href='/terms'>이용약관</Link>
        </li>
        <li>
          <Link href={AI_POLICY_NOTICE.href}>개인정보처리방침</Link>
        </li>
      </ul>
    </details>
  </section>
);

/**
 * 업데이트 — 날짜를 지어내지 않는다. CHANGELOG(실제 배포만 기록, 최신순)를 그대로 쓴다.
 * 처음엔 최근 limit 개만 보이고, 나머지는 '전체 이력 보기'로 접어 둔다.
 * 소개 페이지가 홈에 합쳐진 뒤(2026-10-25) 공지·업데이트 페이지(/updates)의 본문이다.
 */
export const UpdatesTimeline = ({
  limit = 5,
  headingAs = 'h2',
}: UpdatesTimelineProps) => {
  const updates = CHANGELOG.filter((entry) => entry !== AI_POLICY_NOTICE);
  // 공지 한 건을 따로 표시하면서 처음 열리는 전체 항목 수는 유지한다.
  const updateLimit = Math.max(0, limit - 1);
  const recent = updates.slice(0, updateLimit);
  const older = updates.slice(updateLimit);

  return (
    <section aria-labelledby='updates-title' className='bg-sunken py-32'>
      <div className='page-width'>
        <SectionHead
          id='updates-title'
          as={headingAs}
          label='공지·업데이트'
          title='계속 자라는 중.'
        />
        <PolicyNotice />
        <section aria-labelledby='feature-updates-title' className='mt-10'>
          <h2
            id='feature-updates-title'
            className='text-2xl font-bold text-text-strong'
          >
            기능 업데이트
          </h2>
          <ol className={`${LINE} mt-6`}>
            {recent.map((entry, i) => (
              <Entry
                key={`${entry.date}-${entry.title}`}
                entry={entry}
                latest={i === 0}
              />
            ))}
          </ol>
          {older.length > 0 && (
            <details className='group'>
              <summary className='cursor-pointer list-none rounded-xl py-2 pl-12 text-sm font-bold text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'>
                <span className='group-open:hidden'>
                  전체 이력 보기 ({older.length}개 더)
                </span>
                <span className='hidden group-open:inline'>이력 접기</span>
              </summary>
              <ol className={`${LINE} mt-6`}>
                {older.map((entry) => (
                  <Entry
                    key={`${entry.date}-${entry.title}`}
                    entry={entry}
                    folded
                  />
                ))}
              </ol>
            </details>
          )}
        </section>
      </div>
    </section>
  );
};
