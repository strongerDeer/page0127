'use client';

import { useEffect, useRef, useSyncExternalStore } from 'react';

import { trackEvent } from '@/shared/lib/analytics/trackEvent';
import { useLocalStorage } from '@/shared/lib/hooks/useLocalStorage';

import {
  ensurePageSound,
  isPageSoundReady,
  playPageSound,
  soundForTurn,
  subscribePageSound,
} from '../model/pageSound';
import { paintPaperNoise } from '../model/paperNoise';

import type { BookChapter } from '../model/chapters';

import styles from './HomeBook.module.css';

type HomeBookProps = {
  chapters: BookChapter[];
  /**
   * 서버에서 그린 쪽들 — 표지(CoverPage) · 장(Chapter)… · 뒤표지(BackCover) 순서.
   * 이 컴포넌트는 겹치고 넘기기만 하고 내용은 건드리지 않는다.
   */
  children: React.ReactNode;
};

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const ease = (t: number) =>
  t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

type Pt = [number, number];
type BookTurn = {
  scale: number;
  offset: Pt;
  twin: HTMLElement | null;
};
const dot = (a: Pt, b: Pt) => a[0] * b[0] + a[1] * b[1];

/** 다각형을 직선(점 M, 법선 n)으로 잘라 한쪽만 남긴다 */
const clipHalf = (poly: Pt[], M: Pt, n: Pt, keepNeg: boolean): Pt[] => {
  const out: Pt[] = [];
  const side = (p: Pt) => {
    const v = dot([p[0] - M[0], p[1] - M[1]], n);
    return keepNeg ? -v : v;
  };
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const sa = side(a);
    const sb = side(b);
    if (sa >= 0) out.push(a);
    if (sa >= 0 !== sb >= 0) {
      const t = sa / (sa - sb);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return out;
};

/** 접는 선(M, n)에 대해 점을 뒤집는다 — 말려 올라간 종이 뒷면의 위치 */
const reflect = (p: Pt, M: Pt, n: Pt): Pt => {
  const d = 2 * dot([p[0] - M[0], p[1] - M[1]], n);
  return [p[0] - d * n[0], p[1] - d * n[1]];
};

const isTransparent = (c: string) =>
  !c || c === 'transparent' || /rgba?\(.*,\s*0\)$/.test(c);

const isTyping = (el: EventTarget | null) =>
  el instanceof HTMLElement &&
  (el.isContentEditable ||
    Boolean(el.closest('input, textarea, select, [role="listbox"]')));

/** 스페이스를 눌러 쓰는 것(버튼·링크) 위에선 스페이스로 넘기지 않는다 */
const usesSpace = (el: EventTarget | null) =>
  el instanceof HTMLElement &&
  Boolean(el.closest('button, a, summary, [role="button"], [role="option"]'));

/** 쪽을 복제해 책 속 쪽(표지 안 첫 쪽·덮일 책의 앞면)에 줄여 넣는다 — 확대/축소가 끝나면 진짜 쪽과 딱 겹친다 */
const cloneInto = (
  host: HTMLElement,
  page: HTMLElement,
  W: number,
  H: number,
  scale: number
) => {
  host.querySelector('[data-book-twin]')?.remove();
  const twin = page.cloneNode(true) as HTMLElement;
  twin.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'));
  twin.removeAttribute('id');
  twin.removeAttribute('data-book-page');
  twin.removeAttribute('data-book-current');
  twin.setAttribute('data-book-twin', '');
  twin.setAttribute('aria-hidden', 'true');
  twin.inert = true;
  Object.assign(twin.style, {
    position: 'absolute',
    left: '50%',
    top: '50%',
    width: `${W}px`,
    height: `${H}px`,
    minHeight: '0',
    margin: '0',
    zIndex: 'auto',
    visibility: 'inherit',
    opacity: '',
    clipPath: 'none',
    transform: `translate(-50%, -50%) scale(${1 / scale})`,
    pointerEvents: 'none',
  });
  host.append(twin);
  return twin;
};

/**
 * 홈 "한 권의 책" — 시안 v9 의 뼈대 그대로: 화면에 붙은 무대 하나에 쪽을 겹쳐 두고, 스크롤로 넘긴다
 *
 * 좌표 (H = 무대 높이 = 창 − 헤더 − 하단 탭바, STEP = 쪽 하나 넘기는 스크롤 = 0.8H)
 * - 무대(.stage)는 sticky 라 책 길이(쪽 넘김 수 × STEP) 동안 화면에 붙어 있다.
 * - 진행도 prog = (스크롤 − 시작) / STEP. 정수 k 면 k 번째 쪽이 펼쳐져 있고, k~k+1 사이면 넘기는 중.
 *   - 0→1 : 표지가 열리면서(0~55%) 책으로 다가가(25~100%), 표지 안 첫 쪽(1장 복제본)이 정확히 화면 크기가
 *           되는 순간 그게 곧 1장이다 — 이음매가 없다.
 *   - 가운데 : 쪽 오른쪽 아래 모서리가 말려 넘어간다(clip-path + 캔버스에 뒷면·그림자).
 *   - 마지막 : 마지막 장(복제본)이 화면 가득에서 책 크기로 줄고 뒤집혀 뒤표지가 된다. 버튼이 그 아래 떠오른다.
 * - 쪽마다 스냅 자리가 있어(scroll-snap, mandatory) 한 번 밀면 한 쪽씩 넘어간다.
 *
 * 성능
 * - 스크롤마다 rAF 한 번, 만지는 건 넘기는 쪽 하나의 clip-path·transform 뿐. 캔버스는 넘기는 동안만 그린다.
 * - 쪽 내용은 서버에서 그린 HTML 그대로라 검색엔진·스크린리더가 모두 읽는다.
 * - 동작 줄이기·JS 실패 → data-book 을 켜지 않아 쪽이 평범하게 위아래로 이어진다.
 */
export const HomeBook = ({ chapters, children }: HomeBookProps) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const noiseRef = useRef<HTMLCanvasElement>(null);
  const snapsRef = useRef<HTMLDivElement>(null);
  const toolsRef = useRef<HTMLDivElement>(null);
  const hintRef = useRef<HTMLParagraphElement>(null);
  const edgesRef = useRef<HTMLDivElement>(null);
  const tocRef = useRef<HTMLElement>(null);
  // 넘김 소리 — 기본 켜짐(2026-11-17 HJ). 끈 사람은 브라우저에 기억해 다음에도 꺼 둔다.
  // 브라우저는 사람이 한 번 누르기(탭·클릭·키) 전엔 소리를 막아서, 실제 소리는 책을 조작한 뒤부터 난다.
  // 스크롤 처리(effect 안)에서도 읽게 ref 에 함께 둔다
  const [sound, setSound] = useLocalStorage('page0127:book-sound', true);
  const soundRef = useRef(sound);
  useEffect(() => {
    soundRef.current = sound;
  }, [sound]);

  // 켜 둔 것(사람의 선택)과 실제로 소리를 낼 수 있는지(브라우저 오디오 상태)는 따로 본다.
  // 새로고침 직후엔 켜 둠 + 아직 막힘 = '대기' — 버튼을 채우지 않고 테두리만 보여 준다. 서버 렌더는 막힘으로 시작
  const audioReady = useSyncExternalStore(
    subscribePageSound,
    isPageSoundReady,
    () => false
  );
  const soundWaiting = sound && !audioReady;
  // 누르기 시작한 순간(pointerdown·keydown)에 대기였는지 기억한다.
  // 누르는 동안 오디오 상태가 바뀌어도 처음 누른 의도를 따른다
  const pressedWhileWaitingRef = useRef(false);
  const markPress = () => {
    pressedWhileWaitingRef.current = soundWaiting;
  };

  const toggleSound = () => {
    const wasWaiting = pressedWhileWaitingRef.current || soundWaiting;
    pressedWhileWaitingRef.current = false;
    // 대기 중에 누르면 끄지 않고 깨운다 — 소리를 들으려고 누른 건데 꺼지면 안 된다
    if (wasWaiting) {
      if (ensurePageSound()) playPageSound('turn');
      return;
    }
    if (!sound && !ensurePageSound()) return;
    const on = !sound;
    soundRef.current = on;
    setSound(on);
    trackEvent('home_sound_toggle', { on });
    if (on) playPageSound('turn');
  };

  // 쪽 순서대로의 목차 — 표지 · 장… · 뒤표지
  const entries = [
    { anchor: 'book-cover', label: '', title: '표지', folio: null },
    ...chapters.map((c) => ({ ...c, folio: c.folio as number | null })),
    { anchor: 'book-back', label: '', title: '뒤표지', folio: null },
  ];
  const anchorKey = entries.map((e) => e.anchor).join(' ');

  const warmTocIllustrations = () => {
    // 목차를 열었을 때 먼 장의 표지만 받기 시작하고, 삽화 레이아웃은 그 장을 펼칠 때까지 미룬다.
    const images = stageRef.current?.querySelectorAll<HTMLImageElement>(
      '[data-book-page]:not([data-book-illustrations-ready]) [data-book-illustration] > [aria-hidden="true"] img[loading="lazy"]'
    );
    images?.forEach((image) => {
      image.fetchPriority = 'low';
      image.loading = 'eager';
    });
  };

  useEffect(() => {
    const root = rootRef.current;
    const stage = stageRef.current;
    const cv = canvasRef.current;
    const snapBox = snapsRef.current;
    if (!root || !stage || !cv || !snapBox) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const anchors = anchorKey.split(' ');
    const pages = [
      ...stage.querySelectorAll<HTMLElement>(':scope > [data-book-page]'),
    ];
    const N = pages.length;
    if (N < 3) return;
    const TURNS = N - 1;
    const q = (el: HTMLElement, sel: string) =>
      el.querySelector<HTMLElement>(sel);

    // 표지(첫 쪽)와 뒤표지(마지막 쪽)의 움직이는 부분
    const cover = {
      book: q(pages[0], '[data-cover-book]'),
      lid: q(pages[0], '[data-cover-lid]'),
      leaf: q(pages[0], '[data-cover-leaf]'),
      cta: q(pages[0], '[data-cover-cta]'),
    };
    const back = {
      book: q(pages[TURNS], '[data-back-book]'),
      flip: q(pages[TURNS], '[data-back-flip]'),
      front: q(pages[TURNS], '[data-back-front]'),
      cta: q(pages[TURNS], '[data-back-cta]'),
    };
    const snaps = [...snapBox.children] as HTMLElement[];
    const html = document.documentElement;
    const coarse = matchMedia('(pointer: coarse)').matches;
    const viewport = window.visualViewport;

    let W = 0;
    let H = 0;
    let vh = 0;
    let gnb = 64;
    let STEP = 1;
    let start = 0;
    let bookHeight = 0;
    let drawnAt = 0;
    let drawnProgress = 0;
    let coverTarget: 0 | 1 | null = null;
    let coverTouch: {
      from: 0 | 1;
      x: number;
      y: number;
      turning: boolean;
    } | null = null;
    let lastDrawFrame = 0;
    let raf = 0;
    let coverTurn: BookTurn | null = null;
    let backTurn: BookTurn | null = null;
    let foldContext: CanvasRenderingContext2D | null = null;
    let curlDpr = 1;
    let curlDrawn = false;
    let cancelNoise: (() => void) | undefined;
    let cur = 0;
    let lastCur = -1;
    // GA — 이번 방문에서 가장 깊이 넘긴 쪽. 더 깊이 갈 때만 보낸다(앞뒤로 오가며 같은 쪽을 다시 세지 않게)
    let deepest = 0;
    // 목차·건너뛰기로 뛰는 중이면 지나가는 쪽은 via: 'jump' — 직접 넘긴 것과 가른다
    let jumpTo: number | null = null;
    // 넘김 안내는 1장에서만(표지는 AboutHero 가 버튼 아래에 띄운다). 두 쪽 넘게 넘겨 본 뒤엔 다시 띄우지 않는다
    let turnedEnough = false;
    // 폰에서 검색창에 글을 쓰는 동안은 쪽을 고정한다 — 키보드가 올라오며 브라우저가 스크롤을 옮겨도 넘어가지 않게
    let lock: number | null = null;

    const restOf = (k: number) => start + clamp(k, 0, TURNS) * STEP;

    // 실제로 열고 덮을 때만 책 상자의 배율을 재고 그 안에 들어갈 쪽을 복제한다.
    const prepareTurn = (
      book: HTMLElement,
      host: HTMLElement | null,
      page: HTMLElement
    ): BookTurn => {
      book.style.transform = 'none';
      const rect = book.getBoundingClientRect();
      const stageRect = stage.getBoundingClientRect();
      const scale = Math.max(W / rect.width, H / rect.height);
      return {
        scale,
        offset: [
          W / 2 - (rect.left - stageRect.left + rect.width / 2),
          H / 2 - (rect.top - stageRect.top + rect.height / 2),
        ],
        twin: host ? cloneInto(host, page, W, H, scale) : null,
      };
    };

    const scheduleNoise = () => {
      if (!noiseRef.current || cancelNoise) return;
      const paint = () => {
        cancelNoise = undefined;
        if (noiseRef.current) {
          const dpr = Math.min(2, devicePixelRatio || 1);
          void paintPaperNoise(noiseRef.current, W, H, dpr);
        }
      };
      // 종이 질감은 읽기·넘기기에 필요하지 않으므로 첫 렌더와 겹치지 않게 한다.
      if (typeof window.requestIdleCallback === 'function') {
        const id = window.requestIdleCallback(paint, { timeout: 1500 });
        cancelNoise = () => window.cancelIdleCallback(id);
      } else {
        const id = window.setTimeout(paint, 500);
        cancelNoise = () => window.clearTimeout(id);
      }
    };

    const measure = (keepPage?: number) => {
      vh = innerHeight;
      W = html.clientWidth;
      gnb =
        document.querySelector('header')?.getBoundingClientRect().height ?? 64;
      const bar = document.querySelector<HTMLElement>('[data-bottom-bar]');
      const bottom =
        bar && getComputedStyle(bar).display !== 'none' ? bar.offsetHeight : 0;
      H = vh - gnb - bottom;
      STEP = Math.max(1, Math.round(H * 0.8));
      const run = TURNS * STEP;
      bookHeight = H + run;

      // 뷰포트와 헤더를 먼저 읽고 책 모드·스냅 위치를 한꺼번에 적용한다.
      root.style.setProperty('--book-gnb', `${gnb}px`);
      root.style.setProperty('--book-h', `${H}px`);
      root.style.setProperty('--book-bottom', `${bottom}px`);
      root.style.setProperty('--book-run', `${run}px`);
      if (root.dataset.book !== 'on') root.dataset.book = 'on';
      coverTurn = null;
      backTurn = null;

      // 마지막 스냅은 책 아래(푸터)에 고정한다.
      // 책 뒤 자리가 없으면 뒤표지 아래로 밀어도 다시 뒤표지로 돌아온다.
      const [topSnap, ...pageSnaps] = snaps;
      pageSnaps.forEach((snap, i) => {
        snap.style.top = i === TURNS + 1 ? '100%' : `${i * STEP}px`;
      });

      // 바뀐 책 영역은 한 번만 읽어 첫 스냅과 그리기에 함께 쓴다.
      start = root.getBoundingClientRect().top + scrollY - gnb;
      topSnap.style.top = `${-start}px`;
      topSnap.hidden = start < 2;

      if (keepPage !== undefined && Math.abs(scrollY - restOf(keepPage)) > 1) {
        scrollTo({ top: restOf(keepPage), behavior: 'instant' });
      }
      draw();
      scheduleNoise();
    };

    // 말린 뒷면 = 같은 종이의 뒷면이라 그 쪽 바탕색 그대로. 다크 모드 전환도 따라가게 그때그때 읽는다
    const flapColor = (page: HTMLElement) => {
      const c = getComputedStyle(page).backgroundColor;
      return isTransparent(c) ? getComputedStyle(html).backgroundColor : c;
    };

    const path = (ctx: CanvasRenderingContext2D, poly: Pt[]) => {
      ctx.beginPath();
      poly.forEach((p, i) =>
        i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])
      );
      ctx.closePath();
    };

    // 쪽을 오른쪽 아래 모서리에서 e(0~1)만큼 말아 넘긴다 (시안 v9 과 같은 계산)
    const curl = (page: HTMLElement, e: number) => {
      const Cn: Pt = [W, H];
      const P: Pt = [W - 2 * W * e, H - H * 0.3 * Math.sin(Math.PI * e)];
      const dx = Cn[0] - P[0];
      const dy = Cn[1] - P[1];
      const len = Math.hypot(dx, dy) || 1;
      const n: Pt = [dx / len, dy / len];
      const M: Pt = [(Cn[0] + P[0]) / 2, (Cn[1] + P[1]) / 2];
      const rect: Pt[] = [
        [0, 0],
        [W, 0],
        [W, H],
        [0, H],
      ];
      const front = clipHalf(rect, M, n, true);
      const cut = clipHalf(rect, M, n, false);
      const flap = cut.map((p) => reflect(p, M, n));

      page.style.clipPath =
        front.length > 2
          ? `polygon(${front.map((p) => `${p[0]}px ${p[1]}px`).join(',')})`
          : 'polygon(0 0,0 0,0 0)';

      const ctx = (foldContext ??= cv.getContext('2d'));
      if (!ctx) return;
      const dpr = Math.min(2, devicePixelRatio || 1);
      const width = Math.round(W * dpr);
      const height = Math.round(H * dpr);
      if (
        cv.width !== width ||
        cv.height !== height ||
        cv.style.width !== `${W}px` ||
        cv.style.height !== `${H}px` ||
        curlDpr !== dpr
      ) {
        cv.width = width;
        cv.height = height;
        cv.style.width = `${W}px`;
        cv.style.height = `${H}px`;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        curlDpr = dpr;
      }
      curlDrawn = true;
      // 종이까지 투명해지면 가려졌던 앞면 글자가 넘김 끝에 다시 비친다.
      // 뒷면은 끝까지 불투명하게 두고 그림자와 빛만 줄인다.
      const shading = Math.min(1, (1 - e) * 5);
      // 드러난 다음 쪽 위에 지는 그림자
      ctx.save();
      ctx.globalAlpha = shading;
      path(ctx, cut);
      ctx.clip();
      const sd = Math.min(90, len * 0.45);
      const g1 = ctx.createLinearGradient(
        M[0],
        M[1],
        M[0] + n[0] * sd,
        M[1] + n[1] * sd
      );
      g1.addColorStop(0, 'rgba(10,20,40,.30)');
      g1.addColorStop(1, 'rgba(10,20,40,0)');
      ctx.fillStyle = g1;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
      // 말려 올라간 뒷면
      ctx.save();
      ctx.shadowColor = `rgba(10,20,40,${0.28 * shading})`;
      ctx.shadowBlur = Math.min(28, 6 + len * 0.1);
      ctx.shadowOffsetX = -n[0] * 6;
      ctx.shadowOffsetY = -n[1] * 6;
      path(ctx, flap);
      ctx.fillStyle = flapColor(page);
      ctx.fill();
      ctx.restore();
      // 뒷면의 휘어진 빛
      ctx.save();
      ctx.globalAlpha = shading;
      path(ctx, flap);
      ctx.clip();
      const far = Math.max(1, len / 2);
      const g2 = ctx.createLinearGradient(
        M[0],
        M[1],
        M[0] - n[0] * far,
        M[1] - n[1] * far
      );
      g2.addColorStop(0, 'rgba(10,20,40,.20)');
      g2.addColorStop(0.06, 'rgba(255,255,255,.22)');
      g2.addColorStop(0.4, 'rgba(255,255,255,.04)');
      g2.addColorStop(1, 'rgba(10,20,40,.08)');
      ctx.fillStyle = g2;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    };

    const draw = (frameTime?: number) => {
      if (frameTime === undefined) {
        cancelAnimationFrame(raf);
        coverTarget = null;
      }
      raf = 0;

      // 표지의 마지막 프레임을 그린 다음에야 문서 스크롤을 옮긴다.
      // Safari의 주소창·스냅 처리와 표지의 첫 프레임이 겹치지 않게 한다.
      if (coverTarget !== null && drawnProgress === coverTarget) {
        if (coverTouch?.turning && touchHeld) return;
        const next = coverTarget;
        coverTarget = null;
        scrollTo({ top: restOf(next), behavior: 'instant' });
        if (heightPending) measureAfterScroll();
        return;
      }

      const y = scrollY;
      drawnAt = y;
      const bookTop = start + gnb - y;
      const bookBottom = bookTop + bookHeight;
      // 책 안에서만 스냅한다 — 책이 끝난 뒤(푸터)는 평소처럼 자유롭게 스크롤
      html.style.scrollSnapType = y <= restOf(TURNS) + 2 ? 'y mandatory' : '';

      let target = coverTarget ?? lock ?? clamp((y - start) / STEP, 0, TURNS);
      if (Math.abs(target - Math.round(target)) < 0.004)
        target = Math.round(target);

      let prog = target;
      if (
        frameTime !== undefined &&
        coarse &&
        drawnProgress <= 1 &&
        target <= 1
      ) {
        // Safari가 주소창을 접을 때 스크롤 위치가 몇 프레임씩 몰려 올 수 있다.
        // 표지가 그 위치를 부드럽게 따라가되 최종 스냅 위치는 그대로 쓴다.
        const step = Math.min(frameTime - lastDrawFrame, 24) / 200;
        prog = drawnProgress + clamp(target - drawnProgress, -step, step);
        if (Math.abs(target - prog) > 0.001) requestDraw();
        else prog = target;
      }
      lastDrawFrame = frameTime ?? 0;
      drawnProgress = prog;
      if (coverTarget !== null && prog === coverTarget) requestDraw();
      const k = Math.min(TURNS - 1, Math.floor(prog));
      const t = prog >= TURNS ? 1 : prog - k;
      cur = Math.round(prog);
      const closing = k === TURNS - 1 && t > 0;
      if (curlDrawn && foldContext) {
        foldContext.clearRect(0, 0, cv.width / curlDpr, cv.height / curlDpr);
        curlDrawn = false;
      }

      // 보이는 쪽과 다음 쪽의 삽화는 미리 펼쳐 넘기는 동안 그림이 준비되게 한다.
      pages[k].toggleAttribute('data-book-illustrations-ready', true);
      pages[k + 1].toggleAttribute('data-book-illustrations-ready', true);

      pages.forEach((pg, i) => {
        pg.style.zIndex = String(closing && i === TURNS ? N + 1 : N - i);
        const gone = i < k || (i === k && t >= 1) || (closing && i === k);
        pg.style.visibility = gone ? 'hidden' : '';
        // 아직 드러나지 않은 뒤쪽 쪽(앞 쪽에 완전히 가려짐)은 투명하게 — 보기엔 같지만, 안 그러면
        // 책 모드가 켜지는 순간 가려진 1장 문장까지 "그려진" 것으로 쳐서 LCP 가 늦게 잡힌다.
        // visibility 대신 opacity 라 목차·Tab·화면 낭독기로는 그대로 닿는다
        // 표지가 움직이기 시작할 때 먼저 표지 속 복제본만 그린다.
        // 실제 첫 장은 표지의 불투명한 배경에 가려져 있어 펼침 중간부터 준비해도 된다.
        const behindCover = k === 0 && i === 1 && t < 0.45;
        const behind = behindCover || i > k + 1 || (i === k + 1 && t === 0);
        pg.style.opacity = behind ? '0' : '';
        const curling = i === k && k > 0 && !closing && t > 0.001;
        pg.toggleAttribute('data-book-curling', curling);
        if (!curling) pg.style.clipPath = '';
        pg.toggleAttribute('data-book-current', i === cur);
        // 클릭은 지금 펼친 쪽만 받는다. 쪽은 앞 쪽이 위에 쌓이는 구조(zIndex N - i)라, 다 넘기지 못한
        // 앞 쪽(말린 끝이 몇 px 남은 상태 등)이 보이지 않게 남아 지금 쪽 버튼의 클릭을 가로챌 수 있었다
        // (2026-11-18 CI: 3장 '목표 세우기' 클릭을 2장 '다른 책 찾아보기'가 가로챔 → 다시 누르려 스크롤 → 4장으로 넘어감)
        pg.style.pointerEvents = i === cur ? '' : 'none';
      });

      // 1장 문장: 거의 펼쳤을 때 단어가 차례로 진해진다(표지 속 복제본도 같이)
      const lit = prog > 0.7;
      pages[1].toggleAttribute('data-lit', lit);
      coverTurn?.twin?.toggleAttribute('data-lit', lit);

      // 목차: 책 안에 있을 때만 버튼을 띄우고, 지금 쪽을 표시한다.
      // 책 위에 배너(체험 계정 안내 등)가 보이는 동안은 숨긴다 — 버튼 자리(top)는 머리글 높이
      // 기준이라, 배너가 머리글을 밀어 내린 동안엔 배너 글자 위에 겹쳤다(2026-11-24 모바일 점검).
      // 배너가 없으면 표지에서 바로 보인다.
      toolsRef.current?.toggleAttribute(
        'data-show',
        bookTop <= gnb + 2 && bookTop < vh * 0.5 && bookBottom > vh * 0.5
      );
      // 남은 쪽 두께 — 책 속에 들어온 뒤 남은 장 수 × 3px, 넘길수록 얇아진다(시안 .edges)
      if (edgesRef.current)
        // 좁은 화면은 한 장에 1.5px — 3px 이면 8장이 화면 폭의 5%를 먹는다
        edgesRef.current.style.width = `${prog < 1 ? 0 : (TURNS - prog) * (W < 640 ? 1.5 : 3)}px`;

      if (cur >= 2) turnedEnough = true;
      hintRef.current?.toggleAttribute(
        'data-show',
        // 1장에서는 아직 화면 아래에 책이 남아 있는지만 본다.
        bookBottom > vh * 0.5 && cur === 1 && !turnedEnough
      );
      if (cur !== lastCur) {
        if (cur > deepest) {
          deepest = cur;
          trackEvent('home_page_turn', {
            page: cur,
            total: TURNS,
            via: jumpTo === null ? 'turn' : 'jump',
          });
        }
        if (cur === jumpTo) jumpTo = null;
        if (lastCur >= 0 && soundRef.current)
          playPageSound(soundForTurn(lastCur, cur, TURNS));
        lastCur = cur;
        tocRef.current
          ?.querySelectorAll('a')
          .forEach((a, i) =>
            a.setAttribute('aria-current', i === cur ? 'page' : 'false')
          );
      }

      // 표지: 열리면서 책 속으로 들어간다
      if (k === 0 && cover.book && cover.lid) {
        const accessoryOpacity = 1 - ease(seg(t, 0, 0.15));
        cover.book.style.setProperty(
          '--cover-accessory-opacity',
          String(accessoryOpacity)
        );
        cover.book.toggleAttribute(
          'data-cover-accessories-hidden',
          accessoryOpacity === 0
        );
        const open = ease(seg(t, 0, 0.55));
        const zoom = ease(seg(t, 0.25, 1));
        if (t > 0) {
          const { scale, offset } = (coverTurn ??= prepareTurn(
            cover.book,
            cover.leaf,
            pages[1]
          ));
          const s = 1 + (scale - 1) * zoom;
          cover.book.style.transform = `translate(${offset[0] * zoom}px, ${offset[1] * zoom}px) scale(${s})`;
        } else {
          cover.book.style.transform = '';
        }
        cover.lid.style.transform = `rotateY(${-178 * open}deg)`;
        if (cover.cta) {
          const fade = seg(t, 0.05, 0.3);
          cover.cta.style.opacity = String(1 - fade);
          cover.cta.style.visibility = fade >= 1 ? 'hidden' : '';
        }
        return;
      }

      // 마지막: 마지막 장이 줄어들며 책이 되고, 뒤집혀 뒤표지가 보인다
      if (closing && back.book && back.flip) {
        const { scale, offset } = (backTurn ??= prepareTurn(
          back.book,
          back.front,
          pages[TURNS - 1]
        ));
        const z = ease(seg(t, 0, 0.55));
        const fl = ease(seg(t, 0.4, 1));
        const s = scale + (1 - scale) * z;
        back.book.style.transform = `translate(${offset[0] * (1 - z)}px, ${offset[1] * (1 - z)}px) scale(${s})`;
        back.flip.style.transform = `perspective(1600px) rotateY(${180 * fl}deg)`;
        if (back.cta) {
          const show = seg(t, 0.7, 1);
          back.cta.style.opacity = String(show);
          back.cta.style.visibility = show <= 0 ? 'hidden' : '';
        }
        return;
      }

      if (t > 0.001) curl(pages[k], ease(t));
    };

    const requestDraw = () => {
      if (!raf) raf = requestAnimationFrame(draw);
    };

    const onScroll = () => {
      requestDraw();
      if (heightPending) measureAfterScroll();
    };

    const turnCover = (next: 0 | 1) => {
      coverTarget = next;
      requestDraw();
    };

    const cancelCoverTurn = () => {
      if (coverTarget === null) return;
      coverTarget = null;
      requestDraw();
      if (heightPending) measureAfterScroll();
    };

    const jump = (k: number, smooth: boolean) => {
      cancelCoverTurn();
      lock = null;
      scrollTo({ top: restOf(k), behavior: smooth ? 'smooth' : 'instant' });
      if (!smooth) draw();
    };

    let coverWheelDistance = 0;
    let coverWheelTimer = 0;
    const coverWheelThreshold = 60;

    // 아이폰 미러링에서는 트랙패드 제스처가 wheel로 온다. 표지에서 위로 미는 동작은
    // 한 번만 첫 장으로 옮기고, 주소창과 브라우저 관성에 넘김 프레임을 맡기지 않는다.
    const onCoverWheel = (event: WheelEvent) => {
      if (event.ctrlKey || event.metaKey) return;

      if (event.deltaY < -Math.abs(event.deltaX)) cancelCoverTurn();
      if (event.deltaY <= Math.abs(event.deltaX)) return;

      if (!coverWheelTimer && coverTarget === null) {
        if (
          !event.cancelable ||
          Math.abs(scrollY - restOf(0)) > 2 ||
          !(event.target instanceof Node) ||
          !pages[0].contains(event.target)
        )
          return;
      }

      if (event.cancelable) event.preventDefault();
      clearTimeout(coverWheelTimer);
      coverWheelTimer = window.setTimeout(() => {
        coverWheelDistance = 0;
        coverWheelTimer = 0;
      }, 160);

      if (coverWheelDistance >= coverWheelThreshold) return;
      const deltaUnit =
        event.deltaMode === WheelEvent.DOM_DELTA_LINE
          ? 16
          : event.deltaMode === WheelEvent.DOM_DELTA_PAGE
            ? H
            : 1;
      coverWheelDistance += event.deltaY * deltaUnit;
      // 여러 입력이 이어지는 스와이프에서는 표지가 움직이기 전에 첫 장을 준비할 수 있다.
      if (coverWheelDistance >= 20 && cover.book && !coverTurn) {
        coverTurn = prepareTurn(cover.book, cover.leaf, pages[1]);
      }
      if (coverWheelDistance >= coverWheelThreshold) turnCover(1);
    };

    const indexOfHash = (hash: string) => anchors.indexOf(hash.slice(1));

    // 덮여 있는(또는 이미 넘긴) 쪽 안으로 키보드 포커스가 들어가면 그 쪽을 펼친다 — 탭으로 다음 쪽에 넘어가기.
    // 지금 보이는 쪽(넘기는 중이면 앞뒤 두 쪽)이면 그대로 둔다(누르던 클릭이 엉뚱한 곳에 떨어지지 않게)
    const onFocusIn = (e: FocusEvent) => {
      const el = e.target as HTMLElement | null;
      if (!el) return;
      const k = pages.findIndex((p) => p.contains(el));
      if (k < 0) return;
      const prog = clamp((scrollY - start) / STEP, 0, TURNS);
      const visible =
        k === cur || k === Math.floor(prog) || k === Math.ceil(prog);
      if (!visible) jump(k, false);
      if (coarse && isTyping(el)) lock = k;
    };

    const onFocusOut = (e: FocusEvent) => {
      if (lock === null || !isTyping(e.target)) return;
      const k = lock;
      lock = null;
      // 키보드가 내려가며 옮겨진 스크롤을 그 쪽 자리로 되돌린다
      requestAnimationFrame(() => jump(k, false));
    };

    // 홈의 다른 기능(당근·메뉴 등)을 여는 동안 오디오를 시작하지 않는다.
    // 터치는 pointerup과 touchend가 함께 오므로 손을 뗄 때 한 번만 처리한다.
    const unlockSound = () => {
      if (soundRef.current && !isPageSoundReady()) ensurePageSound();
    };
    const onBookPointerUp = (event: PointerEvent) => {
      // 마우스로 책을 누른 뒤 휠로 넘기는 경우. 링크와 도구는 각자 처리한다.
      if (
        event.pointerType === 'touch' ||
        !(event.target instanceof Element) ||
        event.target.closest(
          'a, button, input, textarea, select, summary, [role="button"]'
        )
      )
        return;
      unlockSound();
    };

    // 쪽 이동 링크(쪽번호·접힌 귀·목차·첫 화면 버튼)는 앵커 그대로도 맞는 자리에 가지만, 부드럽게 넘기려고 가로챈다
    const onClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('a[data-book-restart]')) {
        e.preventDefault();
        unlockSound();
        jump(0, true);
        history.replaceState(null, '', location.pathname + location.search);
        return;
      }
      const a = target?.closest<HTMLAnchorElement>('a[href^="#book-"]');
      if (!a) return;
      const href = a.getAttribute('href') ?? '';
      const k = indexOfHash(href);
      if (k < 0) return;
      e.preventDefault();
      unlockSound();
      trackEvent('home_book_jump', {
        to: k,
        from: a.closest('#book-toc')
          ? 'toc'
          : href === '#book-back'
            ? 'skip'
            : 'link',
      });
      jumpTo = k;
      tocRef.current?.hidePopover?.();
      jump(k, true);
      history.replaceState(null, '', href);
    };

    const onHash = () => {
      const k = indexOfHash(location.hash);
      if (k >= 0) jump(k, false);
    };

    // 방향키·PageUp/Down·스페이스로 한 쪽씩. 글을 쓰는 중이거나 책 밖이면 건드리지 않는다
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.target instanceof Element && e.target.closest('[role="dialog"]'))
        return;
      const fwd = ['ArrowRight', 'ArrowDown', 'PageDown', ' '].includes(e.key);
      const bwd = ['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key);
      if (!fwd && !bwd) return;
      if (e.key === ' ' && (e.shiftKey || usesSpace(e.target))) return;
      if (isTyping(e.target)) return;
      if (scrollY < start - 2 || scrollY > restOf(TURNS) + 2) return;
      if ((fwd && cur >= TURNS) || (bwd && cur <= 0)) return;
      e.preventDefault();
      unlockSound();
      jump(cur + (fwd ? 1 : -1), true);
    };

    let mraf = 0;
    let disposed = false;
    let heightPending = false;
    let fontsPending = false;
    let touchHeld = false;
    let settleTimer = 0;

    // 모바일 주소창이 움직일 때마다 배율·스냅·첫 쪽 복제본을 다시 만들지 않는다.
    // 손을 떼고 관성 스크롤이 멈춘 뒤 같은 쪽에 새 높이를 적용한다.
    const measureAfterScroll = () => {
      clearTimeout(settleTimer);
      if (touchHeld || coverTarget !== null) return;
      const lastScrollY = scrollY;
      const lastInnerHeight = innerHeight;
      settleTimer = window.setTimeout(() => {
        if (disposed) return;
        const y = scrollY;
        // Safari가 주소창과 함께 스크롤을 옮길 때 scroll 이벤트가 나중에 올 수 있다.
        if (y !== lastScrollY || innerHeight !== lastInnerHeight) {
          if (y !== drawnAt) requestDraw();
          measureAfterScroll();
          return;
        }
        heightPending = false;
        if (innerHeight === vh && !fontsPending) return;
        fontsPending = false;
        const keepPage =
          lock === null && y >= start - 2 && y <= restOf(TURNS) + 2
            ? Math.round((y - start) / STEP)
            : undefined;
        measure(keepPage);
      }, 160);
    };

    let bookTouchY: number | null = null;
    const onTouch = (event: TouchEvent) => {
      if (event.type === 'touchstart') {
        bookTouchY =
          event.touches.length === 1 &&
          event.target instanceof Node &&
          stage.contains(event.target)
            ? scrollY
            : null;
      } else if (event.type === 'touchend' && bookTouchY !== null) {
        // 표지는 직접 넘기며, 안쪽 장은 브라우저 스크롤로 넘어간다.
        if (coverTouch?.turning || Math.abs(scrollY - bookTouchY) >= 24)
          unlockSound();
        bookTouchY = null;
      } else {
        bookTouchY = null;
      }
      touchHeld = event.touches.length > 0;
      if (event.touches.length > 1 || event.type === 'touchcancel') {
        if (coverTouch?.turning) cancelCoverTurn();
        coverTouch = null;
      } else if (!touchHeld) {
        coverTouch = null;
        if (coverTarget !== null) requestDraw();
      }
      if (heightPending) measureAfterScroll();
    };

    const onCoverTouchStart = (event: TouchEvent) => {
      if (
        event.touches.length !== 1 ||
        coverTarget !== null ||
        (cur !== 0 && cur !== 1) ||
        pages[cur] !== event.currentTarget ||
        Math.abs(scrollY - restOf(cur)) > 12 ||
        (viewport && viewport.scale > 1.01)
      )
        return;

      const page = pages[cur];
      // 좁은 표지와 읽는 중인 첫 장 안쪽의 스크롤을 그대로 둔다.
      if (
        (cur === 0 && page.scrollHeight > page.clientHeight + 1) ||
        (cur === 1 && page.scrollTop > 1)
      )
        return;

      const { screenX, screenY } = event.touches[0];
      coverTouch = { from: cur, x: screenX, y: screenY, turning: false };
    };

    const onCoverTouchMove = (event: TouchEvent) => {
      if (!coverTouch || event.touches.length !== 1) return;
      if (coverTouch.turning) {
        if (event.cancelable) event.preventDefault();
        return;
      }

      // 주소창이 움직여도 손가락의 실제 화면 좌표를 기준으로 삼는다.
      const { screenX, screenY } = event.touches[0];
      const sideways = Math.abs(screenX - coverTouch.x);
      const vertical = screenY - coverTouch.y;
      const distance = coverTouch.from === 0 ? -vertical : vertical;
      if (distance <= sideways) {
        if (Math.max(sideways, Math.abs(vertical)) >= 8) coverTouch = null;
        return;
      }

      // 표지를 열 때와 닫을 때 모두 주소창과 관성 스크롤보다 먼저 넘김을 처리한다.
      if (distance < 3 || !event.cancelable) return;
      event.preventDefault();
      if (distance < 24) return;
      coverTouch.turning = true;
      turnCover(coverTouch.from === 0 ? 1 : 0);
    };

    const remeasure = () => {
      if (disposed || mraf) return;
      mraf = requestAnimationFrame(() => {
        mraf = 0;
        const widthChanged = html.clientWidth !== W;
        const heightChanged = innerHeight !== vh;
        if (
          coarse &&
          !widthChanged &&
          lock === null &&
          // 글꼴이 막 준비돼도 스크롤로 예약한 첫 프레임을 measure → draw()로
          // 취소하지 않는다. 주소창 높이 변경과 같이 넘김이 끝난 뒤 다시 잰다.
          (heightChanged ||
            heightPending ||
            coverTarget !== null ||
            (fontsPending && (raf !== 0 || scrollY !== drawnAt)))
        ) {
          heightPending = true;
          measureAfterScroll();
          return;
        }
        if (!widthChanged && !heightChanged && !fontsPending) return;
        clearTimeout(settleTimer);
        heightPending = false;
        fontsPending = false;
        measure();
      });
    };
    const onViewportResize = () => {
      if (coarse && scrollY !== drawnAt) requestDraw();
      remeasure();
    };
    const ro = new ResizeObserver(remeasure);
    ro.observe(stage);

    measure();
    // 쪽 앵커로 바로 들어온 경우(공유 링크·새로고침): 브라우저는 책 모드가 켜지기 전 평평한 배치 기준으로
    // 스크롤해 뒀으니, 겹친 책 기준의 그 쪽 자리로 다시 맞춘다
    onHash();
    document.fonts?.ready.then(() => {
      fontsPending = true;
      remeasure();
    });
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', onViewportResize);
    const coverPages = pages.slice(0, 2);
    if (coarse) {
      viewport?.addEventListener('resize', onViewportResize);
      root.addEventListener('wheel', onCoverWheel, { passive: false });
      coverPages.forEach((page) => {
        page.addEventListener('touchstart', onCoverTouchStart, {
          passive: true,
        });
        page.addEventListener('touchmove', onCoverTouchMove, {
          passive: false,
        });
      });
      addEventListener('touchstart', onTouch, { passive: true });
      addEventListener('touchend', onTouch, { passive: true });
      addEventListener('touchcancel', onTouch, { passive: true });
    }
    addEventListener('keydown', onKey);
    addEventListener('hashchange', onHash);
    // 첫 화면 버튼·목차(popover 는 최상위 층)도 받으려고 문서에서 받는다
    document.addEventListener('click', onClick);
    stage.addEventListener('pointerup', onBookPointerUp);
    root.addEventListener('focusin', onFocusIn);
    root.addEventListener('focusout', onFocusOut);

    return () => {
      disposed = true;
      cancelNoise?.();
      clearTimeout(settleTimer);
      clearTimeout(coverWheelTimer);
      cancelAnimationFrame(raf);
      cancelAnimationFrame(mraf);
      ro.disconnect();
      removeEventListener('scroll', onScroll);
      removeEventListener('resize', onViewportResize);
      viewport?.removeEventListener('resize', onViewportResize);
      root.removeEventListener('wheel', onCoverWheel);
      coverPages.forEach((page) => {
        page.removeEventListener('touchstart', onCoverTouchStart);
        page.removeEventListener('touchmove', onCoverTouchMove);
      });
      removeEventListener('touchstart', onTouch);
      removeEventListener('touchend', onTouch);
      removeEventListener('touchcancel', onTouch);
      removeEventListener('keydown', onKey);
      removeEventListener('hashchange', onHash);
      document.removeEventListener('click', onClick);
      stage.removeEventListener('pointerup', onBookPointerUp);
      root.removeEventListener('focusin', onFocusIn);
      root.removeEventListener('focusout', onFocusOut);
      html.style.scrollSnapType = '';
      delete root.dataset.book;
      root.querySelectorAll('[data-book-twin]').forEach((el) => el.remove());
      cover.book?.style.removeProperty('--cover-accessory-opacity');
      cover.book?.removeAttribute('data-cover-accessories-hidden');
      [
        cover.book,
        cover.lid,
        cover.cta,
        back.book,
        back.flip,
        back.cta,
        ...pages,
      ].forEach((el) => {
        if (!el) return;
        el.style.transform = '';
        el.style.opacity = '';
        el.style.visibility = '';
        el.style.clipPath = '';
        el.style.zIndex = '';
        el.removeAttribute('data-book-current');
        el.removeAttribute('data-book-illustrations-ready');
        el.removeAttribute('data-book-curling');
        el.removeAttribute('data-lit');
      });
    };
  }, [anchorKey]);

  return (
    <div ref={rootRef} className={styles.book}>
      {/* 스크롤 스냅 자리 — [0] 문서 맨 위, 쪽마다 하나, 마지막은 책 뒤(푸터) (위치는 JS) */}
      <div ref={snapsRef} aria-hidden='true'>
        {['top', ...entries.map((e) => e.anchor), 'after'].map((key) => (
          <div key={key} className={styles.snap} />
        ))}
      </div>

      <div ref={stageRef} className={styles.stage}>
        {children}
        {/* 말린 종이 뒷면·그림자 — 넘기는 동안만 그린다 */}
        <canvas ref={canvasRef} aria-hidden='true' className={styles.canvas} />
        {/* 종이 노이즈 — 캔버스라 LCP 후보가 아니다(model/paperNoise) */}
        <canvas ref={noiseRef} aria-hidden='true' className={styles.noise} />
        {/* 오른쪽 가장자리에 겹겹이 보이는 남은 쪽 */}
        <div ref={edgesRef} aria-hidden='true' className={styles.edges} />
      </div>

      {/* 무대가 붙어 있는 동안 스크롤할 길이(쪽 넘김 수 × STEP) */}
      <div aria-hidden='true' className={styles.run} />

      {/* 넘김 안내 — 1장에서만. 마우스·키보드면 스크롤·방향키, 터치면 밀기를 알려 준다 */}
      <p ref={hintRef} aria-hidden='true' className={styles.hint}>
        <span className={styles.hintArrow} />
        <span className={styles.hintFine}>
          스크롤하거나 <kbd>←</kbd> <kbd>→</kbd> 키로 넘겨요
        </span>
        <span className={styles.hintTouch}>위로 밀면 다음 쪽으로 넘어가요</span>
      </p>

      {/* 책 도구(오른쪽 아래, 좁은 화면은 머리글 줄 오른쪽) — 책 안에 있을 때만 뜬다. 목차는 popover 라 여닫기에 JS 가 필요 없다 */}
      <div ref={toolsRef} className={styles.tools}>
        <button
          type='button'
          aria-pressed={sound && audioReady}
          aria-label={
            soundWaiting
              ? '넘김 소리 켜기 — 한 번 눌러야 소리가 나요'
              : sound
                ? '넘김 소리 끄기'
                : '넘김 소리 켜기'
          }
          title={soundWaiting ? '한 번 눌러야 소리가 나요' : undefined}
          data-waiting={soundWaiting || undefined}
          onPointerDown={markPress}
          onKeyDown={markPress}
          onClick={toggleSound}
          className={styles.tool}
        >
          <svg
            aria-hidden='true'
            viewBox='0 0 16 16'
            fill='none'
            stroke='currentColor'
            strokeWidth='1.6'
            className={styles.toolIcon}
          >
            <path d='M2 6h3l4-3v10l-4-3H2z' />
            {soundWaiting ? (
              // 대기 — 소리 물결을 점선으로
              <path d='M11.5 5.5a3.5 3.5 0 0 1 0 5' strokeDasharray='1.6 1.6' />
            ) : sound ? (
              <path d='M11.5 5.5a3.5 3.5 0 0 1 0 5' />
            ) : (
              <path d='M11.5 6l3 4m0-4l-3 4' />
            )}
          </svg>
          <span className={styles.toolText}>소리</span>
        </button>
        <button type='button' popoverTarget='book-toc' className={styles.tool}>
          <svg
            aria-hidden='true'
            viewBox='0 0 16 16'
            fill='none'
            stroke='currentColor'
            strokeWidth='1.6'
            strokeLinecap='round'
            className={styles.toolIcon}
          >
            <path d='M3 4h10M3 8h10M3 12h6' />
          </svg>
          <span className={styles.toolText}>목차</span>
        </button>
        {/* 다시 온 사람·회원은 넘기지 않고 바로 뒤표지(가입·내 서재 버튼)로 */}
        <a href='#book-back' className={styles.tool}>
          <svg
            aria-hidden='true'
            viewBox='0 0 16 16'
            fill='none'
            stroke='currentColor'
            strokeWidth='1.6'
            strokeLinecap='round'
            strokeLinejoin='round'
            className={styles.toolIcon}
          >
            <path d='M3 3.5l5 4.5-5 4.5M8 3.5l5 4.5-5 4.5' />
          </svg>
          <span className={styles.toolText}>건너뛰기</span>
        </a>
      </div>
      <nav
        ref={tocRef}
        id='book-toc'
        popover='auto'
        onBeforeToggle={(event) => {
          if (event.newState === 'open') warmTocIllustrations();
        }}
        aria-label='목차'
        className={styles.toc}
      >
        <p className={styles.tocTitle}>목차</p>
        <ol>
          {entries.map((c) => (
            <li key={c.anchor}>
              <a href={`#${c.anchor}`}>
                <span className={styles.tocLabel}>{c.label}</span>
                <span className={styles.tocName}>{c.title}</span>
                <span aria-hidden='true' className={styles.tocNo}>
                  {c.folio}
                </span>
              </a>
            </li>
          ))}
        </ol>
      </nav>
    </div>
  );
};
