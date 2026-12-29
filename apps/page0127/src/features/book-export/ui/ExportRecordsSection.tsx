'use client';

import Link from 'next/link';

import { Button } from '@repo/ui';
import { Download } from 'lucide-react';

import { trackEvent } from '@/shared/lib/analytics/trackEvent';

import type { ExportFormat } from '../model/types';

const OPTIONS: { format: ExportFormat; label: string; hint: string }[] = [
  { format: 'csv', label: 'CSV', hint: '엑셀·구글 시트, 다시 가져오기' },
  { format: 'md', label: 'Markdown', hint: '메모·문장까지, 노션에 붙이기' },
];

const DOWNLOAD_LABELS: Record<ExportFormat, string> = {
  csv: 'CSV로 받기',
  md: 'Markdown으로 받기',
};

const DownloadRecordsLink = ({
  format,
  keepPage = false,
  disabled = false,
}: {
  format: ExportFormat;
  keepPage?: boolean;
  disabled?: boolean;
}) => {
  const content = (
    <>
      <Download aria-hidden className='size-4' />
      {keepPage ? DOWNLOAD_LABELS[format] : '받기'}
    </>
  );
  const className = keepPage ? 'min-h-11 shrink-0 gap-1.5' : 'gap-1.5';
  if (disabled) {
    return (
      <Button
        type='button'
        disabled
        variant='outline'
        size='sm'
        className={className}
      >
        {content}
      </Button>
    );
  }
  return (
    <Button asChild variant='outline' size='sm' className={className}>
      {/* Keep the browser's native attachment handling, including on mobile. */}
      <a
        href={`/api/books/export?format=${format}`}
        download
        target={keepPage ? '_blank' : undefined}
        rel={keepPage ? 'noopener noreferrer' : undefined}
        aria-label={DOWNLOAD_LABELS[format]}
        onClick={() => trackEvent('records_export', { format })}
      >
        {content}
      </a>
    </Button>
  );
};

export const ExportBeforeDeletion = ({
  disabled = false,
}: {
  disabled?: boolean;
}) => (
  <details className='group'>
    <summary className='inline-flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden'>
      <Download className='size-4 shrink-0' aria-hidden />
      <span className='group-open:hidden'>탈퇴 전 독서 기록 내보내기</span>
      <span className='hidden group-open:inline'>내보내기 옵션 접기</span>
    </summary>
    <div className='space-y-2 pt-1'>
      <p className='text-muted-foreground'>
        비공개 책도 포함돼요. 받은 파일이 열리는지 확인한 뒤 삭제해 주세요.
      </p>
      <ul className='space-y-2'>
        <li className='flex flex-wrap items-center gap-x-3 gap-y-1'>
          <DownloadRecordsLink format='csv' keepPage disabled={disabled} />
          <span className='min-w-40 flex-1 text-muted-foreground'>
            책 목록·별점·메모를 표로 보거나 다시 가져올 때
          </span>
        </li>
        <li className='flex flex-wrap items-center gap-x-3 gap-y-1'>
          <DownloadRecordsLink format='md' keepPage disabled={disabled} />
          <span className='min-w-40 flex-1 text-muted-foreground'>
            메모와 책 속 문장을 글로 읽거나 노션에 옮길 때
          </span>
        </li>
      </ul>
    </div>
  </details>
);

/**
 * 설정 화면의 "내 기록 내보내기" 섹션.
 *
 * 파일은 서버(GET /api/books/export)가 `Content-Disposition: attachment` 로 내려준다.
 * 그래서 버튼은 그냥 링크다 — fetch 로 받아 Blob 을 만들지 않는다.
 * (iOS 홈 화면 앱에서 Blob 다운로드가 새 창으로 열리거나 실패하는 문제를 피한다)
 *
 * 클라이언트 컴포넌트인 이유는 GA 이벤트(onClick) 하나뿐이다.
 */
export const ExportRecordsSection = () => (
  <section className='mt-6 rounded-2xl bg-sunken px-5 py-4'>
    <h2 className='text-sm font-medium text-text-strong'>내 기록 내보내기</h2>
    <p className='mt-1 text-sm text-text-subtle'>
      담은 책과 별점·한줄평·메모를 파일로 받아 둘 수 있어요. 비공개 책도 함께
      담겨요.
    </p>

    <ul className='mt-4 space-y-2'>
      {OPTIONS.map(({ format, label, hint }) => (
        <li key={format} className='flex items-center justify-between gap-4'>
          <span className='text-sm text-text-body'>
            {label}
            <span className='ml-2 text-xs text-text-subtle'>{hint}</span>
          </span>
          <DownloadRecordsLink format={format} />
        </li>
      ))}
    </ul>

    {/* 약관 7조의 약속을 기능 옆에서 한 번 더 말한다 — 기록 서비스의 신뢰 장치 */}
    <p className='mt-4 text-xs text-text-subtle'>
      서비스를 닫게 되면 최소 30일 전에 알리고, 그동안 내보내기를 열어 둘게요.{' '}
      <Link href='/terms' className='underline underline-offset-2'>
        이용약관 7조
      </Link>
    </p>
  </section>
);
