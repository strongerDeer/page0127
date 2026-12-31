'use client';

import { type ReactNode, useEffect, useState } from 'react';

import {
  Button,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@repo/ui';
import { X } from 'lucide-react';

import {
  januaryReadingGoalKey,
  markJanuaryReadingGoalSeen,
} from '../model/januaryReadingGoal';

type Props = {
  userId: string;
  year: number;
  onSetGoal: () => void;
  fallback: ReactNode;
};

export const JanuaryReadingGoalPrompt = ({
  userId,
  year,
  onSetGoal,
  fallback,
}: Props) => {
  const [state, setState] = useState<
    'checking' | 'open' | 'skipped' | 'closed'
  >('checking');
  const key = januaryReadingGoalKey(userId, year);

  useEffect(() => {
    let active = true;
    const showOnce = () => {
      if (active)
        setState(markJanuaryReadingGoalSeen(window, key) ? 'open' : 'skipped');
    };
    const frame = requestAnimationFrame(() => {
      const locks = navigator.locks;
      // 같은 계정의 두 탭이 동시에 열려도 가능한 브라우저에서는 한 탭만 기록한다.
      if (locks) void locks.request(key, showOnce).catch(showOnce);
      else showOnce();
    });
    return () => {
      active = false;
      cancelAnimationFrame(frame);
    };
  }, [key]);

  if (state === 'skipped') return fallback;
  if (state !== 'open') return null;

  return (
    <Dialog open onOpenChange={(open) => !open && setState('closed')}>
      <DialogContent showCloseButton={false} className='sm:max-w-sm'>
        <DialogClose asChild>
          <Button
            type='button'
            variant='ghost'
            size='icon-sm'
            aria-label='닫기'
            className='absolute top-3 right-3'
          >
            <X aria-hidden='true' />
          </Button>
        </DialogClose>
        <DialogHeader className='pr-6 text-left'>
          <DialogTitle>{year}년, 몇 권 읽어 볼까요?</DialogTitle>
          <DialogDescription>
            목표를 정하면 내 서재에서 읽은 권수와 진행률을 확인할 수 있어요.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild>
            <Button type='button' variant='outline'>
              나중에 할게요
            </Button>
          </DialogClose>
          <Button
            type='button'
            onClick={() => {
              setState('closed');
              onSetGoal();
            }}
          >
            올해 목표 정하기
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
