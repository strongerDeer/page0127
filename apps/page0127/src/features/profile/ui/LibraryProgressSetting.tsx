'use client';

import { useState, useTransition } from 'react';

import { Switch } from '@repo/ui';

import { setLibraryProgressVisibility } from '../api/libraryProgressActions';

import type { LibraryProgressVisibility } from '@/entities/profile/model/libraryProgress';

const items = [
  { key: 'goal', label: '올해 독서 목표 달성률 공개' },
  { key: 'bingo', label: '독서 빙고 진행 수치 공개' },
] as const;

export const LibraryProgressSetting = ({
  initial,
}: {
  initial: LibraryProgressVisibility;
}) => {
  const [values, setValues] = useState(initial);
  const [message, setMessage] = useState('');
  const [pending, startTransition] = useTransition();
  const update = (key: keyof LibraryProgressVisibility, enabled: boolean) => {
    setMessage('');
    startTransition(async () => {
      const saved = await setLibraryProgressVisibility(key, enabled).catch(
        () => false
      );
      if (!saved) {
        setMessage('변경을 저장하지 못했어요. 다시 시도해 주세요.');
        return;
      }
      setValues((previous) => ({ ...previous, [key]: enabled }));
      setMessage('공개 설정을 저장했어요.');
    });
  };
  return (
    <section
      className='mt-6 space-y-3 rounded-2xl bg-sunken px-5 py-4'
      aria-labelledby='library-progress-title'
    >
      <h2
        id='library-progress-title'
        className='text-sm font-medium text-text-strong'
      >
        독서 진행 공개
      </h2>
      <p id='library-progress-help' className='text-sm text-text-subtle'>
        서재를 볼 수 있는 사람에게만 진행 수치를 보여줘요. 목표 달성률은 공개한
        책으로 계산해요.
      </p>
      {items.map(({ key, label }) => (
        <div className='flex items-center justify-between gap-4' key={key}>
          <label htmlFor={`library-progress-${key}`} className='text-sm'>
            {label}
          </label>
          <Switch
            id={`library-progress-${key}`}
            aria-describedby='library-progress-help'
            checked={values[key]}
            disabled={pending}
            onCheckedChange={(checked) => update(key, checked)}
          />
        </div>
      ))}
      {message && (
        <p role='status' className='text-sm text-text-subtle'>
          {message}
        </p>
      )}
    </section>
  );
}
