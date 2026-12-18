import { useRef } from 'react';

const MIN_HEIGHT = 32;
const MAX_HEIGHT = 72;
const clampHeight = (height: number) =>
  Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, Math.round(height)));

export const RoomDrawerHandle = ({
  height,
  onChange,
}: {
  height: number;
  onChange: (height: number) => void;
}) => {
  const drag = useRef<{ y: number; height: number; viewport: number } | null>(null);

  return (
    <div
      role='slider'
      tabIndex={0}
      aria-label='꾸미기 서랍 높이'
      aria-orientation='vertical'
      aria-valuemin={MIN_HEIGHT}
      aria-valuemax={MAX_HEIGHT}
      aria-valuenow={height}
      aria-valuetext={`화면 높이의 ${height}%`}
      className='mx-auto grid h-8 w-24 shrink-0 touch-none cursor-ns-resize place-items-center focus-visible:outline-2 focus-visible:outline-primary lg:hidden'
      onPointerDown={(event) => {
        if (!event.isPrimary || event.button !== 0) return;
        drag.current = {
          y: event.clientY,
          height,
          viewport: window.innerHeight,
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
          Home: MIN_HEIGHT,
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
