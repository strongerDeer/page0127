import { expect, it } from 'vitest';

import { BRAHMS_POLL, getStoryPoll } from './model';
import { withStoryPoll } from './withStoryPoll';

const story = {
  body: `## 줄거리

관계도 앞 공개 줄거리입니다.

[[인물관계도]]

## 투표 · 시몽 vs 로제

**내가 폴이라면, 누구에게 더 마음이 갈까요?**

- **시몽** · 마음을 솔직하게 표현하는 사람
- **로제** · 오래 함께한 익숙한 사람

[[스포주의]]

## 결말과 감상

비공개 검수용 결말입니다.

[[/스포주의]]

## 책을 덮고 나서

검수용 마지막 문단입니다.`,
  mapImage: { src: '/map.webp', width: 720, height: 840, alt: '인물관계도' },
  mapCards: [],
};
const poll = getStoryPoll('brahms', BRAHMS_POLL);

it.each(['\n', '\r\n'])(
  '관계도와 접힌 감상 사이의 임시 투표만 제거하고 원고를 보존한다 (%j)',
  (newline) => {
    const source = { ...story, body: story.body.replaceAll('\n', newline) };
    const result = withStoryPoll(source, poll);
    expect(result.body).toBe(
      source.body.replace(/## 투표[\s\S]*?(?=\[\[스포주의\]\])/, '')
    );
    expect(source.body).toContain('## 투표');
    expect(withStoryPoll(result, poll)).toBe(result);
  }
);

it('다른 글·관계도 누락·수정한 안내와 코드 예시는 그대로 남긴다', () => {
  for (const slug of ['mosun', 'honmono', 'christmas-carol', 'other']) {
    expect(withStoryPoll(story, getStoryPoll(slug))).toBe(story);
  }
  for (const input of [
    { ...story, mapImage: null },
    { ...story, body: story.body.replace('## 투표', '## 나의 투표') },
    { ...story, body: '~~~\n' + story.body + '\n~~~' },
    {
      ...story,
      body: story.body.replace('[[스포주의]]', '[[스포주의]] 다른 글'),
    },
  ])
    expect(withStoryPoll(input, poll)).toBe(input);
});
