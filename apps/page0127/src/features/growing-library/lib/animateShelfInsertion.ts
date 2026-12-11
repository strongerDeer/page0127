import type { ShelfBook } from '../model/shelfLayout';

const COVER_DURATION = 1150;
const COVER_LOAD_TIME = 750;
const SHELF_GLOW_DURATION = 480;

/** Preview the cover in the viewport, then reveal the book in its shelf slot. */
export const animateShelfInsertion = (
  frame: HTMLDivElement,
  target: SVGGElement,
  book: ShelfBook,
  onFinish: () => void
) => {
  const cover = new Image();
  const scrollLeft = frame.scrollLeft;
  const scrollTop = frame.scrollTop;
  const opacity = target.style.opacity;
  const glow = target.parentElement?.querySelector('[data-shelf-landing-glow]');
  const contact = target.querySelector('[data-book-shelf-contact]');
  let reveal: Animation | undefined;
  let flight: Animation | undefined;
  let shelfLight: Animation | undefined;
  let ended = false;

  const showPlacedBook = () => {
    cover.remove();
    flight?.cancel();
    reveal?.cancel();
    target.style.opacity = opacity;
    contact?.setAttribute('opacity', '1');
  };
  const cleanup = () => {
    ended = true;
    window.clearTimeout(loadDeadline);
    frame.removeEventListener('scroll', onScroll);
    window.removeEventListener('resize', finish);
    shelfLight?.cancel();
    showPlacedBook();
  };
  const finish = () => {
    if (ended) return;
    cleanup();
    onFinish();
  };
  const lightShelf = () => {
    if (ended) return;
    showPlacedBook();
    if (!glow) {
      finish();
      return;
    }
    shelfLight = glow.animate(
      [{ opacity: 0 }, { opacity: 0.48, offset: 0.22 }, { opacity: 0 }],
      { duration: SHELF_GLOW_DURATION, easing: 'ease-out' }
    );
    shelfLight.onfinish = finish;
  };
  const onScroll = () => {
    if (frame.scrollLeft !== scrollLeft || frame.scrollTop !== scrollTop) {
      finish();
    }
  };
  const showWithoutCover = () => {
    if (ended || reveal) return;
    reveal = target.animate(
      [{ opacity: 0, translate: '0 -10px' }, { opacity: 1, translate: 'none' }],
      { duration: 320, easing: 'ease-out', fill: 'both' }
    );
    reveal.onfinish = lightShelf;
  };
  const loadDeadline = window.setTimeout(showWithoutCover, COVER_LOAD_TIME);

  target.style.opacity = '0';
  contact?.setAttribute('opacity', '0');
  frame.addEventListener('scroll', onScroll);
  window.addEventListener('resize', finish);

  const playCover = () => {
    if (ended || reveal) return;
    window.clearTimeout(loadDeadline);
    const viewport = frame.getBoundingClientRect();
    const destination = target.getBoundingClientRect();
    const ratio = cover.naturalWidth / cover.naturalHeight;
    const height = Math.min(
      192,
      viewport.height * 0.3,
      (viewport.width * 0.54) / ratio
    );
    const width = height * ratio;
    const left = viewport.left + (viewport.width - width) / 2;
    const top = viewport.top + (viewport.height - height) * 0.39;
    const scale = destination.height / height;
    const x = destination.left + destination.width / 2 - (left + width / 2);
    const y = destination.top + destination.height / 2 - (top + height / 2);

    cover.alt = '';
    cover.dataset.bookCoverInsertion = book.id;
    Object.assign(cover.style, {
      position: 'fixed',
      pointerEvents: 'none',
      zIndex: '30',
      display: 'block',
      left: `${left}px`,
      top: `${top}px`,
      width: `${width}px`,
      height: `${height}px`,
      boxShadow: '0 3px 10px #1a283d26',
    });
    document.body.append(cover);
    flight = cover.animate(
      [
        { opacity: 0, transform: 'translateY(8px) scale(.94)' },
        { opacity: 1, transform: 'none', offset: 0.15 },
        {
          opacity: 1,
          transform: 'none',
          offset: 0.44,
          easing: 'cubic-bezier(.35,0,.32,1)',
        },
        {
          opacity: 1,
          boxShadow: '0 1px 3px #1a283d1a',
          transform: `translate(${x}px,${y}px) scale(${scale})`,
          offset: 0.88,
        },
        {
          opacity: 0,
          boxShadow: '0 1px 3px #1a283d00',
          transform: `translate(${x}px,${y}px) scale(${destination.width / width},${scale})`,
        },
      ],
      { duration: COVER_DURATION, fill: 'both' }
    );
    reveal = target.animate(
      [{ opacity: 0 }, { opacity: 0, offset: 0.86 }, { opacity: 1 }],
      { duration: COVER_DURATION, fill: 'both' }
    );
    reveal.onfinish = lightShelf;
  };

  const sources = [
    ...new Set([book.detail?.cover, book.detail?.coverFallback]),
  ].filter((src): src is string => Boolean(src));
  const loadCover = async () => {
    for (const source of sources) {
      cover.src = source;
      try {
        await cover.decode();
        playCover();
        return;
      } catch {
        if (ended || reveal) return;
      }
    }
    showWithoutCover();
  };
  void loadCover();
  return cleanup;
};
