import { useRef } from 'react';

import {
  parseStoryPoll,
  POLL_LIMITS,
  type StoryPollConfig,
} from '@/entities/story/model/poll';

import { BRAHMS_POLL, getStoryPoll } from '@/features/story-poll/model';

const field =
  'w-full min-w-0 rounded-md border border-line bg-transparent px-3 py-2 text-sm disabled:bg-accent';
const button =
  'min-h-10 rounded-md border border-line px-3 text-sm font-medium hover:bg-accent';

type Props = {
  slug: string;
  poll: StoryPollConfig | null;
  onChange: (value: StoryPollConfig | null) => void;
  hasMap: boolean;
  locked: boolean;
  counts?: Record<string, number> | null;
};

export const StoryPollEditor = ({
  slug,
  poll,
  onChange,
  hasMap,
  locked,
  counts,
}: Props) => {
  const legacy = getStoryPoll(slug);
  const nextId = useRef(1);
  const total = Object.values(counts ?? {}).reduce(
    (sum, count) => sum + count,
    0
  );
  const addPoll = () =>
    onChange({
      ...(slug === 'brahms'
        ? BRAHMS_POLL
        : {
            question: '',
            choices: [
              { id: 'option-1', label: '' },
              { id: 'option-2', label: '' },
            ],
            closed: false,
          }),
      placement: hasMap ? 'map' : 'end',
    });
  const addChoice = () => {
    if (!poll) return;
    while (poll.choices.some((c) => c.id === 'option-' + nextId.current))
      nextId.current++;
    onChange({
      ...poll,
      choices: [
        ...poll.choices,
        { id: 'option-' + nextId.current++, label: '' },
      ],
    });
  };
  const editChoice = (
    id: string,
    change: { label?: string; description?: string }
  ) => {
    if (poll)
      onChange({
        ...poll,
        choices: poll.choices.map((c) =>
          c.id === id ? { ...c, ...change } : c
        ),
      });
  };
  const current = legacy ?? poll;

  return (
    <section
      aria-label='독자 투표'
      className='min-w-0 space-y-4 rounded-xl border border-line p-4 text-sm'
    >
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <h2 className='font-semibold'>독자 투표</h2>
        {!current ? (
          <button type='button' className={button} onClick={addPoll}>
            {slug === 'brahms' ? '브람스 투표 추가' : '투표 추가'}
          </button>
        ) : (
          poll &&
          !locked && (
            <button
              type='button'
              className={button}
              onClick={() => onChange(null)}
            >
              투표 빼기
            </button>
          )
        )}
      </div>
      {!current && (
        <p className='text-text-subtle'>
          글에 질문 하나와 선택지 2~7개를 넣을 수 있어요. 공개한 뒤부터 투표를
          받아요.
        </p>
      )}
      {legacy && (
        <p>{legacy.question} · 기존 투표는 결과만 확인할 수 있어요.</p>
      )}
      {poll && !legacy && (
        <>
          <fieldset disabled={locked} className='min-w-0 space-y-3'>
            <label className='grid gap-1'>
              질문
              <input
                className={field}
                value={poll.question}
                maxLength={POLL_LIMITS.question}
                onChange={(e) =>
                  onChange({ ...poll, question: e.target.value })
                }
              />
            </label>
            {poll.choices.map((choice, i) => (
              <div
                key={choice.id}
                className='grid gap-2 rounded-lg bg-accent/40 p-3 sm:grid-cols-[1fr_2fr_auto] sm:items-end'
              >
                <label className='grid min-w-0 gap-1'>
                  선택지 {i + 1}
                  <input
                    className={field}
                    maxLength={POLL_LIMITS.label}
                    value={choice.label}
                    onChange={(e) =>
                      editChoice(choice.id, { label: e.target.value })
                    }
                  />
                </label>
                <label className='grid min-w-0 gap-1'>
                  설명 {i + 1} (선택)
                  <input
                    className={field}
                    maxLength={POLL_LIMITS.description}
                    value={choice.description ?? ''}
                    onChange={(e) =>
                      editChoice(choice.id, { description: e.target.value })
                    }
                  />
                </label>
                {!locked && poll.choices.length > 2 && (
                  <button
                    type='button'
                    className={button}
                    aria-label={'선택지 ' + (i + 1) + ' 삭제'}
                    onClick={() =>
                      onChange({
                        ...poll,
                        choices: poll.choices.filter((c) => c.id !== choice.id),
                      })
                    }
                  >
                    삭제
                  </button>
                )}
              </div>
            ))}
            {!locked && poll.choices.length < POLL_LIMITS.choices && (
              <button type='button' className={button} onClick={addChoice}>
                선택지 추가
              </button>
            )}
          </fieldset>
          <div className='flex flex-wrap items-center gap-4'>
            <label className='flex items-center gap-2'>
              위치
              <select
                value={poll.placement}
                className='rounded-md border border-line bg-transparent p-2'
                onChange={(e) =>
                  onChange({
                    ...poll,
                    placement: e.target.value === 'map' ? 'map' : 'end',
                  })
                }
              >
                <option value='map' disabled={!hasMap}>
                  인물관계도 아래
                </option>
                <option value='end'>글 끝</option>
              </select>
            </label>
            <label className='flex min-h-10 items-center gap-2'>
              <input
                type='checkbox'
                checked={poll.closed}
                onChange={(e) =>
                  onChange({ ...poll, closed: e.target.checked })
                }
              />
              투표 마감
            </label>
          </div>
          <p className='text-xs text-text-subtle'>
            {locked
              ? '기록 보호를 위해 위치와 마감 여부만 바꿀 수 있어요.'
              : '첫 투표 후에는 주소와 질문, 선택지를 바꾸거나 글을 삭제할 수 없어요.'}{' '}
            변경 사항은 글을 저장하면 반영돼요.
          </p>
          {!parseStoryPoll(poll) && (
            <p className='text-destructive'>
              질문과 서로 다른 선택지를 모두 채워 주세요.
            </p>
          )}
          {!hasMap && poll.placement === 'map' && (
            <p className='text-destructive'>
              인물관계도를 추가하거나 위치를 글 끝으로 바꿔 주세요.
            </p>
          )}
        </>
      )}
      {current && (
        <div className='space-y-2 border-t border-line pt-3'>
          {counts === null && locked ? (
            <p role='status'>
              투표 결과를 불러오지 못했어요. 새로고침해 주세요.
            </p>
          ) : (
            <>
              <strong>투표 결과 · 총 {total}표</strong>
              {total > 0 && (
                <dl>
                  {current.choices.map((c) => (
                    <div key={c.id} className='flex justify-between gap-3 py-1'>
                      <dt className='break-all'>{c.label}</dt>
                      <dd className='shrink-0 tabular-nums'>
                        {counts?.[c.id] ?? 0}표
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
};
