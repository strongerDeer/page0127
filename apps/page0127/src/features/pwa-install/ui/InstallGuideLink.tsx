'use client';

import { useState, useSyncExternalStore } from 'react';

import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@repo/ui';
import { Download, EllipsisVertical, Link2, MonitorDown } from 'lucide-react';
import { toast } from 'sonner';

import { trackEvent } from '@/shared/lib/analytics/trackEvent';
import { useInstallPrompt } from '@/shared/lib/pwa/installPrompt';

import {
  detectInstallPlatform,
  type InstallPlatform,
} from '../model/installPlatform';

const readPlatform = (): InstallPlatform =>
  detectInstallPlatform({
    userAgent: navigator.userAgent,
    maxTouchPoints: navigator.maxTouchPoints,
    isStandalone:
      window.matchMedia('(display-mode: standalone)').matches ||
      // iOS 사파리 전용 플래그 — 옛 버전은 display-mode 미디어쿼리에 답하지 않는다
      (navigator as Navigator & { standalone?: boolean }).standalone === true,
  });

// 기기는 페이지가 떠 있는 동안 바뀌지 않는다
const subscribeNothing = () => () => {};

type InstallGuideLinkProps = {
  className?: string;
  /** 링크 글자 — 기본 "설치 방법". FAQ 처럼 문장 밖에 홀로 설 때는 "설치 방법 보기" 등으로 */
  label?: string;
};

/**
 * "설치 방법" 작은 링크 — 누르면 **지금 기기에 맞는 방법 하나만** 보여 준다.
 *
 * page0127. 은 스토어 앱이 아니라 PWA 라서 기기마다 설치하는 길이 다르다.
 * 아이폰은 실제 화면 캡처를 단계별로 세로로 보여 주고(사파리·크롬 탭), 안드로이드·PC 크롬은 브라우저가 주는
 * 설치 창을 버튼으로 바로 띄운다. 다른 기기 방법까지 늘어놓으면 내 것을 찾다 지친다.
 */
export const InstallGuideLink = ({
  className = '',
  label = '설치 방법',
}: InstallGuideLinkProps) => {
  const [open, setOpen] = useState(false);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) trackEvent('install_guide_open');
        setOpen(next);
      }}
    >
      <DialogTrigger asChild>
        <button
          type='button'
          className={`font-medium text-primary underline underline-offset-4 hover:no-underline ${className}`}
        >
          {label}
        </button>
      </DialogTrigger>
      <DialogContent className='sm:max-w-sm break-keep'>
        <InstallGuideBody onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
};

/** 이 기기의 설치 길 — 서버 렌더·첫 하이드레이션에선 null(기기를 모른다) */
export const useInstallPlatform = () =>
  useSyncExternalStore(subscribeNothing, readPlatform, () => null);

const InstallGuideBody = ({ onDone }: { onDone: () => void }) => {
  // 창은 누른 뒤에만 열리므로 실제로는 늘 브라우저 값이다
  const platform = useInstallPlatform();
  const promptInstall = useInstallPrompt();

  if (!platform) return null;

  const handleInstall = async () => {
    if (!promptInstall) return;
    const outcome = await promptInstall();
    trackEvent('install_prompt', { outcome });
    if (outcome === 'accepted') {
      toast.success('홈 화면에 추가했어요. 이제 앱처럼 열 수 있어요');
      onDone();
    }
  };

  switch (platform) {
    case 'installed':
      return (
        <Guide
          title='이미 홈 화면에서 열었어요'
          description='설정 → 푸시 알림을 켜면 N년 전 오늘·책 이야기 같은 새 알림을 이 기기로 받아요.'
        />
      );

    case 'ios-safari':
    case 'ios-chrome':
      return (
        <IosGuide
          initialBrowser={platform === 'ios-chrome' ? 'chrome' : 'safari'}
        />
      );

    case 'android':
      return promptInstall ? (
        <Guide
          title='안드로이드에 설치하기'
          description='버튼 하나면 홈 화면에 아이콘이 생겨요.'
        >
          <InstallButton onClick={handleInstall} />
        </Guide>
      ) : (
        // 설치 창 이벤트가 안 온 경우 — 삼성 인터넷·이미 설치함·조건 미충족 등
        <Guide
          title='안드로이드에 설치하기'
          description='브라우저 메뉴에서 바로 추가할 수 있어요.'
        >
          <MenuPath
            icon={<EllipsisVertical aria-hidden className='size-4' />}
            steps={['오른쪽 위 ⋮ 메뉴', '홈 화면에 추가 (또는 앱 설치)']}
          />
        </Guide>
      );

    case 'desktop-chromium':
      return promptInstall ? (
        <Guide
          title='PC에 설치하기'
          description='버튼을 누르면 독립된 창으로 열리는 앱이 생겨요.'
          footnote='주소창 오른쪽 끝 설치 아이콘으로도 설치할 수 있어요.'
        >
          <InstallButton onClick={handleInstall} />
        </Guide>
      ) : (
        <Guide
          title='PC에 설치하기'
          description='주소창 오른쪽 끝의 설치 아이콘을 눌러 주세요.'
          footnote='아이콘이 안 보이면 ⋮ 메뉴 → 전송, 저장, 공유 → "페이지를 앱으로 설치"에 있어요.'
        >
          <DesktopAddressBar />
        </Guide>
      );

    case 'desktop-safari':
      return (
        <Guide
          title='맥에 설치하기'
          description='사파리 메뉴 막대에서 Dock에 추가하면 앱처럼 열려요.'
        >
          <MenuPath steps={['파일', 'Dock에 추가']} />
        </Guide>
      );

    case 'in-app':
      return (
        <Guide
          title='여기서는 설치할 수 없어요'
          description='앱 안 브라우저라서 홈 화면에 추가가 막혀 있어요. 링크를 복사해 사파리(아이폰)나 크롬(안드로이드)에서 열어 주세요.'
        >
          <CopyLinkButton />
        </Guide>
      );

    case 'unsupported':
      return (
        <Guide
          title='이 브라우저는 설치를 지원하지 않아요'
          description='크롬이나 엣지에서 열면 설치할 수 있어요.'
        >
          <CopyLinkButton />
        </Guide>
      );
  }
};

