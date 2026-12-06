'use client';

import { InstallGuideLink, useInstallPlatform } from './InstallGuideLink';

import type { InstallPlatform } from '../model/installPlatform';

/** 설치 안내를 보여 줄 기기 — 이미 설치했거나 설치가 안 되는 곳(앱 안 브라우저·파이어폭스)에선 숨긴다 */
const SHOW_ON: ReadonlySet<InstallPlatform> = new Set([
  'ios-safari',
  'ios-chrome',
  'android',
  'desktop-chromium',
  'desktop-safari',
]);

/**
 * "앱처럼 쓰기" 한 줄 — 기기와 상관없이 설치 안내 창을 여는 입구.
 *
 * 설정의 푸시 알림 칸은 아이폰(설치해야 푸시가 됨)에만 "설치 방법" 링크를 붙였다.
 * 안드로이드·PC 크롬은 설치 없이도 푸시가 돼서 링크가 없었고, 그 결과 PC 에선 설치 방법을
 * 알 길이 없었다(2026-12-05 HJ). 푸시와 별개로 "앱처럼 열기"를 알려 주는 줄이다.
 */
export const InstallHint = ({ className = '' }: { className?: string }) => {
  const platform = useInstallPlatform();
  // 서버 렌더·첫 하이드레이션엔 기기를 모른다 — 비워 두고, 판정되면 그린다(깜빡임보다 늦게 뜨는 편이 낫다)
  if (!platform || !SHOW_ON.has(platform)) return null;

  const where = platform.startsWith('desktop') ? '컴퓨터' : '홈 화면';
  return (
    <p className={`text-sm text-text-subtle ${className}`}>
      {where}에 추가하면 page0127.을 앱처럼 바로 열 수 있어요.{' '}
      <InstallGuideLink />
    </p>
  );
};
