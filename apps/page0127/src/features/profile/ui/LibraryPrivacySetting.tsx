'use client';

import { useState, useTransition } from 'react';

import { Button, Switch } from '@repo/ui';

import {
  readLibraryPeople,
  removeLibraryFollower,
  resolveLibraryRequest,
  setLibraryPrivacy,
} from '../api/libraryPrivacyActions';

type PeoplePage = NonNullable<Awaited<ReturnType<typeof readLibraryPeople>>>;
type ListKind = 'requests' | 'followers';

export const LibraryPrivacySetting = ({ initialValue }: { initialValue: boolean }) => {
  const [isPrivate, setPrivate] = useState(initialValue);
  const [kind, setKind] = useState<ListKind | null>(null);
  const [list, setList] = useState<PeoplePage | null>(null);
  const [offset, setOffset] = useState(0);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [pending, startTransition] = useTransition();

  const changePrivacy = (value: boolean) => {
    setError('');
    setMessage('');
    startTransition(async () => {
      const result = await setLibraryPrivacy(value);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setPrivate(value);
      setKind(null);
      setList(null);
      setMessage(value ? '서재를 비공개로 바꿨어요.' : '서재를 공개로 바꿨어요.');
    });
  };

  const show = async (nextKind: ListKind, nextOffset = 0) => {
    setKind(nextKind);
    setOffset(nextOffset);
    const data = await readLibraryPeople(nextKind, nextOffset);
    setList(data);
    if (!data) setError('목록을 불러오지 못했어요. 다시 시도해 주세요.');
  };

  const showList = (nextKind: ListKind, nextOffset = 0) => {
    setError('');
    setMessage('');
    startTransition(() => show(nextKind, nextOffset));
  };

  const respond = (id: string, action: 'approve' | 'reject' | 'remove') => {
    if (!kind) return;
    setError('');
    setMessage('');
    startTransition(async () => {
      const result = await (action === 'remove'
        ? removeLibraryFollower(id)
        : resolveLibraryRequest(id, action === 'approve'));
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setMessage(action === 'approve' ? '요청을 승인했어요.' :
        action === 'reject' ? '요청을 거절했어요.' : '팔로워를 삭제했어요.');
      await show(kind);
    });
  };

  return (
    <section className='mt-6 space-y-3 rounded-2xl bg-sunken px-5 py-4' aria-labelledby='library-privacy-title'>
      <div className='flex items-start justify-between gap-4'>
        <div>
          <h2 id='library-privacy-title' className='text-sm font-medium text-text-strong'>서재 비공개</h2>
          <p id='library-privacy-help' className='mt-1 text-sm text-text-subtle'>
            기존 팔로워는 계속 볼 수 있어요. 새 팔로워는 요청을 승인한 뒤 열람할 수 있어요.
          </p>
        </div>
        <Switch aria-labelledby='library-privacy-title' aria-describedby='library-privacy-help'
          checked={isPrivate} disabled={pending} onCheckedChange={changePrivacy} />
      </div>
      <div className='flex flex-wrap gap-2'>
        {isPrivate && (
          <Button type='button' variant='outline' size='sm' disabled={pending}
            aria-expanded={kind === 'requests'} onClick={() => showList('requests')}>
            팔로우 요청
          </Button>
        )}
        <Button type='button' variant='outline' size='sm' disabled={pending}
          aria-expanded={kind === 'followers'} onClick={() => showList('followers')}>
          팔로워 관리
        </Button>
      </div>
      {kind && list && (
        <>
          {list.people.length > 0 ? (
            <ul className='divide-y divide-line'>
              {list.people.map(({ id, name }) => (
                <li className='flex flex-wrap items-center justify-between gap-2 py-2' key={id}>
                  <span className='min-w-0 break-all text-sm'>{name}</span>
                  {kind === 'requests' ? (
                    <div className='flex gap-2'>
                      <Button type='button' size='sm' disabled={pending} aria-label={`${name} 요청 승인`}
                        onClick={() => respond(id, 'approve')}>승인</Button>
                      <Button type='button' variant='outline' size='sm' disabled={pending} aria-label={`${name} 요청 거절`}
                        onClick={() => respond(id, 'reject')}>거절</Button>
                    </div>
                  ) : (
                    <Button type='button' variant='outline' size='sm' disabled={pending} aria-label={`${name} 팔로워 삭제`}
                      onClick={() => respond(id, 'remove')}>삭제</Button>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className='text-sm text-text-subtle'>{kind === 'requests' ? '대기 중인 요청이 없어요.' : '팔로워가 없어요.'}</p>
          )}
          {(offset > 0 || list.hasMore) && (
            <div className='flex justify-between gap-2'>
              <Button type='button' variant='outline' size='sm' disabled={pending || offset === 0}
                onClick={() => showList(kind, offset - 24)}>이전</Button>
              <Button type='button' variant='outline' size='sm' disabled={pending || !list.hasMore}
                onClick={() => showList(kind, offset + list.people.length)}>다음</Button>
            </div>
          )}
        </>
      )}
      {message && <p role='status' className='text-sm text-text-subtle'>{message}</p>}
      {error && <p role='alert' className='text-sm text-destructive'>{error}</p>}
    </section>
  );
};
