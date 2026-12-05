'use client';

import { useId, useMemo, useState, useTransition } from 'react';

import { toast } from 'sonner';

import { resizeAvatarFile } from '@/shared/lib/resizeAvatar';

import {
  BOOK_EVENT_KIND_LABEL,
  type BookEventKind,
  type BookEventRow,
} from '@/entities/book-calendar';

import {
  type BookEventActionResult,
  createBookEvent,
  deleteBookEvent,
  setBookEventPublished,
  updateBookEvent,
  uploadBookEventPoster,
} from '../api/bookEventActions';
import {
  type BookEventFields,
  EMPTY_BOOK_EVENT_FIELDS,
  rowToFields,
} from '../model/bookEventForm';

const INPUT_CLASS =
  'mt-0.5 w-full rounded border border-line bg-white px-2 py-1 text-sm text-text-strong disabled:opacity-50';
const BUTTON_CLASS =
  'rounded border border-line bg-white px-3 py-1.5 text-sm text-text-strong hover:bg-accent disabled:opacity-50';

const KINDS: BookEventKind[] = ['event', 'exhibition', 'day'];

/** 목록 한 줄의 날짜 — 매년 반복은 월-일만 */
const periodLabel = (r: BookEventRow) => {
  const fmt = (d: string) =>
    r.repeats_yearly ? d.slice(5).replace('-', '/') : d;
  const range = r.ends_on
    ? `${fmt(r.starts_on)} ~ ${fmt(r.ends_on)}`
    : fmt(r.starts_on);
  return r.repeats_yearly ? `매년 ${range}` : range;
};

/** 실행 + 토스트 — 실패 문구는 서버 액션이 값으로 돌려준 그대로(운영에서도 가려지지 않게) */
const useRun = () => {
  const [isPending, startTransition] = useTransition();
  const run = (
    fn: () => Promise<BookEventActionResult>,
    success: string,
    after?: () => void
  ) =>
    startTransition(async () => {
      try {
        const result = await fn();
        if (!result.ok) {
          toast.error(result.error);
          return;
        }
        toast.success(success);
        after?.();
      } catch {
        toast.error('서버와 연결하지 못했어요. 잠시 뒤 다시 해 주세요');
      }
    });
  return { isPending, run };
};

type KindFilter = 'all' | BookEventKind;
type PublishFilter = 'all' | 'published' | 'hidden';
const PUBLISH_LABEL: Record<PublishFilter, string> = {
  all: '전체',
  published: '공개',
  hidden: '비공개',
};

