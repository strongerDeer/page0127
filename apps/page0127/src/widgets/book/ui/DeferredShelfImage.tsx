'use client';

import { type ReactNode, useRef } from 'react';

import { useNearViewport } from '@/shared/lib/hooks/useNearViewport';

import styles from './PublicBookShelf.module.css';

type DeferredShelfImageProps = {
  /** 자리 모양이 다르다 — 표지는 넓고(약 170px) 책등은 좁다(약 24px) */
  kind: 'cover' | 'spine';
  children: ReactNode;
};

/**
 * 책장의 표지·책등 이미지를 화면 가까이(300px) 와서야 그린다.
 *
 * 왜 브라우저의 loading="lazy" 로는 부족한가: 크롬은 화면에서 1250~2500px 떨어진
 * 이미지까지 미리 받는다. 내 서재는 첫 화면에 보이는 표지가 0장인데 표지 15장(258KB)·
 * 책등 34장(97KB)을 첫 로드에 받았다(2026-12-14 맥 실측). 전체 도서의 DeferredCover 와
 * 같은 문제·같은 해법이다 — "언제 받기 시작할지"를 우리가 정한다.
 *
 * 그 전에는 같은 높이의 빈 자리(.imagePlaceholder)를 둔다. 서버 HTML 에도 빈 자리로
 * 나가므로 첫 로드에 이 이미지들은 아예 요청되지 않는다. 화질은 그대로다 —
 * 받는 사본(M·L)은 바꾸지 않고 받는 시점만 늦춘다.
 */
export const DeferredShelfImage = ({
  kind,
  children,
}: DeferredShelfImageProps) => {
  const ref = useRef<HTMLSpanElement>(null);
  const near = useNearViewport(ref, { rootMargin: '300px 0px' });

  if (near) return <>{children}</>;
  return (
    <span
      ref={ref}
      data-shelf-placeholder={kind}
      aria-hidden='true'
      className={`${styles.imagePlaceholder} ${
        kind === 'cover' ? styles.placeholderCover : styles.placeholderSpine
      }`}
    />
  );
};
