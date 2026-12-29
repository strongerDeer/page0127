import { useEffect, useId, useRef, useState, useTransition } from 'react';

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@repo/ui';
import { Check, Lock } from 'lucide-react';

import {
  isReportReason,
  REASON_REQUIRING_DETAIL,
  REPORT_DETAIL_MAX_LENGTH,
  REPORT_REASONS,
  type ReportReason,
} from '@/entities/report/model/reasons';

import {
  leaveGuestbookNoteAction,
  loadGuestbookAction,
  reportGuestbookNoteAction,
  setGuestbookWindowNoteAction,
} from '../api/guestbookActions';
import {
  GUESTBOOK_LIMIT_PER_DAY,
  GUESTBOOK_LIMIT_PER_ROOM,
  GUESTBOOK_MAX_LENGTH,
  GUESTBOOK_PAGE_SIZE,
  type GuestbookEntry,
  type GuestbookRoom,
} from '../model/guestbook';

const loadFailed = '방명록을 불러오지 못했어요. 다시 시도해 주세요.';

const mergeEntries = (first: GuestbookEntry[], second: GuestbookEntry[]) => {
  const entries = new Map(second.map((entry) => [entry.id, entry]));
  first.forEach((entry) => entries.set(entry.id, entry));
  return [...entries.values()].sort(
    (a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id)
  );
};

