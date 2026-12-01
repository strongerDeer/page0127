'use client';

import { useRef, useState, useTransition } from 'react';

import { toast } from 'sonner';

import { resizeAvatarFile } from '@/shared/lib/resizeAvatar';

import {
  type CoverFields,
  deleteCover,
  duplicateCover,
  toggleCoverActive,
  updateCover,
} from '@/features/admin-banners/api/coverActions';
import { uploadBannerArt } from '@/features/admin-banners/api/slideActions';
import { isoToKstInput } from '@/features/admin-banners/lib/kstTime';
import { CoverPreview } from '@/features/admin-banners/ui/CoverPreview';

import type { CoverThemeRow } from '@/entities/banner/types';

const INPUT_CLASS =
  'mt-0.5 w-full rounded border border-line bg-white px-2 py-1 text-sm text-text-strong disabled:opacity-50';
const BUTTON_CLASS =
  'rounded border border-line bg-white px-3 py-1.5 text-sm text-text-strong hover:bg-accent disabled:opacity-50';

/**
 * 표지 그림의 최대 변(2026-12-01 HJ A안 "100% + 1000px").
 * 홈 표지는 PC 에서 최대 약 378px 폭 → 100% 로 키우면 레티나 2배에 756px 가 필요하다.
 * 600px 로는 흐려져서 1000px 로 올렸다(파일은 대략 1.5~2.5배 무거워진다).
 */
const COVER_ART_MAX_EDGE = 1000;

const toFields = (c: CoverThemeRow): CoverFields => ({
  name: c.name,
  bg: c.bg,
  fg: c.fg,
  title: c.title ?? '',
  big_number: c.big_number ?? '',
  show_number: c.show_number,
  art_url: c.art_url ?? '',
  art_x: c.art_x,
  art_y: c.art_y,
  art_w: c.art_w,
  // 예약 시각은 어느 나라에서 열어도 한국 시간으로 보인다
  starts_at: isoToKstInput(c.starts_at),
  ends_at: isoToKstInput(c.ends_at),
});

/**
 * 표지 편집 칸 — 목록 줄을 누르면 그 아래에 열린다(띠지의 SlideCard 와 같은 모양).
 *
 * 저장 안 한 입력이 있으면 '노출'을 잠근다(#655 와 같은 이유): 노출은 누르는 즉시 저장하고
 * 목록을 새로 받는데, 꺼진 표지가 켜지면 다른 목록으로 옮겨 가며 이 카드가 다시 마운트되어
 * 입력 중인 useState 가 버려진다.
 */
