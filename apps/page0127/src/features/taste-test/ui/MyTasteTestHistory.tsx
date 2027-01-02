'use client';

import { useState, useTransition } from 'react';

import Image from 'next/image';
import Link from 'next/link';

import { Switch } from '@repo/ui';

import { formatDate } from '@/shared/lib/date';

import { getTasteTestResult } from '@/entities/taste-test';

import { setTasteTestResultPublicAction } from '../api/setTasteTestResultPublicAction';
import { rememberOwnResult } from '../lib/ownResult';

import type { MyTasteTestResult } from '../api/getMyTasteTestResults';

/** 지난 결과 한 줄 — 누르면 그때 결과(?a= 그때 답), 오른쪽 스위치로 공개/비공개 */
const HistoryRow = ({ record }: { record: MyTasteTestResult }) => {
  const result = getTasteTestResult(record.slug);
  const [isPublic, setIsPublic] = useState(record.isPublic);
  const [failed, setFailed] = useState(false);
  const [isPending, startTransition] = useTransition();
  if (!result) return null;

  const toggle = (next: boolean) => {
    setIsPublic(next); // 먼저 바꿔 보이고, 실패하면 되돌린다(낙관적 업데이트)
    setFailed(false);
    startTransition(async () => {
      const { ok } = await setTasteTestResultPublicAction(record.id, next);
      if (!ok) {
        setIsPublic(!next);
        setFailed(true);
      }
    });
  };

  return (
    <li className='flex items-center gap-3 py-2.5'>
      <Link
        href={`/taste-test/${result.slug}?a=${record.answers}`}
        // 내 기록이니 이 브라우저에도 내 답으로 적는다 — 다른 기기에서 푼 결과도 '내 결과'로 열리게
        onClick={() => rememberOwnResult(record.answers)}
        className='flex min-w-0 flex-1 items-center gap-3 rounded-lg hover:text-primary'
      >
        <Image
          src={result.image}
          alt=''
          aria-hidden
          width={40}
          height={40}
          unoptimized
          className='size-10 shrink-0 object-contain'
        />
        <span className='min-w-0'>
          <span className='block truncate text-sm font-bold text-text-strong'>
            {result.name}
          </span>
          <span className='block text-xs text-text-subtle'>
            {formatDate(record.createdAt)}
          </span>
        </span>
      </Link>
      <label className='flex shrink-0 items-center gap-2 text-xs text-text-subtle'>
        {isPublic ? '공개' : '비공개'}
        <Switch
          aria-label={`${result.name} 결과 공개`}
          checked={isPublic}
          disabled={isPending}
          onCheckedChange={toggle}
        />
      </label>
      {failed && (
        <span role='alert' className='sr-only'>
          공개 설정을 바꾸지 못했어요
        </span>
      )}
    </li>
  );
};

/**
 * 로그인 사용자의 지난 테스트 결과 (HJ 12/3 "로그인 사용자는 테스트 기록 저장되게").
 * 기록은 다 풀 때마다 한 줄씩 쌓이고(saveTasteTestResultAction), 기본은 비공개다.
 */
export const MyTasteTestHistory = ({
  records,
}: {
  records: MyTasteTestResult[];
}) => {
  if (records.length === 0) return null;
  return (
    <section
      aria-labelledby='taste-history'
      className='mb-5 rounded-2xl border border-line-soft bg-card px-4 py-3 sm:px-5'
    >
      <h2 id='taste-history' className='text-sm font-bold text-text-strong'>
        지난 결과
      </h2>
      <p className='mt-1 text-xs text-text-subtle'>
        공개한 결과 중 가장 최근 유형이 서재에 보여요. 문항별 답변은 나만 볼 수
        있어요.
      </p>
      <ul className='divide-y divide-line-soft'>
        {records.map((r) => (
          <HistoryRow key={r.id} record={r} />
        ))}
      </ul>
    </section>
  );
};
