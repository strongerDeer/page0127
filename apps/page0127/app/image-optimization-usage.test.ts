import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * 안전망: `next/image` 를 쓰는 파일은 최적화 판정도 함께 쓰는지 검사한다.
 *
 * 왜 소스를 훑는가:
 * 이 규칙은 **빠뜨려도 아무 에러가 안 난다.** 개발·Preview 에서는 변환 한도가
 * 넉넉해 잘 보이고, 운영에서 한도가 소진된 어느 날 갑자기 그 화면의 이미지만
 * 사라진다. 그때도 로그에는 아무것도 안 남는다(브라우저의 이미지 로드 실패다).
 *
 * 2026-08-23 표지가, 2026-08-25 프로필 사진이 그렇게 사라졌다. 두 번 다 원인은
 * 같았고, 고친 방법도 같았다 — 판정 함수는 이미 있었는데 **새로 그린 화면이
 * 그 함수를 안 불렀다.** 파일이 열 곳으로 흩어져 있어 다음에도 빠뜨리기 쉽다.
 *
 * 그래서 값이 아니라 **호출 여부**만 본다. 어떤 호스트를 넣고 뺄지는
 * `packages/ui/tests/image-optimization.test.ts` 가 따로 지킨다.
 */

const APP_ROOT = fileURLToPath(new URL('..', import.meta.url));
const SCAN_DIRS = ['src', 'app'];

/**
 * 최적화 판정이 필요 없는 파일.
 *
 * 로컬 정적 이미지(`/images/...`)만 그리는 파일이라면 여기 넣는다 — 로컬
 * 이미지는 변환을 거쳐도 한도를 태우는 원격 소스가 아니다.
 * **원격 URL(표지·프로필 사진)을 하나라도 그린다면 넣지 말 것.**
 */
const EXEMPT_FILES: string[] = [
  // 서재 위 자라는 서재 카드 — public/images/library-preview의 미리 줄인 로컬 WebP 두 장만 그린다(unoptimized)
  'src/features/growing-library/ui/RoomPreviewCard.tsx',
  // 책 달력 포스터 — 어드민 업로드 때 브라우저가 800px WebP 로 줄인 우리 book-event-posters 버킷 그림만
  // 받고(bookEventActions assertOwnPoster) 늘 unoptimized 로 그린다
  'src/features/book-calendar/ui/BookEventRows.tsx',
  'src/features/book-calendar/ui/CalendarPosterImage.tsx',
  // 승인한 고정 봉투 아트만 그리며 원격 표지 URL은 받지 않는다
  'src/entities/notification/ui/BookEnvelopeArtwork.tsx',
  // 홈 표지의 앱 아이콘 — 미리 줄여 둔 로컬 96px WebP 하나만 그린다(unoptimized)
  'src/widgets/about/ui/AboutHero.tsx',
  // 홈 공유·독서 궁합 예시 — public/images/home-demo의 로컬 WebP만 그린다(unoptimized)
  'src/widgets/about/ui/DemoBookImages.tsx',
  // 오늘의 문장 랜딩·책 표지의 앱 아이콘 — 같은 로컬 96px WebP 하나만 그린다(unoptimized)
  'src/features/daily-sentence/ui/SentenceBook.tsx',
  // 책 이야기 인물관계도 — 업로드 때 브라우저가 미리 줄인 WebP(우리 story-images 버킷)나
  // public/images/stories 의 로컬 파일만 받고, 늘 unoptimized 로 그려 변환 한도를 쓰지 않는다.
  // 그림 주소는 어드민 저장 때 이 두 곳만 허용한다(features/admin-stories/model/storyForm.ts)
  'src/widgets/story/ui/CharacterMap.tsx',
  // 인물관계도 크게 보기 창 안쪽 — CharacterMap 과 같은 그림을 unoptimized 로 그린다
  'src/widgets/story/ui/CharacterMapViewer.tsx',
  // 관계도 카드 슬라이드 — 같은 story-images 버킷 카드 그림을 unoptimized 로 그린다
  'src/widgets/story/ui/MapCardSlider.tsx',
  // /blog 목록 썸네일 — 같은 인물관계도 그림을 unoptimized 로 작게 그린다
  'src/widgets/story/ui/StoryListItem.tsx',
  // 책 정보 페이지 → 책 이야기 카드 — 같은 대표 이미지·관계도 그림을 unoptimized 로 그린다
  'src/widgets/story/ui/StoryLinkBanner.tsx',
  // 본문 링크 카드 — 책 이야기 대표 이미지·public/typing 표지 같은 미리 줄인 그림만 unoptimized 로 그린다
  'src/entities/story/ui/BodyLinkCard.tsx',
  // 책 이야기 투표 — 미리 줄인 public/images/stories WebP만 그린다.
  'src/features/story-poll/ui/StoryPoll.tsx',
  // 필사 페이지 아래 '다른 작품' 카드 — public/typing 의 150px 로컬 WebP 얼굴만 unoptimized 로 그린다
  'src/features/typing/ui/TypingOtherWorks.tsx',
  // 서재 상단 배너의 성향 그림 — public/images/taste-types 의 320px 로컬 WebP 만 unoptimized 로 그린다
  'src/widgets/public-library/LibraryFeatureBanner.tsx',
  'src/widgets/public-library/LibraryTasteTestBadge.tsx',
  // 독서 성향 테스트 첫 화면·결과 — 같은 320px 로컬 WebP 성향 그림만 unoptimized 로 그린다
  'app/(taste-test)/taste-test/page.tsx',
  'src/features/taste-test/ui/TasteResultView.tsx',
  'src/features/taste-test/ui/PairCard.tsx',
  // AI 취향 분석 결과 — 같은 320px 로컬 WebP 성향 그림만
  'src/features/taste-analysis/ui/TasteAnalysisResult.tsx',
  'src/features/taste-test/ui/MyTasteTestHistory.tsx',
  // 테스트 문항 그림 — public/images/taste-test 의 256px 로컬 WebP 만
  'src/features/taste-test/ui/TasteTestQuiz.tsx',
];

const collectFiles = (dir: string): string[] => {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...collectFiles(full));
    } else if (entry.name.endsWith('.tsx')) {
      out.push(full);
    }
  }
  return out;
};

const toRelative = (file: string) => file.slice(APP_ROOT.length);

describe('next/image 사용처의 최적화 판정', () => {
  const files = SCAN_DIRS.flatMap((dir) => collectFiles(join(APP_ROOT, dir)));

  it('스캔 대상 파일이 실제로 잡힌다', () => {
    // 경로가 어긋나 0개를 훑고도 통과하는 상황을 막는다.
    expect(files.length).toBeGreaterThan(0);
  });

  it('next/image 를 쓰는 파일은 isPreOptimizedImageSrc 도 쓴다', () => {
    const missing = files
      .filter((file) => {
        const source = readFileSync(file, 'utf8');
        if (!source.includes("from 'next/image'")) return false;
        return !source.includes('isPreOptimizedImageSrc');
      })
      .map(toRelative)
      .filter((relative) => !EXEMPT_FILES.includes(relative));

    expect(missing).toEqual([]);
  });
});
