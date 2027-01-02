'use client';

import { useSyncExternalStore } from 'react';

import Link, { useLinkStatus } from 'next/link';

import { toKstDateKey } from '@/shared/lib/date';
import { useLocalStorage } from '@/shared/lib/hooks/useLocalStorage';

import { AUTO_DRAW_KEY, LAST_DRAWN_KEY } from '../model/useDailySentenceDraw';
import { CarrotSvg } from './CarrotSvg';
import { FirstSentenceTap } from './FirstSentenceTap';

import styles from './CarrotBookmark.module.css';
import coverDetails from '@/shared/ui/BookCoverDetails.module.css';

type CarrotBookmarkProps = {
  /** 뽑기 전 말풍선 문구 */
  label?: string;
  className?: string;
  onOpen?: () => void;
  loading?: boolean;
  expanded?: boolean;
};

const CarrotHint = ({ label }: { label: string }) => {
  const { pending } = useLinkStatus();
  return (
    <span role='status' className={`${coverDetails.bubble} ${styles.bubble}`}>
      {pending ? '문장을 여는 중이에요' : label}
    </span>
  );
};

const noopSubscribe = () => () => {};

/**
 * 책장 사이에 꽂힌 당근 책갈피 — 오늘의 문장 입구 (HJ 2026-11-24 "뽑기니까 당근")
 *
 * 홈은 onOpen으로 표지 자리에서 펼친다. 그 외 사이트 안 이동이면 @modal/(.)sentence 가 가로채 모달을 띄우고,
 * 누를 때 남긴 표시(AUTO_DRAW_KEY)를 보고 모달이 뜨자마자 당근이 뽑혀 책이 펼쳐진다
 * (HJ 11/24: 페이지로 넘어가서 한 번 더 뽑는 건 별로).
 * 새 탭·새로고침이면 /sentence 랜딩 전체 화면이 뜬다. scroll={false}: 모달이 뜰 때 뒤 홈이 맨 위로 튀지 않게.
 *
 * 오늘 이미 뽑았으면(이 브라우저 기록) 말풍선이 "오늘의 문장 보기"로 바뀐다.
 * 홈은 모두에게 같은 화면으로 캐시되므로 브라우저가 판단한다 — 서버 HTML 과 첫 렌더는 말풍선 없이,
 * 하이드레이션 뒤에 맞는 문구로 나타난다(문구가 번쩍 바뀌어 보이지 않게).
 */
export const CarrotBookmark = ({
  onOpen,
  expanded,
  loading,
  label = '당근을 뽑아 보세요!',
  className,
}: CarrotBookmarkProps) => {
  const [lastDrawn] = useLocalStorage<string | null>(LAST_DRAWN_KEY, null);
  const hydrated = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false
  );
  const drawnToday = lastDrawn === toKstDateKey(new Date());

  return (
    <Link
      href='/sentence'
      data-sentence-start=''
      scroll={false}
      onClick={(event) => {
        if (
          event.metaKey ||
          event.ctrlKey ||
          event.altKey ||
          event.shiftKey ||
          event.button !== 0
        )
          return;
        if (onOpen) {
          event.preventDefault();
          if (!loading) onOpen();
          return;
        }
        if (drawnToday) return;
        try {
          sessionStorage.setItem(AUTO_DRAW_KEY, String(Date.now()));
        } catch {
          // 저장이 막힌 브라우저 — 모달에서 당근을 한 번 더 누르면 된다
        }
      }}
      className={`${styles.carrot} ${className ?? ''}`}
      aria-busy={loading}
      data-drawn={drawnToday ? '' : undefined}
      aria-expanded={expanded}
      aria-label={
        expanded
          ? '오늘의 문장 접기'
          : drawnToday
            ? '오늘의 문장 보기'
            : '오늘의 문장 뽑기'
      }
    >
      <FirstSentenceTap className={`${coverDetails.bubble} ${styles.bubble}`} />
      {hydrated && (
        <CarrotHint
          label={
            loading
              ? '문장을 여는 중이에요'
              : expanded
                ? '오늘의 문장 접기'
                : drawnToday
                  ? '오늘의 문장 보기'
                  : label
          }
        />
      )}
      <CarrotSvg className={`${styles.svg} ${coverDetails.wiggle}`} />
    </Link>
  );
};
