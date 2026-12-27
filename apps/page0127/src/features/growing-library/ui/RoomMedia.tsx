import {
  createContext,
  type ReactNode,
  type SVGProps,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';

import type { ShelfSlot } from '../model/shelfLayout';

// 기본값은 원본이다. 라이브 모바일 방에서만 아래 두 가지 최적화를 켠다.
export const RoomMedia = createContext<'original' | 'mobile' | 'zoom'>(
  'original'
);

export const mobileRoomImage = (src: string) => {
  const root = '/images/library-preview/';
  if (!src.startsWith(root)) return src;
  const path = src.slice(root.length);
  let width: number;
  if (path === 'props/rug.webp') width = 828;
  else if (path.startsWith('props/kumquat-')) width = 384;
  else if (
    path.startsWith('backgrounds/repaint/sea-') ||
    /^avatar-layers\/(?:man|woman)-outfit-/.test(path)
  )
    width = 640;
  else return src;
  return `/_next/image?url=${encodeURIComponent(src)}&w=${width}&q=75`;
};

export const RoomImage = ({
  href,
  ...props
}: SVGProps<SVGImageElement> & { href: string }) => {
  const mode = useContext(RoomMedia);
  const [original, setOriginal] = useState<string>();
  const src =
    mode === 'mobile' && original !== href ? mobileRoomImage(href) : href;
  useEffect(() => {
    if (src === href) return;
    // 서버 HTML에서 이미 실패하면 React의 onError보다 앞선다. 같은 URL의
    // 브라우저 캐시를 확인하고, 최적화본이 없을 때만 원본으로 복구한다.
    const check = new Image();
    check.onerror = () => setOriginal(href);
    check.src = src;
    return () => {
      check.onerror = null;
    };
  }, [href, src]);
  return (
    <image
      {...props}
      href={src}
      data-room-original={src !== href ? href : undefined}
      onError={src !== href ? () => setOriginal(href) : undefined}
    />
  );
};

// 두 손가락이 닿는 순간부터 원본을 준비한다. 실제 확대 확정은 기존 제스처에 맡긴다.
export const warmRoomOriginals = (art: Element) => {
  const sources = new Set(
    Array.from(
      art.querySelectorAll<SVGImageElement>('[data-room-original]'),
      (node) => node.dataset.roomOriginal
    )
  );
  for (const src of sources) {
    if (src) new Image().src = src;
  }
};

// 각 선반의 로컬 좌표를 방 좌표로 환산한다. 창 중심(270) 양옆 210까지는
// 서버 렌더 때부터 그려서 휴대폰 첫 화면의 책이 JS를 기다리지 않도록 한다.
export const outsideInitialShelf = (x: number, width: number, offset: number) =>
  x + offset + width < 60 || x + offset > 480;

const observers = new WeakMap<Element, IntersectionObserver>();
const reveal = new WeakMap<Element, () => void>();

function observeShelf(element: SVGRectElement, show: () => void) {
  const frame = element.closest('.gl-room-frame');
  if (!frame || typeof IntersectionObserver === 'undefined') {
    show();
    return;
  }
  let observer = observers.get(frame);
  if (!observer) {
    observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) reveal.get(entry.target)?.();
        }
      },
      { root: frame, rootMargin: '64px' }
    );
    observers.set(frame, observer);
  }
  reveal.set(element, show);
  observer.observe(element);
  return () => {
    observer.unobserve(element);
    reveal.delete(element);
  };
}

export const EdgeBookArt = ({
  slot,
  children,
}: {
  slot: ShelfSlot;
  children: ReactNode;
}) => {
  const mode = useContext(RoomMedia);
  const [seen, setSeen] = useState(false);
  const ref = useRef<SVGRectElement>(null);
  const pending = mode !== 'original' && !seen;
  useEffect(() => {
    if (pending && ref.current)
      return observeShelf(ref.current, () => setSeen(true));
  }, [pending]);

  if (!pending) return children;
  // 좌표와 클릭·책 찾기 영역은 그대로 두고, 이미지와 책등 분석만 미룬다.
  return (
    <rect
      ref={ref}
      data-shelf-book-face=''
      data-room-pending=''
      x={slot.x}
      y={slot.y}
      width={slot.w}
      height={slot.h}
      fill={slot.book.color}
    />
  );
};
