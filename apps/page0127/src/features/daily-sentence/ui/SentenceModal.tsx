'use client';

import { useEffect, useRef, useState } from 'react';

import { usePathname, useRouter } from 'next/navigation';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@repo/ui';

import { createSentenceClose, SENTENCE_PATH } from '../model/sentenceOrigin';
import { AUTO_DRAW_KEY, AUTO_DRAW_TTL_MS } from '../model/useDailySentenceDraw';
import { SentenceBook } from './SentenceBook';

import type { TodaySentenceState } from '../api/getTodaySentenceState';
import type { SentenceTheme } from '@/entities/daily-sentence';

type SentenceModalProps = TodaySentenceState & {
  /** 특별한 날 테마 — 서버가 날짜로 정해 넘긴다 */
  theme?: SentenceTheme | null;
};

type SentenceDialogProps = SentenceModalProps & {
  onClose: () => void;
  autoStart?: boolean;
};

/**
 * 서재 배너에서 연 오늘의 문장 — 모달 (Intercepting Route `@modal/(.)sentence` 가 그린다)
 *
 * 페이지(/sentence)와 같은 SentenceBook 을 그대로 띄운다 — 모달과 페이지의 인터랙션이 같아야 해서(HJ 11/24).
 * 주소는 /sentence 로 바뀌지만 뒤 서재는 그대로 남아, 뽑자마자 캘린더에 책갈피가 찍힌다.
 * 닫으면 router.back() — 다만 뒤로 간 곳이 연 페이지가 아니면(책 이야기 등, HJ 12/05) 공개 레이아웃의
 * SentenceOriginTracker 가 연 페이지로 바로잡는다. 기록에 서재가 두 번 쌓이지 않게 replace 대신 back 이 먼저다.
 * 홈 당근은 <a> 라 가로채지 않고 페이지로 간다. 새로고침하거나 주소로 바로 와도 페이지가 뜬다.
 *
 * 주소가 /sentence 가 아니면 그리지 않는다: 소프트 내비게이션에서 Parallel Route 칸은 새 주소에 맞는 것이
 * 없으면 이전 상태를 유지하므로, 모달에서 "이 책 보러 가기"를 누르면 모달이 남는다.
 * (흔한 해법인 @modal/[...catchAll] 은 strict route matching 에서 route handler 주소와 부딪혀 빌드가 실패한다)
 */
/** 방금 홈 당근을 눌러서 열렸나 — 모달은 사이트 안 이동에서만 그려져서 서버 렌더가 없다 */
const readAutoDraw = () => {
  try {
    const at = Number(sessionStorage.getItem(AUTO_DRAW_KEY));
    return at > 0 && Date.now() - at < AUTO_DRAW_TTL_MS;
  } catch {
    return false;
  }
};

export const SentenceModal = (props: SentenceModalProps) => {
  const pathname = usePathname();
  // 칸은 닫힌 뒤에도 남아 있을 수 있어서, 표시는 창이 새로 뜰 때마다(아래 컴포넌트가 붙을 때) 읽는다
  if (pathname !== SENTENCE_PATH) return null;
  return <RoutedSentenceDialog {...props} />;
};

const RoutedSentenceDialog = (props: SentenceModalProps) => {
  const router = useRouter();
  const closeRef = useRef<ReturnType<typeof createSentenceClose> | null>(null);
  // 뒤로 갔다 다시 열린 모달은 이전 렌더의 ref가 남아 있어도 닫을 수 있어야 한다.
  useEffect(() => {
    const control = createSentenceClose(router, () => window.location.pathname);
    closeRef.current = control;
    return () => {
      control.dispose();
      closeRef.current = null;
    };
  }, [router]);
  const [autoStart] = useState(readAutoDraw);
  // 한 번 쓴 표시는 지운다 — 서재 배너에서 다시 열면 평소처럼 당근부터
  useEffect(() => {
    try {
      sessionStorage.removeItem(AUTO_DRAW_KEY);
    } catch {
      // 저장소가 막힌 브라우저 — 지울 것도 없다
    }
  }, []);

  return (
    <SentenceDialog
      {...props}
      onClose={() => closeRef.current?.close()}
      autoStart={autoStart}
    />
  );
};

export const SentenceDialog = ({
  onClose,
  autoStart,
  ...props
}: SentenceDialogProps) => {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        // 첫 버튼(당근)에 자동 포커스가 가면 파란 테두리가 그려진다 — 창 자체에 둔다(Tab 하면 당근부터)
        onOpenAutoFocus={(e) => e.preventDefault()}
        className='w-[calc(100vw-1rem)] max-w-3xl overflow-hidden rounded-2xl border-0 p-0 sm:max-w-3xl'
      >
        <DialogTitle className='sr-only'>오늘의 문장</DialogTitle>
        <DialogDescription className='sr-only'>
          책 사이 당근을 뽑으면 오늘의 문장과 독서운이 나와요.
        </DialogDescription>
        <SentenceBook
          {...props}
          variant='modal'
          onClose={onClose}
          autoStart={autoStart}
        />
      </DialogContent>
    </Dialog>
  );
};
