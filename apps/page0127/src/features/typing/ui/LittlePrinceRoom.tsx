'use client';

import { type ComponentProps, useRef } from 'react';

import dynamic from 'next/dynamic';

import { useNearViewport } from '@/shared/lib/hooks/useNearViewport';

import type { TypingRoom } from './TypingRoom';

type Props = Omit<ComponentProps<typeof TypingRoom>, 'work'>;

// 시작 화면 크기를 미리 잡아 순위표와 진행도가 밀리지 않게 한다.
export const LoadingRoom = () => (
  <div
    id='typing-room'
    role='status'
    className='grid h-[437px] scroll-mt-6 place-items-center rounded-2xl bg-sunken text-sm text-text-subtle min-[721px]:h-[593px]'
  >
    필사 창을 준비하고 있어요.
  </div>
);

const Room = dynamic<Props>(
  () =>
    Promise.all([
      import('./TypingRoom'),
      import('@/entities/typing/content/littlePrinceWork'),
    ]).then(([{ TypingRoom }, { littlePrinceWork }]) => {
      const PrinceRoom = (props: Props) => (
        <TypingRoom {...props} work={littlePrinceWork} />
      );
      return PrinceRoom;
    }),
  { loading: LoadingRoom }
);

// 본문 27장을 첫 HTML에 직렬화하지 않는다. 이어 쓰기는 스크롤을 기다리지 않는다.
export const LittlePrinceRoom = (props: Props) => {
  const ref = useRef<HTMLDivElement>(null);
  const near = useNearViewport(ref, {
    rootMargin: '120px 0px',
    enabled: !props.initialResume,
  });
  return (
    <div ref={ref}>
      {near || props.initialResume ? <Room {...props} /> : <LoadingRoom />}
    </div>
  );
};
