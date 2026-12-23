import { useLayoutEffect, useRef, useState } from 'react';

const MIN_HEIGHT = 32;
const MAX_HEIGHT = 72;
// 손잡이·제목·탭·하단 버튼(약 13rem) 외에 목록을 볼 공간을 남긴다.
const MIN_DRAWER_REM = 23;

export const RoomDrawerHandle = ({
  height,
  onChange,
}: {
  height: number;
  onChange: (height: number) => void;
}) => {
  const handle = useRef<HTMLDivElement>(null);
  const viewportHeight = useRef(0);
  const [minimum, setMinimum] = useState(MIN_HEIGHT);
  const clampHeight = (value: number) =>
    Math.min(MAX_HEIGHT, Math.max(minimum, Math.round(value)));
  useLayoutEffect(() => {
    const room = handle.current?.closest<HTMLElement>('[data-growing-library]');
    const dialog = handle.current?.closest('dialog');
    if (!room || !dialog) return;
    const observer = new ResizeObserver(() => {
      viewportHeight.current = room.clientHeight;
      if (!viewportHeight.current) return;
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
      const inset = parseFloat(getComputedStyle(dialog).paddingBottom);
      const percent = Math.ceil(((MIN_DRAWER_REM * rem + inset) / viewportHeight.current) * 100);
      setMinimum(Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, percent)));
    });
    observer.observe(room);
    return () => observer.disconnect();
  }, []);
  useLayoutEffect(() => {
    if (height < minimum) onChange(minimum);
  }, [height, minimum, onChange]);

  const drag = useRef<{ y: number; height: number; viewport: number } | null>(null);

  return (
    <div
      ref={handle}
      role='slider'
      tabIndex={0}
      aria-label='꾸미기 서랍 높이'
      aria-orientation='vertical'
      aria-valuemin={minimum}
      aria-valuemax={MAX_HEIGHT}
      aria-valuenow={height}
      aria-valuetext={`화면 높이의 ${height}%`}
      className='mx-auto grid h-8 w-24 shrink-0 touch-none cursor-ns-resize place-items-center focus-visible:outline-2 focus-visible:outline-primary lg:hidden'
      onPointerDown={(event) => {
        if (!event.isPrimary || event.button !== 0) return;
        drag.current = {
          y: event.clientY,
          height,
          viewport: viewportHeight.current || window.innerHeight,
        };
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={(event) => {
        if (!drag.current || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
        const { y, height, viewport } = drag.current;
        onChange(clampHeight(height + ((y - event.clientY) / viewport) * 100));
      }}
      onLostPointerCapture={() => { drag.current = null; }}
      onKeyDown={(event) => {
        const keyboardHeight: Record<string, number> = {
          ArrowUp: height + 8,
          ArrowDown: height - 8,
          Home: minimum,
          End: MAX_HEIGHT,
        };
        const next = keyboardHeight[event.key];
        if (next === undefined) return;
        event.preventDefault();
        onChange(clampHeight(next));
      }}
    >
      <span aria-hidden='true' className='h-1 w-9 rounded-full bg-text-subtle/50' />
    </div>
  );
};
