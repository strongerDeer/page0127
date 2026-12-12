import { ExternalLink } from 'lucide-react';

import { adminPageName, adminPagePath } from '@/shared/lib/admin/pageReference';

export const AdminPageLink = ({
  path,
  title,
  showPath = true,
}: {
  path: string;
  title?: string;
  showPath?: boolean;
}) => {
  const href = adminPagePath(path);
  if (!href) return <span className='text-text-subtle'>{title ?? '페이지 알 수 없음'}</span>;

  return (
    <span className='block min-w-0 wrap-anywhere'>
      <a
        href={href}
        target='_blank'
        rel='noopener noreferrer'
        className='font-medium text-text-strong underline decoration-line underline-offset-2 hover:decoration-current'
      >
        {title ?? adminPageName(href)}{' '}
        <ExternalLink aria-hidden className='inline size-3 text-text-subtle' />
        <span className='sr-only'> (새 탭에서 열기)</span>
      </a>
      {showPath && <span className='mt-0.5 block text-xs text-text-subtle'>{href}</span>}
    </span>
  );
};
