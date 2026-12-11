import { type RefObject, useEffect, useState } from 'react';

import type { ShelfBook } from '../model/shelfLayout';

const MOVE_MS = 440;
const HIGHLIGHT_MS = 2200;
type Point = { left: number; top: number };
type Highlight = {
  book: ShelfBook;
  style: Point & { width: number; height: number };
};

export const ShelfBookFocus = ({
  book,
  frame,
  art,
  onMissing,
}: {
  book: ShelfBook;
  frame: RefObject<HTMLDivElement | null>;
  art: RefObject<HTMLDivElement | null>;
  onMissing: (id: string) => void;
}) => {
  const [highlight, setHighlight] = useState<Highlight>();

  useEffect(() => {
    const viewport = frame.current;
    const room = art.current;
    if (!viewport || !room) return;
    const slot = room.querySelector<SVGGElement>(
      `[data-shelf] [data-book-id="${CSS.escape(book.id)}"]`
    );
    if (!slot) {
      onMissing(book.id);
      return;
    }

    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    let animation: number;
    let timeout: number;
    const stop = () => {
      cancelAnimationFrame(animation);
      window.clearTimeout(timeout);
      setHighlight(undefined);
    };
    const highlightSlot = () => {
      const rect = slot.getBoundingClientRect();
      const artRect = room.getBoundingClientRect();
      setHighlight({
        book,
        style: {
          left: rect.left - artRect.left - 2,
          top: rect.top - artRect.top - 2,
          width: rect.width + 4,
          height: rect.height + 4,
        },
      });
      timeout = window.setTimeout(() => setHighlight(undefined), HIGHLIGHT_MS);
    };

    // Measure after the dialog closes and the room switches from fit to its panning view.
    animation = requestAnimationFrame(() => {
      const startLeft = viewport.scrollLeft;
      const startTop = viewport.scrollTop;
      const bounds = viewport.getBoundingClientRect();
      const rect = slot.getBoundingClientRect();
      const left = Math.min(
        viewport.scrollWidth - viewport.clientWidth,
        Math.max(
          0,
          startLeft +
            rect.left +
            rect.width / 2 -
            bounds.left -
            bounds.width / 2
        )
      );
      const top = Math.min(
        viewport.scrollHeight - viewport.clientHeight,
        Math.max(
          0,
          startTop + rect.top + rect.height / 2 - bounds.top - bounds.height / 2
        )
      );

      if (reducedMotion || Math.hypot(left - startLeft, top - startTop) < 2) {
        viewport.scrollTo({ left, top, behavior: 'instant' });
        highlightSlot();
        return;
      }

      const start = performance.now();
      const move = (now: number) => {
        const elapsed = Math.min(1, (now - start) / MOVE_MS);
        const progress = 1 - (1 - elapsed) ** 3;
        viewport.scrollTo({
          left: startLeft + (left - startLeft) * progress,
          top: startTop + (top - startTop) * progress,
          behavior: 'instant',
        });
        if (elapsed < 1) {
          animation = requestAnimationFrame(move);
        } else {
          highlightSlot();
        }
      };
      animation = requestAnimationFrame(move);
    });
    viewport.addEventListener('pointerdown', stop);
    viewport.addEventListener('wheel', stop, { passive: true });
    viewport.addEventListener('keydown', stop);
    window.addEventListener('resize', stop);

    return () => {
      cancelAnimationFrame(animation);
      window.clearTimeout(timeout);
      viewport.removeEventListener('pointerdown', stop);
      viewport.removeEventListener('wheel', stop);
      viewport.removeEventListener('keydown', stop);
      window.removeEventListener('resize', stop);
    };
  }, [art, book, frame, onMissing]);

  const found = highlight?.book === book ? highlight : undefined;
  return (
    <>
      <span className='sr-only' role='status'>
        {found ? `${book.title} 책이 꽂힌 위치를 표시했어요.` : ''}
      </span>
      {found && (
        <span
          aria-hidden='true'
          data-shelf-book-highlight={book.id}
          className='pointer-events-none absolute rounded-sm border-2 border-[#ffe6a6] shadow-[0_0_0_1px_#614626,0_0_10px_#ffd173] motion-safe:animate-[shelf-book-spot_2.2s_ease-in-out_forwards]'
          style={found.style}
        />
      )}
      <style>{`
        @keyframes shelf-book-spot {
          0%, 85% { opacity: 1; }
          100% { opacity: 0; }
        }
      `}</style>
    </>
  );
};
