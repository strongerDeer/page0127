import { type RefObject, useLayoutEffect, useRef, useState } from 'react';

import { LocateFixed } from 'lucide-react';

const HINT_TIME = 4200;
const HINT_WIDTH = 280;
const MAP_SELECTOR = '[data-taste="travel-map"][data-taste-action]';

type HintPosition = { left: number; top: number };

export const MapArrivalHint = ({
  roomId,
  frame,
  onOpen,
}: {
  roomId: string;
  frame: RefObject<HTMLDivElement | null>;
  onOpen: (opener: SVGGElement) => void;
}) => {
  const mapRef = useRef<SVGGElement | null>(null);
  const [position, setPosition] = useState<HintPosition>();
  const [dismissed, setDismissed] = useState(false);

  useLayoutEffect(() => {
    if (dismissed) return;
    const viewport = frame.current;
    const map = viewport?.querySelector<SVGGElement>(MAP_SELECTOR);
    if (!viewport || !map) return;
    const key = `growing-library-map-introduced:${roomId}`;
    try {
      if (localStorage.getItem(key)) return;
    } catch {
      // The placement can still introduce the map when storage is unavailable.
    }
    mapRef.current = map;

    const bounds = viewport.getBoundingClientRect();
    const art = map.getBoundingClientRect();
    const left =
      art.left < bounds.left + 12 || art.right > bounds.right - 12
        ? (art.left + art.right - bounds.left - bounds.right) / 2
        : 0;
    const top =
      art.top < bounds.top + 82 || art.bottom > bounds.bottom - 78
        ? (art.top + art.bottom - bounds.top - bounds.bottom) / 2
        : 0;
    if (left || top) viewport.scrollBy({ left, top, behavior: 'instant' });

    const updateHint = () => {
      const bounds = viewport.getBoundingClientRect();
      const art = map.getBoundingClientRect();
      const width = Math.min(HINT_WIDTH, bounds.width - 24);
      if (
        art.right <= bounds.left ||
        art.left >= bounds.right ||
        art.bottom <= bounds.top ||
        art.top >= bounds.bottom
      ) {
        setPosition(undefined);
        return;
      }
      setPosition({
        left:
          Math.min(
            Math.max((art.left + art.right) / 2 - width / 2, bounds.left + 12),
            bounds.right - width - 12
          ) - bounds.left,
        top: Math.min(
          Math.max(art.bottom - bounds.top + 8, 52),
          bounds.height - 64
        ),
      });
    };
    updateHint();
    viewport.addEventListener('scroll', updateHint, { passive: true });
    const observer = new ResizeObserver(updateHint);
    observer.observe(viewport);
    // Wait for the hint to be painted before remembering it, including in Strict Mode.
    const remember = requestAnimationFrame(() => {
      try {
        localStorage.setItem(key, '1');
      } catch {
        // This browser may block storage.
      }
    });
    const glow = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ? undefined
      : map.animate(
          [
            { filter: 'none' },
            { filter: 'drop-shadow(0 0 2px #ffdc8c)' },
            { filter: 'none' },
          ],
          { duration: 1350, easing: 'ease-in-out' }
        );
    const timer = window.setTimeout(() => setDismissed(true), HINT_TIME);

    return () => {
      viewport.removeEventListener('scroll', updateHint);
      observer.disconnect();
      cancelAnimationFrame(remember);
      glow?.cancel();
      window.clearTimeout(timer);
    };
  }, [dismissed, frame, roomId]);

  if (dismissed || !position) return null;

  return (
    <div className='pointer-events-none absolute inset-0 z-20'>
      <button
        type='button'
        data-map-arrival-hint
        className='pointer-events-auto absolute flex min-h-11 w-[min(280px,calc(100%_-_24px))] cursor-pointer items-center gap-2.5 rounded-xl border border-white/80 bg-[#fffbf2] px-3 py-1.5 text-left text-[#233752] shadow-md focus-visible:outline-2 focus-visible:outline-offset-2'
        style={position}
        onClick={() => {
          if (!mapRef.current) return;
          onOpen(mapRef.current);
          setDismissed(true);
        }}
      >
        <LocateFixed size={16} className='shrink-0' aria-hidden='true' />
        <span className='leading-tight'>
          <span role='status' className='block text-[13px] font-semibold'>
            여행책 세 권으로 세계지도가 생겼어요
          </span>
          <span className='mt-0.5 block text-xs'>지도를 눌러 책 보기</span>
        </span>
      </button>
    </div>
  );
};
