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
 * 지금 홈 띠지에 돌아가며 나오는 배너 — 비회원·회원 각각(2026-12-01 HJ ③ 롤링).
 *
 * 홈(app/(public)/page.tsx → pickHomeBelts)과 같은 규칙: 보는 사람에게 맞는 게시 중
 * '직접 띠지' 배너 **전부**, 목록 순서대로. 비면 홈은 기본 띠지 문구.
 * 표지는 따로다(homeCover, cover_themes).
 */
export const homeSlides = <
  T extends StatusFields & Pick<HeroSlideRow, 'id' | 'audience' | 'belt_style'>,
>(
  slides: T[],
  now: Date
): { guest: T[]; member: T[] } => {
  const live = slides.filter(
    (s) => slideStatus(s, now) === 'live' && s.belt_style !== 'default'
  );
  return {
    guest: live.filter((s) => isForViewer(s.audience, false)),
    member: live.filter((s) => isForViewer(s.audience, true)),
  };
};

/**
 * 지금 홈 표지 — 게시 중인 표지 가운데 시작이 가장 늦은 것(getActiveCoverTheme 와 같은 순서).
 * 늘 켜 둔 표지 위에 크리스마스처럼 좁은 기념일이 덮인다. 없으면 null(기본 표지).
 */
export const homeCover = <T extends StatusFields & { updated_at: string }>(
  covers: T[],
  now: Date
): T | null => {
  const startOf = (c: T) =>
    c.starts_at ? new Date(c.starts_at).getTime() : -Infinity;
  const live = covers
    .filter((c) => slideStatus(c, now) === 'live')
    .sort(
      (a, b) =>
        startOf(b) - startOf(a) ||
        new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
    );
  return live[0] ?? null;
};

/** 목록·요약에서 배너를 부르는 이름 — 띠지 큰 문장, 없으면 통계 이름 */
export const slideTitle = (
  s: Pick<HeroSlideRow, 'line1' | 'line2' | 'cta'>
): string =>
  [s.line1, s.line2].filter(Boolean).join(' ') || s.cta || '(제목 없음)';
