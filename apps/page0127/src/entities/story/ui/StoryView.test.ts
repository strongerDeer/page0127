import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ADMIN_DEVICE_KEY } from '@/shared/lib/analytics/GoogleAnalytics';

import { StoryView } from './StoryView';

// 환경이 node 라 DOM 이 없다 — effect 를 바로 실행해 "요청을 보내는가"만 본다.
vi.mock('react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react')>()),
  useEffect: (effect: () => void) => {
    effect();
  },
}));

const fetchMock = vi.fn(async () => new Response(null, { status: 204 }));

const openStory = (id: string, store: Record<string, string>) => {
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store[key] ?? null,
    setItem: (key: string, value: string) => {
      store[key] = value;
    },
  });
  StoryView({ id, slug: 'mosun' });
};

beforeEach(() => {
  fetchMock.mockClear();
  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal('navigator', {});
  vi.stubGlobal('location', { pathname: '/blog/mosun', search: '' });
  vi.stubGlobal('document', {
    visibilityState: 'visible',
    addEventListener: () => {},
    removeEventListener: () => {},
  });
  vi.stubGlobal('requestAnimationFrame', (run: () => void) => {
    run();
    return 0;
  });
  vi.stubGlobal('cancelAnimationFrame', () => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('StoryView 사이트 조회 전송', () => {
  it('방문자가 글을 열면 조회를 보낸다', async () => {
    openStory('visitor-story', {});

    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
  });

  it('운영자 기기에서는 조회를 보내지 않는다', async () => {
    openStory('admin-story', { [ADMIN_DEVICE_KEY]: '1' });
    await Promise.resolve();

    expect(fetchMock).not.toHaveBeenCalled();
  });
});