export const RoomGuestbook = ({
  room,
  onPinnedChange,
  onUnreadCountChange,
}: {
  room: GuestbookRoom;
  onPinnedChange: (entries: GuestbookEntry[]) => void;
  onUnreadCountChange: (count: number) => void;
}) => {
  const [page, setPage] = useState(room.initial);
  const [text, setText] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [pending, startTransition] = useTransition();
  const [reportId, setReportId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState<ReportReason | ''>('');
  const [reportDetail, setReportDetail] = useState('');
  const [reportError, setReportError] = useState('');
  const [reported, setReported] = useState<ReadonlySet<string>>(() => new Set());
  const [reportPending, startReport] = useTransition();
  const requestId = useRef<string | null>(null);
  const interactionStarted = useRef(false);
  const visibilityHintId = useId();
  const notesHeadingId = useId();
  const reportReasonId = useId();
  const { roomId } = room;

  useEffect(() => {
    let active = true;
    void loadGuestbookAction(roomId)
      .then((result) => {
        if (result.ok && result.unreadCount !== null)
          onUnreadCountChange(result.unreadCount);
        if (!active || interactionStarted.current) return;
        if (!result.ok) {
          setError(result.message);
          return;
        }
        setPage(result.page);
        onPinnedChange(result.page.window);
      })
      .catch(() => {
        if (active && !interactionStarted.current) setError(loadFailed);
      });
    return () => {
      active = false;
    };
  }, [roomId, onPinnedChange, onUnreadCountChange]);

  const load = (more = false) => {
    interactionStarted.current = true;
    setError('');
    const before = more ? page?.next : undefined;
    startTransition(async () => {
      try {
        const result = await loadGuestbookAction(roomId, before ?? undefined);
        if (!result.ok) {
          setError(result.message);
          return;
        }
        if (result.unreadCount !== null)
          onUnreadCountChange(result.unreadCount);
        const next = result.page;
        setPage((current) =>
          more && current
            ? { ...next, entries: mergeEntries(current.entries, next.entries) }
            : next
        );
        onPinnedChange(next.window);
      } catch {
        setError(loadFailed);
      }
    });
  };

  const change = (entry?: GuestbookEntry) => {
    interactionStarted.current = true;
    setError('');
    setNotice('');
    if (!entry) requestId.current ??= crypto.randomUUID();
    const id = requestId.current;
    startTransition(async () => {
      try {
        const result = entry
          ? await setGuestbookWindowNoteAction(entry.id, !entry.attached)
          : await leaveGuestbookNoteAction(roomId, id, text, isPublic);
        if (!result.ok) {
          setError(result.message);
          return;
        }
        const next = result.page;
        setPage((current) => ({
          ...next,
          entries: mergeEntries(
            [result.entry, ...next.entries],
            current?.entries ?? []
          ),
          next:
            current && current.entries.length > GUESTBOOK_PAGE_SIZE
              ? current.next
              : next.next,
        }));
        onPinnedChange(next.window);
        if (!entry) {
          requestId.current = null;
          setText('');
          setNotice(
            result.entry.isPublic
              ? result.entry.attached
                ? '보드에 쪽지를 붙였어요.'
                : '방명록에 쪽지를 남겼어요.'
              : '비공개 쪽지를 남겼어요.'
          );
        } else {
          setNotice(
            result.entry.attached
              ? '보드에 쪽지를 붙였어요.'
              : '보드에서 쪽지를 뗐어요.'
          );
        }
      } catch {
        setError('방명록을 변경하지 못했어요. 다시 시도해 주세요.');
      }
    });
  };

  const openReport = (id: string) => {
    setReportId(id);
    setReportReason('');
    setReportDetail('');
    setReportError('');
  };

  const submitReport = (id: string) => {
    setReportError('');
    startReport(async () => {
      try {
        const result = await reportGuestbookNoteAction(id, reportReason, reportDetail);
        if (!result.ok) {
          setReportError(result.message);
          return;
        }
        setReported((previous) => new Set([...previous, id]));
        setReportId(null);
      } catch {
        setReportError('신고를 접수하지 못했어요. 다시 시도해 주세요.');
      }
    });
  };

  const entries = page
    ? mergeEntries(page.window, page.entries).map((entry) =>
        entry.attached && !page.window.some(({ id }) => id === entry.id)
          ? { ...entry, attached: false, windowSlot: null }
          : entry
      )
    : [];
  const textLength = Array.from(text).length;
  const feedback = (
    <p
      role='status'
      className='flex min-w-0 items-center gap-1.5 text-xs text-primary'
    >
      {notice && (
        <>
          <Check size={14} className='shrink-0' aria-hidden='true' />
          {notice}
        </>
      )}
    </p>
  );

  return (
    <div className='grid gap-4 px-5 pt-4 pb-5 text-sm'>
      {!room.writer && room.loginHref && (
        <a
          href={room.loginHref}
          className='inline-flex min-h-11 w-fit items-center rounded-full border border-line px-4 font-medium text-primary'
        >
          로그인하고 쪽지 남기기
        </a>
      )}
      {room.writer && (
        <form
          className='grid gap-2'
          onSubmit={(event) => {
            event.preventDefault();
            if (!pending && text.trim() && textLength <= GUESTBOOK_MAX_LENGTH)
              change();
          }}
        >
          <label className='grid gap-1.5'>
            <span className='font-medium'>{room.writer}님의 쪽지</span>
            <textarea
              value={text}
              onChange={(event) => {
                requestId.current = null;
                setNotice('');
                setText(event.target.value);
              }}
              placeholder='서재에 남길 말'
              rows={2}
              maxLength={GUESTBOOK_MAX_LENGTH * 2}
              disabled={pending}
              required
              className='w-full rounded-lg border border-line px-3 py-2'
            />
          </label>
          <fieldset
            disabled={pending}
            className='min-w-0'
            aria-describedby={visibilityHintId}
          >
            <legend className='sr-only'>공개 범위</legend>
            <div className='flex items-center gap-2.5'>
              <div className='inline-flex shrink-0 items-center gap-0.5 rounded-full border border-line p-0.5'>
                {[
                  { value: true, label: '공개' },
                  { value: false, label: '비공개' },
                ].map(({ value, label }) => (
                  <label key={label} className='cursor-pointer'>
                    <input
                      type='radio'
                      name='guestbook-visibility'
                      checked={isPublic === value}
                      onChange={() => {
                        requestId.current = null;
                        setIsPublic(value);
                      }}
                      className='peer sr-only'
                    />
                    <span className='inline-flex min-h-9 items-center rounded-full px-2.5 text-xs font-medium peer-checked:bg-primary/10 peer-checked:text-primary peer-focus-visible:outline-2 peer-focus-visible:outline-primary peer-disabled:opacity-50'>
                      {label}
                    </span>
                  </label>
                ))}
              </div>
              <p id={visibilityHintId} className='text-xs text-text-subtle'>
                {isPublic
                  ? '다른 방문자도 볼 수 있어요'
                  : '작성자·서재 주인만 열람'}
              </p>
            </div>
          </fieldset>
          <p className='text-xs text-text-subtle'>
            최근 24시간 동안 최대 {GUESTBOOK_LIMIT_PER_DAY}건, 같은 서재에는 {GUESTBOOK_LIMIT_PER_ROOM}건까지 남길 수 있어요.
          </p>
          <div className='flex items-center justify-between gap-2 text-xs text-text-subtle'>
            <div>
              <span hidden={!!notice}>
                {textLength}/{GUESTBOOK_MAX_LENGTH}자
              </span>
              {feedback}
            </div>
            <button
              type='submit'
              disabled={
                pending || !text.trim() || textLength > GUESTBOOK_MAX_LENGTH
              }
              className='shrink-0 rounded-full bg-primary px-3 py-2 font-semibold text-primary-foreground disabled:opacity-50'
            >
              쪽지 남기기
            </button>
          </div>
        </form>
      )}

      {error && (
        <p role='alert' className='text-sm text-text-strong'>
          {error}
        </p>
      )}
      {!page && error && (
        <button
          type='button'
          disabled={pending}
          className='w-fit rounded-full border border-line px-3 py-2 text-xs'
          onClick={() => load()}
        >
          다시 불러오기
        </button>
      )}
      {page && (
        <section
          aria-labelledby={notesHeadingId}
          className={room.writer ? 'border-t border-line pt-3' : undefined}
        >
          <div className='flex flex-wrap items-center justify-between gap-x-3 gap-y-1'>
            <h3 id={notesHeadingId} className='font-semibold'>
              남겨진 쪽지
            </h3>
            {!room.writer && feedback}
          </div>
          {entries.length === 0 ? (
            <p className='mt-2 text-text-subtle'>아직 남긴 쪽지가 없어요.</p>
          ) : (
            <ul className='divide-y divide-line' data-testid='notes'>
              {entries.map((entry) => (
                <li key={entry.id} className='py-1.5'>
                  <div
                    className={`flex items-start gap-3 rounded-lg px-3 py-2${entry.isPublic ? '' : ' bg-sunken'}`}
                  >
                    <div className='min-w-0 flex-1 wrap-anywhere'>
                      <p className='flex flex-wrap items-center gap-2 text-xs font-semibold'>
                        {entry.name}
                        {!entry.isPublic && (
                          <span className='inline-flex items-center gap-1 font-normal text-text-subtle'>
                            <Lock size={12} aria-hidden='true' />
                            비공개
                          </span>
                        )}
                      </p>
                      <p className='mt-0.5 whitespace-pre-wrap'>{entry.text}</p>
                    </div>
                    {room.canManage && entry.isPublic && (
                      <button
                        type='button'
                        disabled={pending}
                        className='shrink-0 rounded-full border border-line px-2 py-1 text-xs disabled:opacity-50'
                        onClick={() => change(entry)}
                        aria-label={`${entry.name}님의 쪽지 ${entry.attached ? '보드에서 떼기' : '보드에 붙이기'}`}
                      >
                        {entry.attached ? '보드에서 떼기' : '보드에 붙이기'}
                      </button>
                    )}
                  </div>
                  {room.canReport && entry.ownedByViewer === false && (
                    <div className='px-3 pb-1'>
                      {reported.has(entry.id) ? (
                        <p role='status' className='text-xs text-text-subtle'>신고를 접수했어요.</p>
                      ) : reportId === entry.id ? (
                        <form
                          aria-label='쪽지 신고'
                          className='grid gap-2 rounded-lg border border-line p-3'
                          onSubmit={(event) => {
                            event.preventDefault();
                            if (!reportPending) submitReport(entry.id);
                          }}
                        >
                          {!entry.isPublic && (
                            <p className='text-xs text-text-subtle'>
                              신고한 비공개 쪽지는 관리자가 확인해요.
                            </p>
                          )}
                          <div className='grid gap-1 text-xs'>
                            <label htmlFor={reportReasonId}>신고 사유</label>
                            <Select
                              required
                              value={reportReason}
                              disabled={reportPending}
                              onValueChange={(value) =>
                                setReportReason(
                                  isReportReason(value) ? value : ''
                                )
                              }
                            >
                              <SelectTrigger
                                id={reportReasonId}
                                className='min-h-10 w-full bg-card'
                              >
                                <SelectValue placeholder='사유 선택' />
                              </SelectTrigger>
                              <SelectContent align='start'>
                                {REPORT_REASONS.map(({ value, label }) => (
                                  <SelectItem key={value} value={value}>
                                    {label}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                          <label className='grid gap-1 text-xs'>
                            설명 {reportReason === REASON_REQUIRING_DETAIL ? '(필수)' : '(선택)'}
                            <textarea
                              value={reportDetail}
                              required={reportReason === REASON_REQUIRING_DETAIL}
                              maxLength={REPORT_DETAIL_MAX_LENGTH}
                              disabled={reportPending}
                              onChange={(event) => setReportDetail(event.target.value)}
                              rows={2}
                              className='rounded-md border border-line px-2 py-1.5'
                            />
                          </label>
                          {reportError && <p role='alert' className='text-xs'>{reportError}</p>}
                          <div className='flex justify-end gap-2'>
                            <button type='button' disabled={reportPending} onClick={() => setReportId(null)} className='min-h-9 px-2 text-xs'>
                              취소
                            </button>
                            <button
                              type='submit'
                              disabled={
                                reportPending || !reportReason ||
                                (reportReason === REASON_REQUIRING_DETAIL && !reportDetail.trim())
                              }
                              className='min-h-9 rounded-full bg-primary px-3 text-xs font-semibold text-primary-foreground disabled:opacity-50'
                            >
                              {reportPending ? '접수 중…' : '신고하기'}
                            </button>
                          </div>
                        </form>
                      ) : (
                        <button
                          type='button'
                          aria-label={`${entry.name}님의 쪽지 신고`}
                          disabled={reportPending}
                          className='min-h-9 px-1 text-xs text-text-subtle underline-offset-4 hover:underline disabled:opacity-50'
                          onClick={() => openReport(entry.id)}
                        >
                          신고
                        </button>
                      )}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
          {page.next && (
            <button
              type='button'
              disabled={pending}
              className='mt-2 rounded-full border border-line px-3 py-2 text-xs'
              onClick={() => load(true)}
            >
              지난 쪽지 더 보기
            </button>
          )}
        </section>
      )}
    </div>
  );
};
