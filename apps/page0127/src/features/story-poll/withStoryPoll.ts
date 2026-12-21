import {
  hasMapMarker,
  MAP_MARKER,
  mapThumb,
  SPOILER_OPEN,
} from '@/entities/story';

import { BRAHMS_POLL, type StoryPollDefinition } from './model';

import type { Story } from '@/entities/story';

// 브람스 초안에 넣어 둔 안내만 공개 화면의 실제 투표로 대체한다.
// 관계도가 없거나 편집자가 내용을 바꾼 경우에는 어떤 문단도 지우지 않는다.
export function withStoryPoll<
  T extends Pick<Story, 'body' | 'mapImage' | 'mapCards'>,
>(story: T, poll: StoryPollDefinition | undefined): T {
  if (poll?.slug !== 'brahms' || !mapThumb(story) || !hasMapMarker(story.body))
    return story;
  const newline = story.body.includes('\r\n') ? '\r\n' : '\n';
  const lines = story.body.split(newline);
  const start = lines.indexOf(MAP_MARKER);
  if (start < 0 || lines.lastIndexOf(MAP_MARKER) !== start) return story;
  const placeholder = [
    MAP_MARKER,
    '',
    '## 투표 · 시몽 vs 로제',
    '',
    `**${BRAHMS_POLL.question}**`,
    '',
    ...BRAHMS_POLL.choices.map(
      ({ label, description }) => `- **${label}** · ${description}`
    ),
    '',
    SPOILER_OPEN,
  ];
  if (!placeholder.every((line, i) => lines[start + i] === line)) return story;
  // 관계도, 빈 줄, 접기 시작 표시는 남긴다.
  lines.splice(start + 2, placeholder.length - 3);
  return { ...story, body: lines.join(newline) };
}
