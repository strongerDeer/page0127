import Image, { getImageProps } from 'next/image';

import { Sparkles } from 'lucide-react';

import styles from './LibraryFeatureBanner.module.css';

type LibraryFeatureBannerProps = {
  kind: 'chemistry' | 'taste' | 'me';
  title: React.ReactNode;
  description: React.ReactNode;
  actions: React.ReactNode;
  /** 오른쪽 성향 그림(장식) — 주인은 내 성향, 손님은 물음표 그림(2026-12-03 HJ B안) */
  image?: string | null;
};

const LABEL = {
  chemistry: '독서 궁합',
  taste: 'AI 취향 분석',
  // 비로그인 방문자용 "나는?" 입구 — 홈 2장 머리말("1분 맛보기")과 같은 이름
  me: '1분 맛보기',
} as const;

const artworkProps = (src: string) => ({
  src,
  width: 160,
  height: 160,
  unoptimized: true,
});

// Next가 붙이는 배포 ID까지 img와 맞춰 조기 preload를 재사용한다.
export const getLibraryFeatureArtworkSrc = (src: string): string =>
  getImageProps({ ...artworkProps(src), alt: '' }).props.src;

export const LibraryFeatureBanner = ({
  kind,
  title,
  description,
  actions,
  image,
}: LibraryFeatureBannerProps) => (
  <section
    aria-label={LABEL[kind]}
    data-feature-banner={kind}
    className={styles.card}
  >
    <div className={styles.text}>
      <div>
        <span className={styles.chip}>
          <Sparkles aria-hidden className='size-3.5' />
          {LABEL[kind]}
        </span>
        <h2 className={styles.title}>{title}</h2>
      </div>
      <p className={styles.sub}>{description}</p>
      <div className={styles.actions}>{actions}</div>
    </div>
    {image && (
      // 이미 320px webp 로 줄인 파일 — next/image 변환(비용)은 끄고 크기만 맞춘다. 장식이라 alt 비움
      // 공개 서재의 모바일 LCP에 잡히는 그림이라 첫 화면에서 요청 우선순위를 높인다.
      <Image
        {...artworkProps(image)}
        alt=''
        aria-hidden
        loading='eager'
        fetchPriority='high'
        className={styles.art}
      />
    )}
  </section>
);
