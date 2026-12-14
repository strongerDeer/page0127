import Image, { getImageProps } from 'next/image';

import { Sparkles } from 'lucide-react';

import styles from './LibraryFeatureBanner.module.css';

/**
 * 서재 상단 배너 — 주인에겐 AI 취향 분석, 로그인한 방문자에겐 독서 케미,
 * 비로그인 방문자에겐 "나는?"(책 3권으로 내 첫인상 보기, 2026-12-03 HJ).
 *
 * 예전엔 두 기능이 버튼 줄의 작은 버튼(케미는 테두리 버튼)이라 눈에 띄지 않았고,
 * 비로그인 방문자에겐 아래에 "독서 케미는?" 카드가 한 번 더 나왔다.
 * 2026-11-24 HJ: 상단이 허전하고 버튼이 약하다 → 배너 한 장으로 모은다(아래 카드 흡수).
 *
 * 2026-12-03 HJ: 흰 카드 상자를 없애고 띠와 한 몸으로(가는 선으로만 프로필과 나눔) — 상자 안 상자가
 * 띠를 복잡하게 보이게 했다. 그림(책·빈 책장)도 함께 뺐다.
 *
 * 무엇을 누를지는 부모가 정한다(actions) — 케미는 링크, 분석은 확인 창을 여는 버튼이라 동작이 다르다.
 */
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
