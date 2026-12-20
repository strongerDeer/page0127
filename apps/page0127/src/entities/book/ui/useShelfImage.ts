'use client';

import { useEffect, useRef, useState } from 'react';

import { useNearViewport } from '@/shared/lib/hooks/useNearViewport';

import { allowedSource, smallShelfCover } from '../model/shelfImageSource';
import {
  coverPixels,
  spinePixels,
  validCover,
  validSpine,
} from '../model/shelfPixels';

import type { SpineProfile } from '../model/spinePresentation';

type Kind = 'cover' | 'spine';
type Result = string | SpineProfile | null;

function inspect(src: string, kind: Kind): Promise<Result> {
  return new Promise((resolve) => {
    const img = new Image();
    const finish = (result: Result) => {
      clearTimeout(timer);
      img.onload = img.onerror = null;
      resolve(result);
    };
    const timer = setTimeout(() => {
      finish(null);
      img.removeAttribute('src');
    }, 15000);
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    img.fetchPriority = 'low';
    img.onerror = () => finish(null);
    img.onload = () => {
      try {
        const width = img.naturalWidth,
          height = img.naturalHeight;
        if (!(kind === 'cover' ? validCover : validSpine)({ width, height }))
          return finish(null);
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return finish(null);
        ctx.fillStyle = 'white';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0);
        const pixels = {
          width,
          height,
          data: ctx.getImageData(0, 0, width, height).data,
          channels: 4 as const,
        };
        finish(kind === 'cover' ? coverPixels(pixels) : spinePixels(pixels));
      } catch {
        finish(null);
      }
    };
    img.src = src;
  });
}

// 같은 사진의 회독·여러 선반은 진행 중인 분석도 공유한다. 실패는 다음 진입 때 재시도한다.
const cache = new Map<string, Promise<Result>>();
// 빠르게 스크롤할 때도 표지·책등 분석이 본문 요청을 밀어내지 않게 한다.
const queue: Array<() => void> = [];
let activeCount = 0;
async function schedule(src: string, kind: Kind) {
  if (activeCount >= 4)
    await new Promise<void>((resolve) => queue.push(resolve));
  else activeCount++;
  try {
    return await inspect(src, kind);
  } finally {
    const next = queue.shift();
    if (next) next();
    else activeCount--;
  }
}

export function analyzeShelfImage(src: string, kind: Kind): Promise<Result> {
  if (!allowedSource(src)) return Promise.resolve(null);
  const key = kind + src;
  const cached = cache.get(key);
  if (cached) return cached;
  const pending = schedule(src, kind)
    .catch(() => null)
    .then((result) => {
      if (!result && cache.get(key) === pending) cache.delete(key);
      return result;
    });
  if (cache.size >= 512) cache.delete(cache.keys().next().value!);
  cache.set(key, pending);
  return pending;
}

export function useShelfImage<T extends Element>(
  kind: Kind,
  source?: string | null,
  fallback?: string | null
) {
  const src = kind === 'cover' ? smallShelfCover(source) : source;
  const ref = useRef<T>(null);
  const near = useNearViewport(ref, { enabled: !!src });
  const [done, setDone] = useState<{ key: string; value: Result }>();
  const key = JSON.stringify([kind, src, fallback]);
  useEffect(() => {
    if (!near || !src) return;
    let active = true;
    async function load(url: string) {
      let value = await analyzeShelfImage(url, kind);
      if (active && !value && fallback && fallback !== url)
        value = await analyzeShelfImage(fallback, kind);
      if (active && value) setDone({ key, value });
    }
    void load(src);
    return () => {
      active = false;
    };
  }, [key, kind, src, fallback, near]);
  return { ref, result: done?.key === key ? done.value : null };
}
