'use client';

import { useActionState, useEffect, useId, useRef } from 'react';

import { Button } from '@repo/ui';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
} from '@repo/ui';
import { toast } from 'sonner';

import { SubmitButton } from '@/shared/ui/SubmitButton';

import {
  type ReadingGoalActionState,
  updateReadingGoalAction,
} from '@/features/profile/api/updateReadingGoalAction';

type Props = {
  /** 다이얼로그 열림 상태 */
  isOpen: boolean;

  /** 다이얼로그 닫기 핸들러 */
  onClose: () => void;

  /** 현재 연도 */
  currentYear: number;

  /** 현재 목표 (없으면 null) */
  currentGoal: { year: number; target: number } | null;

  /** 업데이트 성공 콜백 */
  onSuccess: () => void;
  showGoalCard?: boolean;
};

// useActionState의 초기 상태 (아직 제출 전)
const initialState: ReadingGoalActionState = { status: 'idle', message: '' };

/**
 * 연간 독서 목표 설정 다이얼로그
 *
 * 학습 포인트 (useActionState 전환):
 * - 올해 목표 권수만 입력 받고, 연도는 서울 기준으로 표시한다
 * - 제출은 onSubmit/preventDefault 대신 <form action={formAction}>
 * - 성공/실패 후처리(toast·콜백)는 state 변화를 useEffect로 감지
 */
export const ReadingGoalDialog = ({ isOpen, ...form }: Props) => (
  <Dialog open={isOpen} onOpenChange={(open) => !open && form.onClose()}>
    <DialogContent onOpenAutoFocus={(event) => event.preventDefault()}>
      <ReadingGoalForm {...form} />
    </DialogContent>
  </Dialog>
);

export const ReadingGoalForm = ({
  onClose,
  currentYear,
  currentGoal,
  onSuccess,
  showGoalCard = false,
}: Omit<Props, 'isOpen'>) => {
  const targetId = useId();
  const targetInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    targetInput.current?.focus({ preventScroll: true });
  }, []);

  // [state, formAction] — Server Action을 연결
  // isPending은 제출 버튼(SubmitButton)이 useFormStatus로 직접 읽으므로 구조분해하지 않음
  const [state, formAction] = useActionState(
    updateReadingGoalAction,
    initialState
  );
  const currentTarget =
    currentGoal?.year === currentYear ? currentGoal.target : null;
  const hasCurrentGoal = currentTarget !== null;

  // action이 반환한 state가 바뀌면 후처리 (toast + 성공 시 부모 콜백)
  // 콜백은 부모에서 useCallback으로 안정화돼 있어 deps에 넣어도 재실행 안전
  useEffect(() => {
    if (state.status === 'success') {
      const showsCard = showGoalCard && state.year === currentYear;
      toast.success(
        showsCard && !hasCurrentGoal
          ? '축하해요! 올해 독서 목표를 정했어요.'
          : state.message,
        {
          description: showsCard
            ? '서재에 놓인 목표 카드에서 진행률을 볼 수 있어요.'
            : undefined,
        }
      );
      onSuccess();
      onClose();
    } else if (state.status === 'error') {
      toast.error(state.message);
    }
  }, [state, onSuccess, onClose, showGoalCard, currentYear, hasCurrentGoal]);

  return (
    <>
      <DialogHeader>
        <DialogTitle>{currentYear}년 독서 목표 설정</DialogTitle>
        <DialogDescription>
          올해 읽고 싶은 책의 권수를 설정하세요.
        </DialogDescription>
      </DialogHeader>

      {/* onSubmit 대신 action에 Server Action을 연결 */}
      <form action={formAction}>
        <div className='space-y-4 py-4'>
          <div className='space-y-2'>
            <Label htmlFor={targetId}>목표 권수</Label>
            <Input
              ref={targetInput}
              id={targetId}
              name='target'
              type='number'
              inputMode='numeric'
              defaultValue={currentTarget ?? 12}
              min={1}
              max={1000}
              placeholder='예: 12'
            />
            <p className='text-xs text-muted-foreground'>
              읽고 싶은 책의 권수를 입력하세요 (1~1,000권)
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button type='button' variant='outline' onClick={onClose}>
            취소
          </Button>
          {/* useFormStatus가 부모 <form>의 pending을 직접 읽음 → isPending prop 불필요 */}
          <SubmitButton />
        </DialogFooter>
      </form>
    </>
  );
};