type GuideProps = {
  title: string;
  description: string;
  footnote?: string;
  children?: React.ReactNode;
};

const Guide = ({ title, description, footnote, children }: GuideProps) => (
  <div className='space-y-4'>
    <div className='space-y-1 pr-6'>
      <DialogTitle className='text-lg font-bold text-text-strong'>
        {title}
      </DialogTitle>
      <DialogDescription className='text-sm text-text-subtle'>
        {description}
      </DialogDescription>
    </div>
    {children}
    {footnote && <p className='text-xs text-text-subtle'>{footnote}</p>}
  </div>
);

const InstallButton = ({ onClick }: { onClick: () => void }) => (
  <Button type='button' className='w-full' onClick={onClick}>
    <Download aria-hidden className='size-4' />
    설치하기
  </Button>
);

const CopyLinkButton = () => {
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success('링크를 복사했어요. 다른 브라우저에 붙여 넣어 주세요.');
    } catch {
      toast.error(
        '복사하지 못했어요. 주소창의 링크를 길게 눌러 복사해 주세요.'
      );
    }
  };
  return (
    <Button
      type='button'
      variant='outline'
      className='w-full'
      onClick={handleCopy}
    >
      <Link2 aria-hidden className='size-4' />
      링크 복사
    </Button>
  );
};

/** "메뉴 → 항목" 길을 칩으로 보여 준다 — 글로만 쓰면 어디를 누르는지 눈에 안 들어온다 */
const MenuPath = ({
  icon,
  steps,
}: {
  icon?: React.ReactNode;
  steps: string[];
}) => (
  <p className='flex flex-wrap items-center gap-2 rounded-xl bg-sunken p-3 text-sm'>
    {steps.map((step, i) => (
      <span key={step} className='flex items-center gap-2'>
        {i > 0 && (
          <span aria-hidden className='text-text-subtle'>
            →
          </span>
        )}
        <span className='flex items-center gap-1 rounded-lg bg-card px-2.5 py-1.5 font-medium text-text-strong shadow-sm'>
          {i === 0 && icon}
          {step}
        </span>
      </span>
    ))}
  </p>
);

/* ── 그림 ── */

/** PC 크롬 주소창 오른쪽 끝의 설치 아이콘 */
const DesktopAddressBar = () => (
  <div aria-hidden className='rounded-xl bg-sunken p-3'>
    <div className='flex items-center gap-2 rounded-full bg-card py-1.5 pr-1.5 pl-4 shadow-sm'>
      <span className='flex-1 truncate text-xs text-text-subtle'>
        page0127.com
      </span>
      <span className='grid size-7 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground ring-4 ring-primary/20'>
        <MonitorDown className='size-3.5' />
      </span>
    </div>
  </div>
);

/* ── 아이폰: 실제 화면 캡처를 단계별로 ── */

type IosBrowser = 'safari' | 'chrome';

type IosStep = {
  /** public/images/install-guide 아래 파일 이름 — 720px 로 미리 줄이고 누를 곳 파란 테두리까지 그려 둔 WebP */
  file: string;
  /** 원본 크기 — width/height 를 주어야 이미지가 늦게 떠도 목록이 밀리지 않는다(CLS) */
  height: number;
  caption: string;
};

const IOS_IMAGE_WIDTH = 720;

/**
 * iOS 26 기준 실제 순서(2026-12 캡처). 두 브라우저 모두 마지막 창의 "웹 앱으로 열기"가 켜져 있어야
 * 앱처럼 열리고 푸시를 받는다 — 기본값이 켜짐이라 끄지만 않으면 된다.
 */
