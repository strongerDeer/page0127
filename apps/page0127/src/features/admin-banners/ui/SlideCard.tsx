'use client';

import { useState, useTransition } from 'react';

import { toast } from 'sonner';

import { resizeAvatarFile } from '@/shared/lib/resizeAvatar';

import {
  deleteSlide,
  duplicateSlide,
  type SlideFields,
  toggleActive,
  updateSlide,
  uploadBannerArt,
} from '@/features/admin-banners/api/slideActions';
import { isoToKstInput } from '@/features/admin-banners/lib/kstTime';
import { BeltFields } from '@/features/admin-banners/ui/BeltFields';
import { CoverPreview } from '@/features/admin-banners/ui/CoverPreview';
import { SlideHistory } from '@/features/admin-banners/ui/SlideHistory';

import type { HeroSlideRow } from '@/entities/banner/types';
import type { SlideEvent } from '@/features/admin-banners/lib/slideEvents';

const AUDIENCE_OPTIONS = [
  { value: 'all', label: '모두' },
  { value: 'guest', label: '비로그인만' },
  { value: 'member', label: '로그인만' },
] as const;

const INPUT_CLASS =
  'mt-0.5 w-full rounded border border-line bg-white px-2 py-1 text-sm text-text-strong disabled:opacity-50';

/** 띠지 배경 그림의 최대 변. 띠지 높이(표지의 31%)를 레티나 2배로 보여도 충분하다 */
const ART_MAX_EDGE = 600;

