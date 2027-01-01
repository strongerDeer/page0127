import { renderToStaticMarkup } from 'react-dom/server';

import { expect, it, vi } from 'vitest';

import { storySection } from '@/entities/story';
import { toStory } from '@/entities/story/model/toStory';

import { BRAHMS_POLL, getStoryPoll } from '@/features/story-poll/model';

import { HomeJournal } from '@/widgets/home/ui/HomeJournal';

import { toStoryListEntry } from '../model/storyListEntry';
import { StoryArticle } from './StoryArticle';
import { StoryList } from './StoryList';

vi.mock('@/entities/user', () => ({
  useCurrentUserContext: () => ({ currentUser: null }),
}));

const title = '줄거리와 인물관계도';
const story = {
  slug: 'brahms',
  title: '글 제목',
  bookTitle: '책 제목',
  publishedAt: '2026-12-21',
  kind: 'review' as const,
  body: [
    '도입 문단',
    '## ' + title,
    '줄거리 본문',
    '[[인물관계도]]',
    '## 결말과 감상',
    '[[스포주의]]',
    '비밀',
    '[[/스포주의]]',
    '## 책을 덮고 나서',
  ].join('\n\n'),
  mapImage: { src: '/map.webp', width: 320, height: 200, alt: '검수용' },
  mapCards: [],
  characters: [],
};

it('전시 분류가 홈 카드·목록·상세에 표시되고 목록 보기 버튼은 유지된다', () => {
  const exhibition = toStory({
    id: 'test',
    slug: 'exhibition-test',
    title: '전시 글 제목',
    book_id: null,
    book_title: null,
    book_author: null,
    description: '',
    rating: null,
    map_image: null,
    published_at: '2026-12-24T01:00:00Z',
    updated_at: '2026-12-24T01:00:00Z',
    kind: 'exhibition',
    body: '전시 글 본문',
  });
  const home = renderToStaticMarkup(
    <HomeJournal
      username={null}
      demo={false}
      shelf={null}
      stories={[exhibition]}
      events={[]}
      covers={[]}
    />
  );
  expect(home).toContain('전시·공간');
  expect(home).toContain('/blog/exhibition-test');
  const list = renderToStaticMarkup(
    <StoryList stories={[toStoryListEntry(exhibition)]} />
  );
  expect(list).toContain('전시·공간');
  expect(list.match(/<button\b[^>]*aria-pressed=/g)).toHaveLength(2);
  const article = renderToStaticMarkup(
    <StoryArticle story={exhibition} isReview={false} />
  );
  expect(article).toContain('전시·공간');
  expect(article).toContain('전시 글 본문');
  expect(article).not.toContain('독후감');
});

it('목록은 갤러리의 카드 수와 첫 그림만 전달하고 나머지 카드와 공유 원본은 전달하지 않는다', () => {
  const first = {
    src: '/images/stories/first.webp',
    width: 400,
    height: 500,
    alt: '',
  };
  const story = toStory({
    id: 'test',
    slug: 'test',
    title: '테스트',
    book_id: null,
    book_title: null,
    book_author: null,
    description: '',
    rating: null,
    map_image: null,
    map_cards: [first, { ...first, src: '/images/stories/next.webp' }],
    cover_image: {
      ...first,
      src: '/images/stories/cover.webp',
      share: { ...first, src: '/images/stories/share.webp' },
    },
    published_at: '2026-12-24T01:00:00Z',
    updated_at: '2026-12-24T01:00:00Z',
  });
  const entry = toStoryListEntry(story);
  expect(entry.mapCardCount).toBe(2);
  expect(entry.mapCards).toEqual([first]);
  expect(entry.coverImage?.src).toBe('/images/stories/cover.webp');
  expect(JSON.stringify(entry)).not.toMatch(/next\.webp|share\.webp/);
});

it.each([false, true])(
  '브람스는 목차와 본문 제목만 일치하고 관계도·투표·접힌 감상 순서를 유지한다 (preview=%s)',
  (preview) => {
    const html = renderToStaticMarkup(
      <StoryArticle
        story={story}
        isReview
        poll={getStoryPoll('brahms', BRAHMS_POLL)}
        preview={preview}
      />
    );
    expect(html).toMatch(/href="#review"[^>]*>줄거리와 인물관계도<\/a>/);
    expect(html).toMatch(/id="review"[^>]*><h2[^>]*>줄거리와 인물관계도<\/h2>/);
    expect(html.split(title)).toHaveLength(3);
    expect(html).not.toContain('독후감');
    expect(html).toMatch(/<h3[^>]*>결말과 감상<\/h3>/);
    expect(html).toMatch(/<h3[^>]*>책을 덮고 나서<\/h3>/);
    expect(html).not.toMatch(/<details[^>]* open/);
    let previous = -1;
    for (const part of [
      '도입 문단',
      '줄거리 본문',
      'id="character-map"',
      'data-story-poll="brahms"',
      '결말과 감상',
      '<details',
      '비밀',
      '</details>',
      '책을 덮고 나서',
    ]) {
      const position = html.indexOf(part);
      expect(position, part).toBeGreaterThan(previous);
      previous = position;
    }
  }
);

it('다른 책 후기와 책 후기가 아닌 글의 목차·제목 단계를 보존한다', () => {
  const review = renderToStaticMarkup(
    <StoryArticle story={{ ...story, slug: 'another' }} isReview />
  );
  expect(review).toMatch(/href="#review"[^>]*>독후감<\/a>/);
  expect(review).toMatch(/<h2[^>]*>독후감<\/h2>/);
  expect(review).toMatch(/<h3[^>]*>줄거리와 인물관계도<\/h3>/);
  const info = renderToStaticMarkup(
    <StoryArticle story={story} isReview={false} />
  );
  expect(info).toMatch(/href="#review"[^>]*>본문<\/a>/);
  expect(info).toMatch(/<h2[^>]*>줄거리와 인물관계도<\/h2>/);
  expect(info).not.toContain('독후감');
});

it('첫 소제목 외에는 덮어쓰지 않고 편집기에서 다음 제목의 원문 위치를 보존한다', () => {
  const source = story.body.replaceAll('\n', '\r\n');
  const section = storySection(source, title);
  expect(section?.body.indexOf('## 결말')).toBe(source.indexOf('## 결말'));
  expect(section?.body).not.toContain(title);
  for (const first of [
    '## 다른 소제목',
    '[[인물관계도]]',
    '[[스포주의]]',
    '~~~',
    '    ## ' + title,
  ]) {
    const body = first + '\n\n## ' + title;
    expect(storySection(body, title)?.body).toBe(body);
  }
});

it.each([true, false])(
  '첫 제목을 글 종류와 무관하게 지정하고 숨김 시 원문 소제목을 복원한다 (review=%s)',
  (isReview) => {
    const render = (firstHeading: string) =>
      renderToStaticMarkup(
        <StoryArticle story={{ ...story, firstHeading }} isReview={isReview} />
      );
    const html = render('첫 장');
    expect(html).toMatch(/href="#review"[^>]*>첫 장<\/a>/);
    expect(html).toMatch(/id="review"[^>]*><h2[^>]*>첫 장<\/h2>/);
    expect(html).toMatch(/<h3[^>]*>줄거리와 인물관계도<\/h3>/);
    const hidden = render('');
    expect(hidden).toMatch(/href="#review"[^>]*>본문<\/a>/);
    expect(hidden).toMatch(/<h2[^>]*>줄거리와 인물관계도<\/h2>/);
    expect(hidden).not.toContain('<h3');
    expect(render('<첫 장>')).toContain('&lt;첫 장&gt;');
  }
);