export const CoverCard = ({ cover }: { cover: CoverThemeRow }) => {
  const [fields, setFields] = useState<CoverFields>(() => toFields(cover));
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);

  const edit = (update: (f: CoverFields) => CoverFields) => {
    setFields(update);
    setDirty(true);
  };
  const set = <K extends keyof CoverFields>(k: K, v: CoverFields[K]) =>
    edit((f) => ({ ...f, [k]: v }));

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

  const onPickArt = (file: File | undefined) => {
    if (!file) return;
    run(async () => {
      const resized = await resizeAvatarFile(file, {
        maxEdge: COVER_ART_MAX_EDGE,
        name: 'art.webp',
        // 홈이 변환 없이 그대로 그린다 → 작아 보여도 항상 WEBP 로 바꾼다(SlideCard 와 같은 이유)
        skipBelowBytes: 0,
      });
      const body = new FormData();
      body.set('file', resized);
      set('art_url', await uploadBannerArt(body));
    }, '그림을 올렸어요. 저장을 눌러야 홈에 반영돼요');
    if (fileRef.current) fileRef.current.value = '';
  };

  const unsavedId = `cover-unsaved-${cover.id}`;

  return (
    <div className='rounded-b border border-t-0 border-line bg-white p-4 text-text-strong'>
      <div className='mb-2 flex flex-wrap items-center justify-end gap-3'>
        <label className='flex items-center gap-1 text-xs'>
          <input
            type='checkbox'
            checked={cover.is_active}
            onChange={(e) =>
              run(
                () => toggleCoverActive(cover.id, e.target.checked),
                e.target.checked
                  ? '노출을 켰어요. 기간 안이면 홈 표지가 바로 바뀌어요'
                  : '노출을 껐어요'
              )
            }
            disabled={isPending || dirty}
            aria-describedby={dirty ? unsavedId : undefined}
          />
          노출
        </label>
        {dirty && (
          <span id={unsavedId} className='text-xs text-destructive'>
            저장 안 한 내용이 있어요. 먼저 저장해야 노출을 바꿀 수 있어요
          </span>
        )}
      </div>

      <div className='grid gap-6 md:grid-cols-[1fr_auto]'>
        <div className='flex flex-col gap-5'>
          <fieldset className='grid gap-2 sm:grid-cols-3'>
            <legend className='mb-1 text-sm font-semibold'>게시</legend>
            <label className='text-xs'>
              이름 (목록에서만 보여요)
              <input
                value={fields.name}
                onChange={(e) => set('name', e.target.value)}
                disabled={isPending}
                className={INPUT_CLASS}
              />
            </label>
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

          <fieldset className='grid gap-2 sm:grid-cols-2'>
            <legend className='mb-1 text-sm font-semibold'>표지</legend>
            <label className='text-xs'>
              표지 색
              <input
                type='color'
                value={fields.bg}
                onChange={(e) => set('bg', e.target.value)}
                disabled={isPending}
                className='mt-0.5 block h-8 w-16 disabled:opacity-50'
              />
            </label>
            <label className='text-xs'>
              표지 글자색
              <input
                type='color'
                value={fields.fg}
                onChange={(e) => set('fg', e.target.value)}
                disabled={isPending}
                className='mt-0.5 block h-8 w-16 disabled:opacity-50'
              />
            </label>
            <label className='text-xs sm:col-span-2'>
              표지 제목 (비우면 기본 제목, 줄바꿈 그대로)
              <textarea
                rows={2}
                value={fields.title}
                onChange={(e) => set('title', e.target.value)}
                disabled={isPending}
                className={INPUT_CLASS}
              />
            </label>
            <label className='flex items-center gap-1.5 text-xs'>
              <input
                type='checkbox'
                checked={fields.show_number}
                onChange={(e) => set('show_number', e.target.checked)}
                disabled={isPending}
              />
              큰 숫자 보이기
            </label>
            {fields.show_number && (
              <label className='text-xs'>
                큰 숫자 (비우면 0127, 마침표는 자동)
                <input
                  value={fields.big_number}
                  onChange={(e) => set('big_number', e.target.value)}
                  maxLength={6}
                  placeholder='0127'
                  inputMode='numeric'
                  disabled={isPending}
                  className={INPUT_CLASS}
                />
              </label>
            )}

            <div className='flex flex-wrap items-center gap-2 text-xs sm:col-span-2'>
              <input
                ref={fileRef}
                type='file'
                accept='image/png,image/webp,image/jpeg'
                onChange={(e) => onPickArt(e.target.files?.[0])}
                disabled={isPending}
                className='sr-only'
                id={`cover-art-${cover.id}`}
              />
              <label
                htmlFor={`cover-art-${cover.id}`}
                className='cursor-pointer rounded border border-line px-3 py-1.5 hover:bg-accent'
              >
                {fields.art_url ? '그림 바꾸기' : '그림 올리기'}
              </label>
              {fields.art_url && (
                <button
                  type='button'
                  onClick={() => set('art_url', '')}
                  disabled={isPending}
                  className='rounded border border-line px-3 py-1.5 text-destructive hover:bg-accent disabled:opacity-50'
                >
                  그림 빼기
                </button>
              )}
              <span className='text-text-subtle'>
                PNG(투명 배경 추천)·WEBP·JPG. 올리면 1000px 로 줄어요. 그림이
                있으면 큰 숫자 아래로 그림이 비쳐 보여요.
              </span>
            </div>

            {fields.art_url && (
              <>
                <label className='text-xs'>
                  가로 위치 {fields.art_x}%
                  <input
                    type='range'
                    min={0}
                    max={100}
                    step={0.5}
                    value={fields.art_x}
                    onChange={(e) => set('art_x', Number(e.target.value))}
                    disabled={isPending}
                    className='block w-full'
                  />
                </label>
                <label className='text-xs'>
                  세로 위치 {fields.art_y}%
                  <input
                    type='range'
                    min={0}
                    max={100}
                    step={0.5}
                    value={fields.art_y}
                    onChange={(e) => set('art_y', Number(e.target.value))}
                    disabled={isPending}
                    className='block w-full'
                  />
                </label>
                <label className='text-xs sm:col-span-2'>
                  크기 (표지 너비의 {fields.art_w}%, 최대 100%)
                  <input
                    type='range'
                    min={10}
                    max={100}
                    step={1}
                    value={fields.art_w}
                    onChange={(e) => set('art_w', Number(e.target.value))}
                    disabled={isPending}
                    className='block w-full'
                  />
                </label>
              </>
            )}
          </fieldset>
        </div>

        <div className='flex flex-col items-center gap-1.5'>
          <span className='text-xs text-text-subtle'>홈 표지 미리보기</span>
          <CoverPreview
            cover={{
              bg: fields.bg,
              fg: fields.fg,
              title: fields.title,
              showNumber: fields.show_number,
              number: fields.big_number,
              art: fields.art_url
                ? {
                    url: fields.art_url,
                    x: fields.art_x,
                    y: fields.art_y,
                    w: fields.art_w,
                  }
                : null,
            }}
            disabled={isPending}
            onMoveArt={(x, y) => edit((f) => ({ ...f, art_x: x, art_y: y }))}
          />
          {fields.art_url && (
            <span className='text-[11px] text-text-subtle'>
              그림을 끌어서 옮길 수 있어요
            </span>
          )}
        </div>
      </div>

      <div className='mt-4 flex gap-2'>
        <button
          type='button'
          onClick={() =>
            run(
              async () => {
                await updateCover(cover.id, fields);
                setDirty(false);
              },
              cover.is_active
                ? '저장했어요. 기간 안이면 홈에 바로 반영돼요'
                : '저장했어요. 노출을 켜면 기간에 맞춰 홈에 나와요'
            )
          }
          disabled={isPending}
          className={BUTTON_CLASS}
        >
          저장
        </button>
        <button
          type='button'
          onClick={() =>
            run(
              () => duplicateCover(cover.id),
              '복제했어요. 꺼진 채로 생겼어요'
            )
          }
          disabled={isPending}
          className={BUTTON_CLASS}
        >
          복제
        </button>
        <button
          type='button'
          onClick={() => {
            if (confirm('이 표지를 삭제할까요?'))
              run(() => deleteCover(cover.id), '삭제했어요');
          }}
          disabled={isPending}
          className={`${BUTTON_CLASS} text-destructive`}
        >
          삭제
        </button>
      </div>
      {error && <p className='mt-2 text-sm text-destructive'>{error}</p>}
    </div>
  );
};