const IOS_STEPS: Record<IosBrowser, IosStep[]> = {
  safari: [
    { file: 'ios-safari-1', height: 127, caption: '주소창 왼쪽 ≡ 버튼을 눌러요' },
    { file: 'ios-safari-2', height: 480, caption: '메뉴에서 공유를 눌러요' },
    { file: 'ios-safari-3', height: 255, caption: '오른쪽 끝 더 보기를 눌러요' },
    {
      file: 'ios-safari-4',
      height: 497,
      caption: '아래로 내려 홈 화면에 추가를 눌러요',
    },
    {
      file: 'ios-safari-5',
      height: 589,
      caption: '웹 앱으로 열기가 켜진 채로 추가를 눌러요',
    },
  ],
  chrome: [
    {
      file: 'ios-chrome-1',
      height: 103,
      caption: '주소창 오른쪽 공유 버튼을 눌러요',
    },
    { file: 'ios-chrome-2', height: 236, caption: '오른쪽 끝 더 보기를 눌러요' },
    { file: 'ios-chrome-3', height: 510, caption: '홈 화면에 추가를 눌러요' },
    {
      file: 'ios-chrome-4',
      height: 589,
      caption: '웹 앱으로 열기가 켜진 채로 추가를 눌러요',
    },
  ],
};

const BROWSER_LABEL: Record<IosBrowser, string> = {
  safari: '사파리',
  chrome: '크롬',
};

/**
 * 아이폰 안내 — 시안 B(한 번에 세로로). 단계를 모두 펼쳐 두고 안쪽만 스크롤한다.
 *
 * 처음 탭은 UA 로 고르지만(크롬=CriOS), 판별이 틀려도 사용자가 탭으로 바꿀 수 있게 둔다.
 * 제목·탭은 고정하고 단계 목록만 스크롤 — 창 전체가 스크롤되면 닫기 버튼이 위로 사라진다.
 */
const IosGuide = ({ initialBrowser }: { initialBrowser: IosBrowser }) => {
  const [browser, setBrowser] = useState<IosBrowser>(initialBrowser);
  const steps = IOS_STEPS[browser];

  return (
    <Guide
      title='아이폰 홈 화면에 추가하기'
      description='추가하면 page0127.을 앱처럼 열고, 폰 알림도 받을 수 있어요.'
    >
      <div className='grid grid-cols-2 gap-1 rounded-xl bg-sunken p-1'>
        {(['safari', 'chrome'] as const).map((b) => (
          <button
            key={b}
            type='button'
            aria-pressed={browser === b}
            onClick={() => setBrowser(b)}
            className={`h-10 rounded-lg text-sm transition-colors ${
              browser === b
                ? 'bg-card font-bold text-text-strong shadow-sm'
                : 'font-medium text-text-subtle hover:text-text-strong'
            }`}
          >
            {BROWSER_LABEL[b]}
          </button>
        ))}
      </div>

      <ol
        // 탭이 바뀌면 목록 맨 위로 — key 로 새로 그려 스크롤 위치를 버린다
        key={browser}
        aria-label={`${BROWSER_LABEL[browser]}에서 추가하는 순서`}
        className='-mx-1 max-h-[55dvh] space-y-5 overflow-y-auto overscroll-contain px-1 pb-1'
      >
        {steps.map((step, i) => (
          <li key={step.file} className='space-y-2'>
            <p className='flex items-center gap-2 text-sm font-medium text-text-strong'>
              <span className='grid size-6 shrink-0 place-items-center rounded-full bg-text-strong text-xs font-bold text-background'>
                {i + 1}
              </span>
              {step.caption}
            </p>
            {/* eslint-disable-next-line @next/next/no-img-element -- 720px WebP 로 미리 줄여 둠. next/image 최적화(Vercel 사용량)를 거칠 이득이 없다 */}
            <img
              src={`/images/install-guide/${step.file}.webp`}
              alt={`${i + 1}단계: ${step.caption}`}
              width={IOS_IMAGE_WIDTH}
              height={step.height}
              loading='lazy'
              decoding='async'
              className='h-auto w-full rounded-xl border border-line'
            />
          </li>
        ))}
        <li className='flex items-center gap-3 rounded-xl bg-sunken p-3'>
          {/* eslint-disable-next-line @next/next/no-img-element -- 위와 같은 이유 */}
          <img
            src='/images/install-guide/ios-done.webp'
            alt=''
            width={160}
            height={166}
            loading='lazy'
            decoding='async'
            className='size-12 shrink-0 rounded-xl object-cover'
          />
          <p className='text-sm text-text-strong'>
            홈 화면에 생긴 page0127. 아이콘으로 열면, 설정 → 푸시 알림을 켤 수
            있어요.
          </p>
        </li>
      </ol>
    </Guide>
  );
};
