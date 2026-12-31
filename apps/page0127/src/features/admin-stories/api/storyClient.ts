import type { StoryInput } from '../model/storyForm';
import type { StoryActionResult } from './storyActions';
import type { StoryKind } from '@/entities/story';

// 오래 열어 놓은 편집기에서도 배포마다 바뀌는 Server Action ID에 의존하지 않는다(PAGE0127-3T).
const ENDPOINT = '/api/admin/stories';

type Failure = { ok: false; message: string };

async function send<K extends 'id' | 'url'>(
  url: string,
  init: RequestInit,
  key: K
): Promise<({ ok: true } & Record<K, string>) | Failure> {
  try {
    const response = await fetch(url, {
      ...init,
      headers: { 'x-story-editor': '1', ...init.headers },
    });
    if (response.status === 404) {
      return {
        ok: false,
        message: '새 탭에서 관리자 로그인을 확인한 뒤 다시 시도해 주세요.',
      };
    }
    if (response.ok || response.status === 400) {
      const result = await response.json();
      if (response.ok && result?.ok === true && typeof result[key] === 'string')
        return result;
      if (result?.ok === false && typeof result.message === 'string')
        return result;
    }
  } catch {
    // 응답만 끊겼을 수 있으므로 쓰기를 자동으로 반복하지 않는다.
  }
  return {
    ok: false,
    message:
      '처리 결과를 확인하지 못했어요. 새 탭에서 글 목록을 확인해 주세요.',
  };
}

export const saveStory = (input: StoryInput): Promise<StoryActionResult> =>
  send(
    ENDPOINT,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(input),
    },
    'id'
  );

export const changeStoryKind = (
  id: string,
  previousKind: StoryKind,
  kind: StoryKind
): Promise<StoryActionResult> =>
  send(
    ENDPOINT,
    {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id, previousKind, kind }),
    },
    'id'
  );

export const deleteStory = (id: string): Promise<StoryActionResult> =>
  send(`${ENDPOINT}?id=${encodeURIComponent(id)}`, { method: 'DELETE' }, 'id');

export const uploadStoryImage = (form: FormData) =>
  send(ENDPOINT, { method: 'PUT', body: form }, 'url');
