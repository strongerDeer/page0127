import { storyPath } from './paths';

import type { StorySummary } from './types';

/**
 * 책 이야기 RSS 2.0 피드(/rss.xml) 만들기 — 순수 함수라 테스트에서 바로 부른다.
 *
 * 왜 RSS 인가(HJ 2026-11-29 A안): 네이버 서치어드바이저는 sitemap 과 따로 RSS 를 제출받아
 * 새 글을 빨리 가져간다. 책 이야기는 어드민 저장 즉시 공개되므로(배포 없음),
 * 피드에 바로 보이면 수집 요청을 손으로 넣지 않아도 된다.
 *
 * 본문 전체가 아니라 소개(description)만 넣는다 — 검색엔진이 원문 페이지로 와서 읽게 하고,
 * 마크다운·차트 블록을 HTML 로 바꾸는 일을 피드에서 다시 하지 않기 위해서다.
 */
export const RSS_TITLE = '책 이야기 | page0127.';
export const RSS_DESCRIPTION =
  'page0127.의 책 이야기 — 독후감과 인물관계도, 숫자로 보는 독서 통계를 모았어요.';

/** XML 특수문자 이스케이프 — 제목·소개에 &, < 가 들어가도 피드가 깨지지 않게 */
export const escapeXml = (value: string) =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');

/** ISO → RFC 822 날짜 (RSS 2.0 규칙). 잘못된 값이면 null */
const toRfc822 = (iso: string) => {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date.toUTCString();
};

const buildItem = (story: StorySummary, siteUrl: string) => {
  const link = `${siteUrl}${storyPath(story.slug)}`;
  const pubDate = toRfc822(story.publishedAt);
  const lines = [
    '<item>',
    `<title>${escapeXml(story.title)}</title>`,
    `<link>${escapeXml(link)}</link>`,
    `<guid isPermaLink="true">${escapeXml(link)}</guid>`,
    `<description>${escapeXml(story.description)}</description>`,
    // 책 한 권 글이면 책 제목을 분류로 — 책 없는 독서 이야기는 비워 둔다
    story.bookTitle && `<category>${escapeXml(story.bookTitle)}</category>`,
    pubDate && `<pubDate>${pubDate}</pubDate>`,
    '</item>',
  ];
  return lines.filter(Boolean).join('');
};

/** stories 는 최신순(getPublishedStories 순서 그대로) */
export const buildStoriesRss = (stories: StorySummary[], siteUrl: string) => {
  const blogUrl = `${siteUrl}/blog`;
  const lastBuild = stories[0] && toRfc822(stories[0].updatedAt);
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    '<channel>',
    `<title>${escapeXml(RSS_TITLE)}</title>`,
    `<link>${escapeXml(blogUrl)}</link>`,
    `<description>${escapeXml(RSS_DESCRIPTION)}</description>`,
    '<language>ko</language>',
    `<atom:link href="${escapeXml(`${siteUrl}/rss.xml`)}" rel="self" type="application/rss+xml"/>`,
    lastBuild ? `<lastBuildDate>${lastBuild}</lastBuildDate>` : '',
    ...stories.map((story) => buildItem(story, siteUrl)),
    '</channel>',
    '</rss>',
  ]
    .filter(Boolean)
    .join('\n');
};
