'use client';

import { useId, useState } from 'react';

import { useRouter } from 'next/navigation';

import { Button } from '@repo/ui';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@repo/ui';
import { useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, ChevronDown, Info } from 'lucide-react';
import { toast } from 'sonner';

import { apiClient } from '@/shared/api/client';
import { isDemoReadOnlyError } from '@/shared/api/demoReadOnly';

import { ExportBeforeDeletion } from '@/features/book-export';

import {
  readWithdrawalReason,
  WITHDRAWAL_REASONS,
  type WithdrawalReason,
} from '../model/withdrawalReason';

type DeleteAccountDialogProps = {
  /** 공개 서재 주소에 쓰이는 아이디. 확인 문구로 이걸 받는다 */
  username: string | null;
  /** 체험 계정처럼 삭제할 수 없는 계정이면 버튼을 잠근다 */
  disabled?: boolean;
  /** 잠근 이유를 적은 문단의 id — 스크린 리더가 버튼과 함께 읽는다 */
  describedBy?: string;
};

/**
 * 계정 삭제 다이얼로그 컴포넌트
 *
 * 학습 포인트:
 * - AlertDialog: 위험한 작업에 대한 확인 다이얼로그
 * - 2단계 확인: 버튼 클릭 + 아이디 입력
 * - 안전 장치: 잘못된 입력 시 삭제 불가
 * - 비동기 처리: API 호출 후 로그아웃 및 리다이렉트
 */
