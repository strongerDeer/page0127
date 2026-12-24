'use client';
import { useEffect } from 'react';

import { isAdminDevice } from '@/shared/lib/analytics/MarkAdminDevice';

import { storyPath } from '../model/paths';

const WINDOW_MS = 30 * 60 * 1000;
const storageKey = 'story-views-v1';
type Receipt = { id: string; until: number; sent: boolean };
const memory = new Map<string, Receipt>();

function recent(story: string) {
  const now = Date.now();
  try {
    const stored = JSON.parse(
      localStorage.getItem(storageKey) ?? '{}'
    ) as Record<string, Receipt>;
    for (const [key, r] of Object.entries(stored))
      if (
        r?.until > now &&
        r.until <= now + WINDOW_MS &&
        typeof r.id === 'string'
      )
        memory.set(key, r);
  } catch {
    /* 저장이 차단된 경우 현재 탭의 메모리만 사용한다. */
  }
  for (const [key, r] of memory) if (r.until <= now) memory.delete(key);
  return memory.get(story);
}
function save(story: string, r: Receipt) {
  memory.set(story, r);
  try {
    localStorage.setItem(
      storageKey,
      JSON.stringify(Object.fromEntries(memory))
    );
  } catch {
    /* 메모리 유지 */
  }
}

function reserve(story: string) {
  const prev = recent(story);
  if (prev?.sent) return;
  const r = prev ?? {
    id: crypto.randomUUID(),
    until: Date.now() + WINDOW_MS,
    sent: false,
  };
  save(story, r);
  return r;
}

async function send(story: string) {
  // 동시에 열린 두 탭이 같은 키를 얻도록 예약 구간만 직렬화한다.
  const r = navigator.locks
    ? await navigator.locks
        .request(storageKey, () => reserve(story))
        .catch(() => reserve(story))
    : reserve(story);
  if (!r) return;
  for (let i = 0; i < 2; i++) {
    try {
      const response = await fetch('/api/stories/' + story + '/views', {
        method: 'POST',
        headers: { 'x-story-view': r.id },
        keepalive: true,
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
      });
      if (response.ok) {
        if (recent(story)?.id === r.id) save(story, { ...r, sent: true });
        return;
      }
      if (response.status < 500) return;
    } catch {
      /* 같은 키로 한 번 더 시도한다. */
    }
    if (i === 0) await new Promise((resolve) => setTimeout(resolve, 900));
  }
}

// 공개 본문에서만 마운트한다. 서버 렌더·링크 프리페치·숨은 탭·운영자 기기에서는 세지 않는다.
// 운영자 판별은 GA·네이버·Clarity 와 같은 localStorage 표시를 쓴다. 조회 요청은 익명(쿠키 없음)이라
// 서버는 누가 보냈는지 모르고, 글 페이지는 정적(ISR)이라 렌더에서 세션을 읽을 수도 없다.
export const StoryView = ({ id, slug }: { id: string; slug: string }) => {
  useEffect(() => {
    let frame = 0;
    function visible() {
      cancelAnimationFrame(frame);
      if (document.visibilityState !== 'visible') return;
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => {
          if (
            document.visibilityState !== 'visible' ||
            location.pathname.replace(/\/$/, '') !== storyPath(slug) ||
            new URLSearchParams(location.search).has('preview')
          )
            return;
          document.removeEventListener('visibilitychange', visible);
          if (isAdminDevice()) return;
          void send(id).catch(() => {});
        });
      });
    }
    document.addEventListener('visibilitychange', visible);
    visible();
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange', visible);
    };
  }, [id, slug]);
  return null;
};