export const SlideCard = ({
  slide,
  events,
}: {
  slide: HeroSlideRow;
  /** 이 배너의 수정 기록(최신순) */
  events: SlideEvent[];
}) => {
  const [fields, setFields] = useState<SlideFields>({
    eyebrow: slide.eyebrow,
    line1: slide.line1,
    line2: slide.line2,
    sub: slide.sub,
    href: slide.href,
    cta: slide.cta,
    bg: slide.bg,
    fg: slide.fg,
    audience: slide.audience,
    // 예약 시각은 어느 나라에서 열어도 한국 시간으로 보인다
    starts_at: isoToKstInput(slide.starts_at),
    ends_at: isoToKstInput(slide.ends_at),
    belt_art_url: slide.belt_art_url ?? '',
  });
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  /**
   * 저장 안 한 입력이 있는가 — 있으면 '노출' 체크를 잠근다(2026-12-01 HJ 2안).
   *
   * '노출'은 누르는 즉시 서버에 저장되고 목록을 새로 받는다. 꺼진 배너가 켜지면
   * "지난·꺼진" 목록에서 "게시 중" 목록으로 옮겨 가는데, React 는 부모가 바뀐
   * 컴포넌트를 새로 마운트하므로 이 카드의 useState(입력 중인 값)가 버려진다.
   * 그래서 입력이 남아 있는 동안엔 노출을 못 바꾸게 하고, 먼저 저장하게 한다.
   *
   * 폼 값과 slide 를 비교하지 않고 플래그로 둔 이유: 저장 때 서버가 값을 다듬어
   * (공백 trim·잘못된 색 → null) 저장 후에도 "다르다"로 남아 잠금이 안 풀릴 수 있다.
   */
  const [dirty, setDirty] = useState(false);

  const edit = (update: (f: SlideFields) => SlideFields) => {
    setFields(update);
    setDirty(true);
  };

  const set = <K extends keyof SlideFields>(k: K, v: SlideFields[K]) =>
    edit((f) => ({ ...f, [k]: v }));

  /**
   * 서버 액션을 실행하고 결과를 토스트로 알린다(2026-11-27 HJ "저장 피드백 필요").
   * success 를 비우면 성공 토스트는 띄우지 않는다(그림 올리기처럼 저장 전 중간 단계).
   * 실패는 카드 아래 문구와 토스트 둘 다 — 토스트는 사라지므로 이유를 카드에 남긴다.
   */
  const run = (fn: () => Promise<void>, success?: string) => {
    setError(null);
    startTransition(async () => {
      try {
        await fn();
        if (success) toast.success(success);
      } catch (e) {
        const message =
          e instanceof Error ? e.message : '처리 중 오류가 발생했습니다.';
        setError(message);
        toast.error(message);
      }
    });
  };

  // 띠지 배경 그림은 브라우저에서 600px WEBP 로 줄여 보낸 뒤, 돌아온 주소만 폼에 담는다(저장은 따로).
  // 표지 그림은 표지 편집(CoverCard)이 1000px 로 같은 버킷에 올린다
  const onPickArt = (file: File | undefined) => {
    if (!file) return;
    run(async () => {
      const resized = await resizeAvatarFile(file, {
        maxEdge: ART_MAX_EDGE,
        name: 'art.webp',
        // 홈이 이 그림을 변환 없이 그대로 그린다 → 작아 보여도 항상 600px WEBP 로 바꾼다.
        // (300KB 기준에 걸려 680px PNG 250KB 가 그대로 올라간 일이 있었다, 2026-11-30)
        skipBelowBytes: 0,
      });
      const body = new FormData();
      body.set('file', resized);
      const url = await uploadBannerArt(body);
      set('belt_art_url', url);
    }, '그림을 올렸어요. 저장을 눌러야 홈에 반영돼요');
  };

  return (
    // 목록 줄(SlideRow)을 누르면 그 아래에 열리는 편집 칸 — 순서 끌기는 목록 줄이 맡는다
    <div className='rounded-b border border-t-0 border-line bg-white p-4 text-text-strong'>
      <div className='mb-2 flex items-center justify-end'>
        <div className='flex items-center gap-3'>
          {/* 클릭 수 — 무엇이 먹히는지 여기서 바로 비교한다.
              0 도 정보다("아무도 안 누른다")이므로 감추지 않는다 */}
          <span className='text-xs tabular-nums opacity-70'>
            클릭 {slide.click_count.toLocaleString('ko-KR')}
          </span>
          <label className='flex items-center gap-1 text-xs'>
            <input
              type='checkbox'
              checked={slide.is_active}
              onChange={(e) =>
                run(
                  () => toggleActive(slide.id, e.target.checked),
                  e.target.checked
                    ? '노출을 켰어요. 홈에 바로 반영돼요'
                    : '노출을 껐어요'
                )
              }
              // 저장 안 한 입력이 있으면 잠근다 — 누르면 목록이 바뀌며 입력이 날아간다(dirty 주석)
              disabled={isPending || dirty}
              aria-describedby={dirty ? `unsaved-${slide.id}` : undefined}
            />
            노출
          </label>
          {dirty && (
            <span
              id={`unsaved-${slide.id}`}
              className='text-xs text-destructive'
            >
              저장 안 한 내용이 있어요. 먼저 저장해야 노출을 바꿀 수 있어요
            </span>
          )}
        </div>
      </div>

      <div className='grid gap-6 md:grid-cols-[1fr_auto]'>
        <div className='flex flex-col gap-5'>
          {/* ── 게시 조건 ── */}
          <fieldset className='grid gap-2 sm:grid-cols-3'>
            <legend className='mb-1 text-sm font-semibold'>게시</legend>
            <label className='text-xs'>
              노출 대상
              <select
                value={fields.audience}
                onChange={(e) =>
                  set('audience', e.target.value as SlideFields['audience'])
                }
                disabled={isPending}
                className={INPUT_CLASS}
              >
                {AUDIENCE_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
            {/* 비워 두면 "제한 없음". 저장 시 NULL 로 돌아간다 */}
            <label className='text-xs'>
              시작 · 한국 시간 (비우면 제한 없음)
              <input
                type='datetime-local'
                value={fields.starts_at}
                onChange={(e) => set('starts_at', e.target.value)}
                disabled={isPending}
                className={INPUT_CLASS}
              />
            </label>
            <label className='text-xs'>
              종료 · 한국 시간 (비우면 제한 없음)
              <input
                type='datetime-local'
                value={fields.ends_at}
                onChange={(e) => set('ends_at', e.target.value)}
                disabled={isPending}
                className={INPUT_CLASS}
              />
            </label>
          </fieldset>

          {/* ── 띠지 ── 표지는 위 '표지' 칸에서 따로 바꾼다(2026-12-01 HJ "배너랑 표지 분리") */}
          <fieldset className='flex flex-col gap-2'>
            <legend className='mb-1 text-sm font-semibold'>띠지</legend>
            <BeltFields
              fields={fields}
              set={set}
              disabled={isPending}
              onPickArt={onPickArt}
            />
          </fieldset>
        </div>

        {/* ── 미리보기 — 그림은 끌어서 옮긴다 ── */}
        <div className='flex flex-col items-center gap-1.5'>
          <span className='text-xs text-text-subtle'>홈 띠지 미리보기</span>
          <CoverPreview
            belt={{
              eyebrow: fields.eyebrow,
              line1: fields.line1,
              line2: fields.line2,
              sub: fields.sub,
              bg: fields.bg,
              fg: fields.fg,
              art: fields.belt_art_url || null,
            }}
          />
        </div>
      </div>

      <div className='mt-4 flex gap-2'>
        <button
          type='button'
          onClick={() =>
            run(
              async () => {
                await updateSlide(slide.id, fields);
                // 저장이 끝나야 잠금을 푼다 — 실패하면 입력이 남아 있으니 그대로 잠근다
                setDirty(false);
              },
              slide.is_active
                ? '저장했어요. 홈에 바로 반영돼요'
                : '저장했어요. 노출을 켜면 홈에 나와요'
            )
          }
          disabled={isPending}
          className='rounded border border-line bg-white px-3 py-1.5 text-sm text-text-strong hover:bg-accent disabled:opacity-50'
        >
          저장
        </button>
        {/* 복제본은 꺼진 채 맨 끝에 생긴다 — 날짜만 바꿔 내년에 다시 쓰기 */}
        <button
          type='button'
          onClick={() =>
            run(
              () => duplicateSlide(slide.id),
              '복제했어요. 맨 아래에 꺼진 채로 생겼어요'
            )
          }
          disabled={isPending}
          className='rounded border border-line bg-white px-3 py-1.5 text-sm text-text-strong hover:bg-accent disabled:opacity-50'
        >
          복제
        </button>
        <button
          type='button'
          onClick={() => {
            if (confirm('이 슬라이드를 삭제할까요?'))
              run(() => deleteSlide(slide.id), '삭제했어요');
          }}
          disabled={isPending}
          className='rounded border border-line bg-white px-3 py-1.5 text-sm text-destructive hover:bg-accent disabled:opacity-50'
        >
          삭제
        </button>
      </div>
      {error && <p className='mt-2 text-sm text-destructive'>{error}</p>}

      {/* 이 배너의 수정 기록 — 저장하면 새로고침된 목록에 한 줄 더해진다 */}
      <details className='mt-4 border-t border-line pt-3'>
        <summary className='cursor-pointer text-xs font-semibold'>
          이 배너의 수정 기록{' '}
          <span className='text-text-subtle'>{events.length}</span>
        </summary>
        <div className='mt-2'>
          <SlideHistory events={events} />
        </div>
      </details>
    </div>
  );
};
