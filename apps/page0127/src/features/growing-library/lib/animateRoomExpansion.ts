import type { RoomPlan } from '../model/shelfLayout';

const REVEAL_MS = 490;
const MOVE_DELAY_MS = REVEAL_MS + 50;
const MOVE_MS = 470;
const SETTLE_MS = 140;
const TOTAL_MS = MOVE_DELAY_MS + MOVE_MS + SETTLE_MS;
const SVG_NS = 'http://www.w3.org/2000/svg';
const EASE_OUT = 'cubic-bezier(.25,.7,.3,1)';

/** Open the cabinets, move the older books, then hand off to the cover animation. */
export const animateRoomExpansion = ({
  frame,
  art,
  inserting,
  before,
  previousScale,
  onSettled,
  onSkip,
}: {
  frame: HTMLDivElement;
  art: HTMLDivElement;
  inserting: SVGGElement;
  before: RoomPlan;
  previousScale: number;
  onSettled: () => void;
  onSkip: () => void;
}) => {
  const scene = inserting.ownerSVGElement;
  const screen = scene?.getScreenCTM();
  const cabinets = scene?.querySelectorAll<SVGGElement>(
    '[data-wing], [data-layer="top-shelf-extension"]'
  );
  if (!scene || !screen?.a || !cabinets?.length) return;

  const slots = new Map(
    [...before.wall, ...before.upper].flatMap(({ slots }) =>
      slots.map((slot) => [slot.book.id, slot] as const)
    )
  );
  const inverse = screen.inverse();
  const overlay = document.createElementNS(SVG_NS, 'g');
  overlay.setAttribute('aria-hidden', 'true');
  overlay.style.pointerEvents = 'none';
  scene.append(overlay);
  const animations: Animation[] = [];

  for (const cabinet of cabinets) {
    for (const item of cabinet.querySelectorAll<SVGGElement>(
      '[data-book-id]'
    )) {
      const id = item.dataset.bookId;
      const oldSlot = id ? slots.get(id) : undefined;
      const itemScreen = item.getScreenCTM();
      if (!id || !oldSlot || !itemScreen) continue;

      const matrix = inverse.multiply(itemScreen);
      const box = item.getBBox();
      const destination = new DOMPoint(
        box.x + box.width / 2,
        box.y + box.height
      ).matrixTransform(matrix);
      const x = oldSlot.x + oldSlot.w / 2 - destination.x;
      const y = oldSlot.y + oldSlot.h - destination.y;

      const moving = document.createElementNS(SVG_NS, 'g');
      const copy = item.cloneNode(true) as SVGGElement;
      copy.removeAttribute('data-book-id');
      copy.removeAttribute('data-book');
      copy.style.pointerEvents = 'none';
      copy.setAttribute(
        'transform',
        `matrix(${matrix.a} ${matrix.b} ${matrix.c} ${matrix.d} ${matrix.e} ${matrix.f})`
      );
      moving.dataset.movingShelfBook = id;
      moving.append(copy);
      overlay.append(moving);

      animations.push(
        item.animate([{ opacity: 0 }, { opacity: 0 }], {
          duration: TOTAL_MS,
          fill: 'both',
        }),
        moving.animate(
          [
            { transform: `translate(${x}px,${y}px)` },
            {
              transform: `translate(${x * 0.45}px,${y * 0.45 - 6}px)`,
              offset: 0.55,
            },
            { transform: 'none' },
          ],
          {
            delay: MOVE_DELAY_MS,
            duration: MOVE_MS,
            easing: EASE_OUT,
            fill: 'both',
          }
        )
      );
    }
    animations.push(
      cabinet.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: REVEAL_MS,
        easing: EASE_OUT,
        fill: 'both',
      })
    );
  }

  const scale = Math.min(1.8, Math.max(1, previousScale / screen.a));
  animations.push(
    art.animate([{ scale: String(scale) }, { scale: '1' }], {
      duration: REVEAL_MS,
      easing: EASE_OUT,
      fill: 'both',
    }),
    inserting.animate([{ opacity: 0 }, { opacity: 0 }], {
      duration: TOTAL_MS,
      fill: 'both',
    })
  );

  let active = true;
  const cleanup = () => {
    if (!active) return;
    active = false;
    window.clearTimeout(timer);
    frame.removeEventListener('pointerdown', skip);
    frame.removeEventListener('wheel', skip);
    window.removeEventListener('resize', skip);
    for (const animation of animations) animation.cancel();
    overlay.remove();
  };
  const skip = () => {
    cleanup();
    onSkip();
  };
  const timer = window.setTimeout(() => {
    cleanup();
    onSettled();
  }, TOTAL_MS);
  frame.addEventListener('pointerdown', skip);
  frame.addEventListener('wheel', skip, { passive: true });
  window.addEventListener('resize', skip);
  return cleanup;
};
