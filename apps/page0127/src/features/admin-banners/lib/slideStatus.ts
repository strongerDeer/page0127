import { isForViewer } from '@/entities/banner/lib/audience';

import type { HeroSlideRow } from '@/entities/banner/types';

/**
 * 어드민 목록에서 배너를 묶는 상태.
 * - live: 노출 켜짐 + 지금이 기간 안 → 홈에 나올 수 있다
 * - scheduled: 노출 켜짐 + 시작 전
 * - ended: 노출 켜짐 + 종료 지남 (= 지난 배너, 히스토리)
 * - off: 노출 꺼짐
 *
 * DB 의 RLS(`anyone can read published slides`)와 같은 규칙이다 — 홈이 읽는 배너와 어긋나면
 * 어드민이 "지금 홈"을 틀리게 보여 주게 된다.
 */
export type SlideStatus = 'live' | 'scheduled' | 'ended' | 'off';

type StatusFields = Pick<HeroSlideRow, 'is_active' | 'starts_at' | 'ends_at'>;

export const slideStatus = (slide: StatusFields, now: Date): SlideStatus => {
  if (!slide.is_active) return 'off';
  const t = now.getTime();
  if (slide.starts_at && new Date(slide.starts_at).getTime() > t)
    return 'scheduled';
  if (slide.ends_at && new Date(slide.ends_at).getTime() <= t) return 'ended';
  return 'live';
};

/**
 * 지금 홈에 실제로 나오는 배너 — 비회원·회원 각각(2026-12-01 HJ "띠지·표지 분리").
 *
 * 홈(app/(public)/page.tsx → pickHomeBanner)과 같은 규칙이다.
 * - belts: '직접 띠지'인 게시 중 배너 **전부** — 홈 띠지가 7초마다 돌아가며 보여 준다(순서 = 목록 순서)
 * - cover: '표지 갈아입히기'인 게시 중 배너 중 **맨 앞 하나** — 기간 동안 표지가 그대로
 * belts 가 비면 홈은 기본 띠지 문구, cover 가 null 이면 기본 파란 표지.
 */
export type HomePick<T> = { belts: T[]; cover: T | null };

export const homeSlides = <
  T extends StatusFields &
    Pick<HeroSlideRow, 'id' | 'audience' | 'belt_style' | 'cover_style'>,
>(
  slides: T[],
  now: Date
): { guest: HomePick<T>; member: HomePick<T> } => {
  const live = slides.filter((s) => slideStatus(s, now) === 'live');
  const pick = (isMember: boolean): HomePick<T> => {
    const mine = live.filter((s) => isForViewer(s.audience, isMember));
    return {
      belts: mine.filter((s) => s.belt_style !== 'default'),
      cover: mine.find((s) => s.cover_style === 'custom') ?? null,
    };
  };
  return { guest: pick(false), member: pick(true) };
};

/** 이 배너가 그 홈에 나오는가(띠지 롤링 중 하나이거나 표지) */
export const isOnHome = <T extends { id: string }>(
  pick: HomePick<T>,
  id: string
): boolean => pick.cover?.id === id || pick.belts.some((b) => b.id === id);

/** 목록·요약에서 배너를 부르는 이름 — 띠지 큰 문장, 없으면 통계 이름 */
export const slideTitle = (
  s: Pick<HeroSlideRow, 'line1' | 'line2' | 'cta'>
): string =>
  [s.line1, s.line2].filter(Boolean).join(' ') || s.cta || '(제목 없음)';