/** 칩 하나 — 고른 것만 남색 바탕 */
const Chip = ({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) => (
  <button
    type='button'
    onClick={onClick}
    aria-pressed={active}
    className={
      active
        ? 'rounded-full border border-text-strong bg-text-strong px-3 py-1 text-xs text-white'
        : 'rounded-full border border-line bg-white px-3 py-1 text-xs text-text-strong hover:bg-accent'
    }
  >
    {children}
  </button>
);

/**
 * 책 달력 어드민 — 목록 + 줄을 누르면 그 아래 편집 칸(메인 배너와 같은 모양).
 * 새 항목은 공개를 끈 채 만든다. 다 채우고 "공개"를 켜면 오늘의 문장 한 줄·달력 페이지에 나온다.
 */
export const BookEventManager = ({ events }: { events: BookEventRow[] }) => {
  const [openId, setOpenId] = useState<string | null>(null);
  const [kind, setKind] = useState<KindFilter>('all');
  const [publish, setPublish] = useState<PublishFilter>('all');
  const [query, setQuery] = useState('');
  const { isPending, run } = useRun();

  // 목록은 많아야 수백 줄 — 서버에 다시 묻지 않고 브라우저에서 거른다
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return events.filter(
      (ev) =>
        (kind === 'all' || ev.kind === kind) &&
        (publish === 'all' || (publish === 'published') === ev.is_published) &&
        (!q ||
          [ev.title, ev.place ?? '', ev.summary]
            .join(' ')
            .toLowerCase()
            .includes(q))
    );
  }, [events, kind, publish, query]);

  return (
    <div className='flex flex-col gap-3'>
      <div>
        <button
          type='button'
          className={BUTTON_CLASS}
          onClick={() => setOpenId(openId === 'new' ? null : 'new')}
        >
          {openId === 'new' ? '새 항목 닫기' : '+ 새 항목'}
        </button>
      </div>
      {openId === 'new' && (
        <BookEventForm
          initial={EMPTY_BOOK_EVENT_FIELDS}
          onSave={(f) =>
            run(
              () => createBookEvent(f),
              '추가했어요. 공개를 켜면 화면에 나와요',
              () => setOpenId(null)
            )
          }
          isPending={isPending}
        />
      )}

      {events.length > 0 && (
        <div className='flex flex-col gap-2 rounded border border-line bg-white p-3'>
          <div className='flex flex-wrap items-center gap-1.5'>
            <span className='mr-1 text-xs text-text-subtle'>종류</span>
            {(['all', ...KINDS] as const).map((k) => (
              <Chip key={k} active={kind === k} onClick={() => setKind(k)}>
                {k === 'all' ? '전체' : BOOK_EVENT_KIND_LABEL[k]}
              </Chip>
            ))}
            <span className='ml-3 mr-1 text-xs text-text-subtle'>상태</span>
            {(Object.keys(PUBLISH_LABEL) as PublishFilter[]).map((p) => (
              <Chip
                key={p}
                active={publish === p}
                onClick={() => setPublish(p)}
              >
                {PUBLISH_LABEL[p]}
              </Chip>
            ))}
          </div>
          <input
            type='search'
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder='이름·장소·소개로 검색'
            aria-label='책 달력 항목 검색'
            className={INPUT_CLASS}
          />
          <p className='text-xs text-text-subtle'>
            {visible.length} / {events.length}개
          </p>
        </div>
      )}

      {events.length === 0 ? (
        <p className='text-sm text-text-subtle'>아직 넣은 항목이 없어요.</p>
      ) : visible.length === 0 ? (
        <p className='text-sm text-text-subtle'>조건에 맞는 항목이 없어요.</p>
      ) : (
        <ul className='flex flex-col gap-2'>
          {visible.map((ev) => (
            <li key={ev.id}>
              <div className='flex flex-wrap items-center gap-3 rounded border border-line bg-white px-3 py-2 text-sm text-text-strong'>
                <span className='rounded bg-accent px-1.5 text-xs font-semibold'>
                  {BOOK_EVENT_KIND_LABEL[ev.kind]}
                </span>
                <button
                  type='button'
                  className='min-w-0 flex-1 text-left'
                  onClick={() => setOpenId(openId === ev.id ? null : ev.id)}
                  aria-expanded={openId === ev.id}
                >
                  <span className='font-medium'>{ev.title}</span>
                  <span className='ml-2 whitespace-nowrap text-xs text-text-subtle'>
                    {periodLabel(ev)}
                  </span>
                </button>
                <label className='flex items-center gap-1 text-xs'>
                  <input
                    type='checkbox'
                    checked={ev.is_published}
                    disabled={isPending}
                    onChange={(e) =>
                      run(
                        () => setBookEventPublished(ev.id, e.target.checked),
                        e.target.checked ? '공개했어요' : '숨겼어요'
                      )
                    }
                  />
                  공개
                </label>
              </div>
              {openId === ev.id && (
                <BookEventForm
                  initial={rowToFields(ev)}
                  isPending={isPending}
                  onSave={(f) =>
                    run(() => updateBookEvent(ev.id, f), '저장했어요')
                  }
                  onDelete={() =>
                    run(
                      () => deleteBookEvent(ev.id),
                      '삭제했어요',
                      () => setOpenId(null)
                    )
                  }
                />
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

/** 포스터 보다 긴 변 800px — 목록에선 작게(폭 80px 안팎) 보이지만 눌러 크게 볼 때를 위해 */
const POSTER_MAX_EDGE = 800;

/**
 * 포스터 올리기 — 브라우저에서 800px WEBP 로 줄여 서버 액션으로 보내고, 돌아온 주소를 폼에 넣는다.
 * 저장 버튼을 눌러야 줄에 반영된다(배너 그림과 같은 흐름).
 */
const PosterField = ({
  url,
  disabled,
  onChange,
}: {
  url: string;
  disabled: boolean;
  onChange: (url: string) => void;
}) => {
  const [uploading, setUploading] = useState(false);
  const inputId = useId();
  const onPick = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      const resized = await resizeAvatarFile(file, {
        maxEdge: POSTER_MAX_EDGE,
        name: 'poster.webp',
        skipBelowBytes: 0,
      });
      const body = new FormData();
      body.set('file', resized);
      const result = await uploadBookEventPoster(body);
      if (!result.ok || !result.url) {
        toast.error(result.ok ? '포스터 주소를 받지 못했어요' : result.error);
        return;
      }
      onChange(result.url);
      toast.success('포스터를 올렸어요. 저장을 눌러야 반영돼요');
    } catch {
      toast.error('포스터를 올리지 못했어요. 잠시 뒤 다시 해 주세요');
    } finally {
      setUploading(false);
    }
  };
  const busy = disabled || uploading;
  return (
    <div className='text-xs sm:col-span-3'>
      포스터 (선택 · 세로 3:4가 잘 맞아요)
      <div className='mt-1 flex items-end gap-3'>
        {/* 3:4 자리 — 비었을 때도 보여서 "여기에 들어간다"가 바로 읽힌다 */}
        <div className='flex aspect-[3/4] w-20 items-center justify-center overflow-hidden rounded border border-dashed border-line bg-muted text-[11px] text-text-subtle'>
          {url ? (
            // 어드민 미리 보기 — 최적화 불필요
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={url}
              alt='포스터 미리 보기'
              className='size-full object-cover'
            />
          ) : (
            '포스터 없음'
          )}
        </div>
        <div className='flex flex-col gap-1.5'>
          {/* 기본 파일 입력은 숨기고 label 을 버튼처럼 — "파일 선택" 글자만으론 버튼인지 몰랐다(12/5 HJ) */}
          <input
            id={inputId}
            type='file'
            accept='image/png,image/webp,image/jpeg'
            disabled={busy}
            onChange={(e) => {
              void onPick(e.target.files?.[0]);
              e.target.value = '';
            }}
            className='sr-only'
          />
          <label
            htmlFor={inputId}
            aria-disabled={busy}
            className={`${BUTTON_CLASS} cursor-pointer text-center ${busy ? 'pointer-events-none opacity-50' : ''}`}
          >
            {uploading ? '올리는 중…' : url ? '포스터 바꾸기' : '포스터 올리기'}
          </label>
          {url && (
            <button
              type='button'
              className={BUTTON_CLASS}
              onClick={() => onChange('')}
              disabled={busy}
            >
              포스터 빼기
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

type FormProps = {
  initial: BookEventFields;
  isPending: boolean;
  onSave: (fields: BookEventFields) => void;
  onDelete?: () => void;
};

const BookEventForm = ({ initial, isPending, onSave, onDelete }: FormProps) => {
  const [f, setF] = useState<BookEventFields>(initial);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const set = <K extends keyof BookEventFields>(k: K, v: BookEventFields[K]) =>
    setF((prev) => ({ ...prev, [k]: v }));
  // 예매 칸은 해마다 반복하지 않는 행사·전시만 (DB CHECK 과 같다)
  const ticketAllowed = f.kind !== 'day' && !f.repeats_yearly;

  const textField = (
    k: keyof BookEventFields,
    label: string,
    type = 'text'
  ) => (
    <label className='text-xs'>
      {label}
      <input
        type={type}
        value={String(f[k])}
        onChange={(e) => set(k, e.target.value as never)}
        disabled={isPending}
        className={INPUT_CLASS}
      />
    </label>
  );

  return (
    <form
      className='mt-1 flex flex-col gap-4 rounded border border-line bg-white p-4 text-text-strong'
      onSubmit={(e) => {
        e.preventDefault();
        onSave(f);
      }}
    >
      <fieldset className='grid gap-2 sm:grid-cols-3'>
        <legend className='mb-1 text-sm font-semibold'>무엇</legend>
        <label className='text-xs'>
          종류
          <select
            value={f.kind}
            onChange={(e) => set('kind', e.target.value as BookEventKind)}
            disabled={isPending}
            className={INPUT_CLASS}
          >
            {KINDS.map((k) => (
              <option key={k} value={k}>
                {BOOK_EVENT_KIND_LABEL[k]}
              </option>
            ))}
          </select>
        </label>
        {textField('title', '이름 (80자)')}
        {textField('place', '장소 (선택)')}
        <label className='text-xs sm:col-span-2'>
          짧은 소개 (200자, 화면에 그대로 나와요)
          <input
            value={f.summary}
            onChange={(e) => set('summary', e.target.value)}
            disabled={isPending}
            className={INPUT_CLASS}
          />
        </label>
        {textField('link_url', '공식 링크 https:// (선택)', 'url')}
        <PosterField
          url={f.poster_url}
          disabled={isPending}
          onChange={(url) => set('poster_url', url)}
        />
      </fieldset>

      <fieldset className='grid gap-2 sm:grid-cols-3'>
        <legend className='mb-1 text-sm font-semibold'>언제 (한국 날짜)</legend>
        {textField('starts_on', '시작', 'date')}
        {textField('ends_on', '끝 (하루면 비워 두기)', 'date')}
        <label className='flex items-center gap-1 self-end pb-1 text-xs'>
          <input
            type='checkbox'
            checked={f.repeats_yearly}
            onChange={(e) => set('repeats_yearly', e.target.checked)}
            disabled={isPending}
          />
          매년 같은 날 반복 (연도는 무시해요)
        </label>
      </fieldset>

      {ticketAllowed && (
        <fieldset className='grid gap-2 sm:grid-cols-3'>
          <legend className='mb-1 text-sm font-semibold'>
            예매 (모두 선택)
          </legend>
          {textField('early_bird_starts_on', '얼리버드 시작', 'date')}
          {textField('early_bird_ends_on', '얼리버드 마감', 'date')}
          {textField('price_note', '가격 메모 (예: 얼리버드 9,000원)')}
          {textField('ticket_starts_on', '일반 예매 시작', 'date')}
          {textField('ticket_ends_on', '일반 예매 마감', 'date')}
          {textField('ticket_url', '예매 링크 https://', 'url')}
        </fieldset>
      )}

      <div className='flex flex-wrap items-center justify-end gap-2'>
        {onDelete &&
          (confirmDelete ? (
            <>
              <span className='text-xs text-destructive'>정말 삭제할까요?</span>
              <button
                type='button'
                className={BUTTON_CLASS}
                onClick={() => setConfirmDelete(false)}
              >
                취소
              </button>
              <button
                type='button'
                className={BUTTON_CLASS}
                onClick={onDelete}
                disabled={isPending}
              >
                삭제
              </button>
            </>
          ) : (
            <button
              type='button'
              className={BUTTON_CLASS}
              onClick={() => setConfirmDelete(true)}
            >
              삭제
            </button>
          ))}
        <button
          type='submit'
          className='rounded bg-primary px-3 py-1.5 text-sm text-primary-foreground disabled:opacity-50'
          disabled={isPending}
        >
          저장
        </button>
      </div>
    </form>
  );
};
