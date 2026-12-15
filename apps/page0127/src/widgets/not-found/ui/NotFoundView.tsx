import { Button } from '@repo/ui';

import { MissingSpineArt } from './MissingSpineArt';

type NotFoundAction = { href: string; label: string };

type NotFoundViewProps = {
  title: string;
  description: string;
  /** 설명 아래 한 줄 더 (예: 서재 주소 오타 안내) */
  hint?: React.ReactNode;
  /** 첫 번째가 주 버튼. 기본은 홈으로 · 전체 도서 */
  actions?: NotFoundAction[];
};

const DEFAULT_ACTIONS: NotFoundAction[] = [
  { href: '/', label: '홈으로' },
  { href: '/books/all', label: '전체 도서 구경하기' },
];

/**
 * page0127. 톤의 "찾을 수 없음" 화면 본문.
 *
 * 셸(GNB·푸터)은 여기서 붙이지 않는다 — 어느 not-found 가 그리느냐에 따라
 * 이미 셸 안일 수도(books/not-found), 밖일 수도(루트 not-found) 있어서다.
 * 루트 not-found 만 직접 AppShellLayout 으로 감싼다.
 */
export const NotFoundView = ({
  title,
  description,
  hint,
  actions = DEFAULT_ACTIONS,
}: NotFoundViewProps) => (
  <section className='mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-20 text-center md:py-28'>
    <MissingSpineArt className='h-24 w-40' />
    <h1 className='heading-2 text-foreground'>{title}</h1>
    <p className='text-muted-foreground'>{description}</p>
    {hint}
    <div className='mt-2 flex w-full flex-col gap-2 sm:flex-row sm:justify-center'>
      {actions.map((action, index) => (
        <Button
          key={action.href}
          asChild
          variant={index === 0 ? 'default' : 'outline'}
          className='sm:min-w-36'
        >
          {/* 공통 404 화면이 정상 페이지에도 포함된다. 복귀 링크만으로 홈 번들까지 받지 않게 한다. */}
          <a href={action.href}>{action.label}</a>
        </Button>
      ))}
    </div>
  </section>
);