export const DeleteAccountDialog = ({
  username,
  disabled = false,
  describedBy,
}: DeleteAccountDialogProps) => {
  const router = useRouter();
  const queryClient = useQueryClient();

  // 확인 입력 상태
  const [open, setOpen] = useState(false);
  const [confirmInput, setConfirmInput] = useState('');
  const [reason, setReason] = useState<WithdrawalReason | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const inputId = useId();
  const reasonId = useId();
  const reasonDescriptionId = useId();

  const changeOpen = (next: boolean) => {
    setOpen(next);
    if (!next) {
      setConfirmInput('');
      setReason(null);
    }
  };

  /*
    확인 문구를 이메일에서 아이디로 바꿨다.

    이메일은 없을 수 있다(카카오는 이메일 동의가 선택). 그런데 이 화면은
    `profile.email || ''` 를 받고 있어서, 이메일이 없으면 **빈 문자열끼리 일치해
    아무것도 입력하지 않은 채로 삭제 버튼이 열린다.** 되돌릴 수 없는 작업에서
    가장 나쁜 종류의 구멍이다.

    username 은 DB 가 항상 보장하고(NOT NULL 은 아니지만 발급이 보장된다),
    사용자에게도 자기 서재 주소(/hong)라 이메일보다 기억하기 쉽다.
    그래도 만에 하나 비어 있으면 어떤 입력과도 일치하지 않게 막는다.
  */
  const isConfirmed = Boolean(username) && confirmInput === username;

  // 계정 삭제 핸들러
  const handleDeleteAccount = async () => {
    if (!isConfirmed) {
      toast.error('아이디가 일치하지 않아요.');
      return;
    }

    if (isDeleting) return;
    setIsDeleting(true);

    try {
      // API 호출: DELETE /api/auth/account
      const response = await apiClient.delete(
        '/auth/account',
        reason ? { data: { reason } } : undefined
      );

      if (response.status === 200) {
        changeOpen(false);
        toast.success('계정이 삭제됐어요.');

        // 로그아웃 처리 (Supabase Auth)
        const { createClient } =
          await import('@/shared/config/supabase/client');
        const supabase = createClient();
        await supabase.auth.signOut();

        // 캐시를 비운다 — 지운 계정의 피드·댓글이 남아 있으면 안 된다.
        // staleTime(useCurrentUser 5분) 때문에 이걸 빠뜨리면 로그인된 화면이 유지된다.
        queryClient.clear();

        // 홈페이지로 리다이렉트
        router.push('/');
        router.refresh();
      } else {
        toast.error('계정 삭제에 실패했어요.');
      }
    } catch (error) {
      // 버튼을 잠가 두지만 혹시 열려도 — 체험 안내는 인터셉터가 띄운다
      if (isDemoReadOnlyError(error)) return;
      console.error('계정 삭제 오류');
      toast.error('계정 삭제 중 오류가 발생했어요.');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!isDeleting) changeOpen(next);
      }}
    >
      <AlertDialogTrigger asChild>
        {/* 파괴적 액션은 화면에서 작게 — 강조는 확인 다이얼로그가 담당한다 */}
        <Button
          variant='outline'
          size='sm'
          className='shrink-0 text-destructive'
          disabled={disabled}
          aria-describedby={describedBy}
        >
          계정 삭제
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent className='max-h-[90dvh] overflow-y-auto break-keep'>
        {/*
          모바일에서도 왼쪽 정렬 — 공용 헤더는 짧은 확인용이라 모바일 가운데 정렬이 기본인데,
          이 다이얼로그는 목록·입력창이 있는 긴 글이라 가운데로 두면 읽기 어렵다.
        */}
        <AlertDialogHeader className='text-left'>
          <AlertDialogTitle>정말로 계정을 삭제할까요?</AlertDialogTitle>
          <AlertDialogDescription className='flex items-start gap-1.5 font-medium text-destructive'>
            <AlertTriangle className='mt-0.5 size-4 shrink-0' aria-hidden />
            계정 정보와 독서 기록이 영구 삭제되며 복구할 수 없어요.
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className='space-y-3 text-sm'>
          <details className='group rounded-lg border border-line'>
            <summary className='flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-lg px-3 font-medium text-text-strong hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden'>
              삭제되는 정보 보기
              <ChevronDown
                className='size-4 shrink-0 group-open:rotate-180'
                aria-hidden
              />
            </summary>
            <ul className='list-disc space-y-1 px-3 pb-3 pl-8 text-muted-foreground'>
              <li>모든 독서 기록</li>
              <li>내가 올린 피드 및 활동</li>
              <li>AI 취향 분석 결과</li>
              <li>추천 도서 목록</li>
              <li>알림 내역</li>
              <li>팔로우/팔로워 정보</li>
              <li>프로필 정보 및 이미지</li>
            </ul>
          </details>

          <p className='flex gap-1.5 text-muted-foreground'>
            <Info className='mt-0.5 size-4 shrink-0' aria-hidden />
            <span className='text-pretty'>
              다른 사람 글에 남긴 댓글은 &quot;탈퇴한 사용자&quot;로 표시되어
              남아요.
            </span>
          </p>

          <ExportBeforeDeletion disabled={isDeleting} />

          <div className='space-y-2' data-clarity-mask='true'>
            <Label htmlFor={reasonId} className='block leading-normal'>
              탈퇴 사유 (선택)
            </Label>
            <Select
              value={reason ?? 'none'}
              onValueChange={(value) => setReason(readWithdrawalReason(value))}
              disabled={isDeleting}
            >
              <SelectTrigger
                id={reasonId}
                aria-describedby={reasonDescriptionId}
                className='min-h-11 w-full bg-background text-base whitespace-normal data-[size=default]:h-auto *:data-[slot=select-value]:line-clamp-none *:data-[slot=select-value]:block *:data-[slot=select-value]:wrap-anywhere sm:text-sm'
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent
                align='start'
                className='w-(--radix-select-trigger-width) max-w-[calc(100vw_-_1rem)] [&_[data-slot=select-item]>span:last-child]:block [&_[data-slot=select-item]>span:last-child]:wrap-anywhere'
              >
                <SelectItem value='none'>선택 안 함</SelectItem>
                {WITHDRAWAL_REASONS.map(({ value, label }) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p
              id={reasonDescriptionId}
              className='text-xs text-muted-foreground'
            >
              계정 정보 없이 사유별 통계에만 사용해요.
            </p>
          </div>

          <div className='space-y-2'>
            <Label htmlFor={inputId} className='block leading-normal'>
              계속하려면 아이디{' '}
              <span className='rounded bg-muted px-1.5 py-0.5 font-semibold'>
                {username}
              </span>{' '}
              를 입력하세요.
            </Label>
            {/* 앱 글꼴 그대로 — 고정폭 글꼴은 한글 화면에서 혼자 튄다 */}
            <Input
              id={inputId}
              type='text'
              autoComplete='off'
              autoCapitalize='none'
              spellCheck={false}
              disabled={isDeleting}
              placeholder={username ?? ''}
              value={confirmInput}
              onChange={(e) => setConfirmInput(e.target.value)}
            />
          </div>
        </div>

        <AlertDialogFooter>
          <AlertDialogCancel disabled={isDeleting}>취소</AlertDialogCancel>
          <AlertDialogAction
            onClick={(event) => {
              event.preventDefault();
              void handleDeleteAccount();
            }}
            disabled={!isConfirmed || isDeleting}
            variant='destructive'
          >
            {isDeleting ? '삭제 중...' : '계정 삭제'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
