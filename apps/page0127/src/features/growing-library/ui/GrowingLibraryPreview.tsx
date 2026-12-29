'use client';

import {
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { flushSync } from 'react-dom';

import Link from 'next/link';
import { useRouter } from 'next/navigation';

import {
  Button,
  Popover,
  PopoverContent,
  PopoverTrigger,
  SelectGroup,
  SelectItem,
  SelectLabel,
} from '@repo/ui';
import { isAxiosError } from 'axios';
import {
  ArrowLeft,
  BookOpen,
  Download,
  Heart,
  History,
  Minimize2,
  Minus,
  Plus,
  RotateCcw,
  Settings,
  SlidersHorizontal,
  Target,
} from 'lucide-react';
import { toast } from 'sonner';

import { trackEvent } from '@/shared/lib/analytics/trackEvent';
import { useLocalStorage } from '@/shared/lib/hooks/useLocalStorage';

import { bookApi, type BookCompletionNotes } from '@/entities/book';

import { badgePresentation } from '@/features/badge/model/badgePresentation';
import { BadgeMedal } from '@/features/badge/ui/BadgeMedal';
import { notifyNewBadges } from '@/features/badge/ui/notifyNewBadges';
import { FIRST_BOOK_CELEBRATION } from '@/features/book/lib/savedBookMessage';
import { SentenceDialog } from '@/features/daily-sentence/ui/SentenceModal';
import { ReadingGoalDialog } from '@/features/profile/ui/ReadingGoalDialog';

import { refreshOwnRoomGuestbookAction } from '../api/guestbookActions';
import {
  BACKGROUND_PLACES,
  BACKGROUND_SEASONS,
  type BackgroundPlace,
  type BackgroundSeason,
  backgroundUrl,
  cherryTreeUrl,
  cityWindowPlace,
  COAST_MONSOON_BACKGROUND,
  nextSeason,
  timedBackgroundUrl,
  WINDOW_FRAME,
} from '../config/backgrounds';
import { type AvatarGender, sceneAssets } from '../config/sceneAssets';
import { blueBookcase, walnutBookcase } from '../config/walnutBookcase';
import { animateRoomExpansion } from '../lib/animateRoomExpansion';
import { animateShelfInsertion } from '../lib/animateShelfInsertion';
import { downloadBlob } from '../lib/exportSceneImage';
import { doneDaysIn } from '../model/calendar';
import {
  CAT_APPEARANCES,
  CAT_ENTRY_SPOT,
  CAT_ROAM_SECONDS,
  CAT_ROAMS,
  type CatAppearance,
  catPlacement,
  WINDOW_CAT_SPOT,
} from '../model/catSpot';
import {
  GUESTBOOK_WINDOW_SIZE,
  type GuestbookRoom,
  type GuestNote,
  notesForBoard,
} from '../model/guestbook';
import { initialRoomPanel } from '../model/initialRoomPanel';
import {
  FIRST_RELEASE_ROOM_REWARDS,
  isUnlocked,
  lockedProps,
  nextMilestone,
  roomReward,
  unlockCount,
} from '../model/milestones';
import {
  currentDeskSetup,
  DEFAULT_PROPS,
  DESK_SETUPS,
  IMAC_PART_IDS,
  isPropVisible,
  type PropVisibility,
  toggleProp,
} from '../model/props';
import {
  readRoomAvatarLook,
  type RoomAvatarLook,
} from '../model/roomAvatarLook';
import { roomBadgeReason } from '../model/roomBadge';
import {
  hiddenRoomRewardProps,
  isRoomTasteHidden,
  type RoomDecor,
  roomDecorFor,
} from '../model/roomDecor';
import {
  groupShelfBooksByCategory,
  orderShelfBooksBySeries,
  planRoomWithShelfTastes,
  planWideRoom,
  recentShelfBooks,
  ROOM_SHELF_LIMIT,
} from '../model/roomGrowthLayout';
import {
  authorCollectionFor,
  DEFAULT_ROOM_PERSONALITY,
  ROOM_LOOKS,
  ROOM_PERSONALITY_GROUPS,
  type RoomPersonality,
} from '../model/roomPersonality';
import { canTakeRoomSnapshot, roomSnapshotKey } from '../model/roomSnapshot';
import { DEFAULT_ROOM_STYLE, type RoomStyle } from '../model/roomStyle';
import {
  newYearOf,
  seasonOfMonth,
  seoulMonthDay,
  showChristmasOrnaments,
  WEATHER_LABEL,
  weatherForTime,
  weatherKind,
} from '../model/season';
import { seoulYear } from '../model/shareCard';
import {
  ROOM_STAGES,
  type RoomPlan,
  roomPlan,
  type RoomPlanOptions,
  type ShelfBook,
  widePlan,
} from '../model/shelfLayout';
import { earnedShelfProps, shelfPropReservations } from '../model/shelfPropReservations';
import {
  isShelfTaste,
  isTaste,
  nextTaste,
  TASTE_GENRE,
  TASTE_LABEL,
  TASTE_THRESHOLD,
  tasteEvidenceBooks,
  type TasteEvidenceId,
  type TasteId,
  unlockedTastes,
} from '../model/tasteProps';
import {
  demoYear,
  isOnShelfBy,
  replayHighlights,
  replayMonthBooks,
  replayMonthlyCounts,
  replayReflection,
  TIMELAPSE_FRAMES,
  yearSummary,
} from '../model/timelapse';
import {
  formatClock,
  seoulMinutes,
  TIME_OF_DAY_LABEL,
  timeOfDayAt,
} from '../model/timeOfDay';
import { type DemoBookJson, toDemoShelfBook, toSharedShelfBooks } from '../model/toShelfBook';
import { BookDetailCard } from './BookDetailCard';
import { DeskBookCompletionForm } from './DeskBookCompletionForm';
import {
  DESK_STACK_LABEL,
  DESK_STACK_MAX,
  type DeskStackKind,
  FLOOR_STACK_MAX,
} from './DeskBooks';
import { LazyRoomDecorCatalog } from './LazyRoomDecorCatalog';
import {
  type LibraryRoomIdentity,
  LibraryRoomProfile,
  LibraryRoomWidget,
  RoomBookCover,
  videoSaveHint,
} from './LibraryRoomProfile';
import {
  type AvatarChoice,
  LibraryScene,
  PANORAMA_WIDTH,
  REPLAY_PANORAMA,
  SCENE_HEIGHT,
  SCENE_WIDTH,
} from './LibraryScene';
import { MapArrivalHint } from './MapArrivalHint';
import { RoomAvatarLookControls } from './RoomAvatarLookControls';
import { RoomCloseButton } from './RoomCloseButton';
import { RoomDrawerHandle } from './RoomDrawerHandle';
import { ROOM_FIRST_TAP, type RoomTapFrame } from './roomFirstTap';
import { RoomGrowthPreview } from './RoomGrowthPreview';
import { RoomGuestbook } from './RoomGuestbook';
import { RoomMedia, warmRoomOriginals } from './RoomMedia';
import { observeRoomScriptError } from './roomScriptError';
import { RoomSelect } from './RoomSelect';
import { RoomStylePicker } from './RoomStylePicker';
import { RoomTimePicker } from './RoomTimePicker';
import { RoomYearRecap, RoomYearRecapCard } from './RoomYearRecap';
import { ReplayIntro, ReplayReflection, TimelapseBadge, YearRecap } from './SceneOverlays';
import {
  BOOK_FINDER_LABEL,
  type BookFinderMode,
  ShelfBookFinderList,
} from './ShelfBookFinderList';
import { ShelfBookFocus } from './ShelfBookFocus';
import { TasteEvidenceShelf } from './TasteEvidenceShelf';

import type { RoomReadingData } from '../model/roomReadingData';
import type { ShareCardInfo } from '../model/shareCard';
import type { Badge, BadgeId } from '@/features/badge/model/badges';
import type { CalendarSentenceState } from '@/features/daily-sentence/api/getCalendarSentence';

import './GrowingLibraryPreview.css';

const MAX_ROOM_ZOOM = 4;

// 손을 뗀 뒤의 스크롤 범위와 같은 경계를 미리 적용한다.
const pinchOffset = (point: number, fraction: number, size: number, limit: number) =>
  size < limit
    ? (limit - size) / 2
    : Math.max(limit - size, Math.min(0, point - fraction * size));

const ROOM_SETTINGS_SECTIONS = [
  { id: 'style', label: '스타일' },
  { id: 'avatar', label: '아바타' },
  { id: 'decor', label: '소품' },
] as const;
type RoomSettingsSection = (typeof ROOM_SETTINGS_SECTIONS)[number]['id'];

export type GrowingLibraryPreviewProps = {
  /** 선반에 꽂을 실제 책(먼저 다 읽은 책부터). 공개 범위 규칙은 서버에서 이미 적용됐다 */
  books: ShelfBook[];
  placedBookId?: string;
  exampleBooks?: boolean;
  personalityPreview?: boolean;
  ownerRoom?: { personality: RoomPersonality | null; style: RoomStyle };
  /** 누구 서재인지 — "○○님의 책 12권" */
  ownerName: string;
  /**
   * 서버가 잰 서울 시각(자정부터 분). 첫 화면을 서버 HTML 과 같게 그리려고 받는다 —
   * 브라우저에서 new Date() 로 시작하면 서버와 몇 초~몇 분 어긋나 hydration 경고가 난다.
   */
  initialMinutes: number;
  /** 서버가 정한 지금 계절(서울 날짜) — 첫 화면부터 지금 계절로 */
  initialSeason: BackgroundSeason;
  /** 서버가 정한 새해 기간(서울 12/31~1/7)이면 맞이하는 해, 아니면 null */
  initialNewYear: number | null;
  /** 서버가 정한 장마철 여부(서울 6/20~7/31) */
  /** 서버가 정한 오늘(서울) — 벽걸이 달력 */
  initialDate: { month: number; day: number };
  /** 서재 주인 프로필 사진 — 왼쪽 벽 액자 */
  profilePhoto: string | null;
  /** 방문자 규칙으로 본 경우(주인이 아님) — 가린 비공개 책이 섞여 있다 */
  visitorView: boolean;
  initialMobile?: boolean;
  initialRoomStyle?: RoomStyle;
  windowCity?: ReturnType<typeof cityWindowPlace>;
  roomAvatar?: AvatarGender | null;
  roomAvatarLook?: RoomAvatarLook;
  roomSettings?: Record<Exclude<RoomSettingsSection, 'decor'>, ReactNode>;
  roomDecor?: RoomDecor;
  onHideTaste?: (id: TasteId, onHidden: () => void) => void;
  hidingTaste?: boolean;
  hideTasteError?: { id: TasteId; message: string } | null;
  decorCatalog?: (
    previewGrowth: (style: RoomStyle) => void,
    placedTastes: readonly TasteId[]
  ) => ReactNode;
  openDecorOnLoad?: boolean;
  canPreviewGrowth?: boolean;
  roomSettingsFooter?: ReactNode;
  roomSettingsPending?: boolean;
  onCloseRoomSettings?: () => void;
  guestbook?: GuestbookRoom;
  calendarSentence?: CalendarSentenceState;
  canSetReadingGoal?: boolean;
  canCompleteDeskBook?: boolean;
  deskBadges?: Badge[];
  exportBadges?: Badge[];
  presentation?: {
    username: string | null;
    bio: string | null;
    profileEditHref?: string;
    identity: LibraryRoomIdentity | null;
    visitorName: string | null;
    readingData: RoomReadingData | null;
    settingsIntro?: ReactNode;
    profileHref?: string;
  };
  /** 공유 카드 글자(이름·올해 권수·올해의 책) — 서버가 실제 책으로 계산한다 */
  card: ShareCardInfo;
  /** Public completed readings, scoped before rereads were merged. */
  publicBooks?: ShelfBook[];
  verifyExport?: (ids: string[]) => Promise<boolean>;
  /**
   * 내 방 사진(서재 카드용, HJ 12/24). 주인 방에서만 넘긴다.
   * key: 마지막으로 올린 방의 열쇠 — 지금 방과 같으면 다시 찍지 않는다.
   */
  roomSnapshot?: {
    key: string | null;
    save: (form: FormData) => Promise<{ ok: boolean }>;
  };
  /** 읽는 중(먼저 시작한 책부터)·읽고 싶어요 책 — 책상 위·옆 더미 */
  deskBooks: { reading: ShelfBook[]; wanted: ShelfBook[] };
};

type Source = 'mine' | 'demo';
type ShelfOrder = 'completed' | 'category' | 'series';
type View = 'room' | 'wide';
type RoomExport = 'image' | 'video';

const mobileRoomSnapshot = () => window.matchMedia('(width < 768px)').matches;
const subscribeMobileRoom = (notify: () => void) => {
  const query = window.matchMedia('(width < 768px)');
  query.addEventListener('change', notify);
  return () => query.removeEventListener('change', notify);
};
const DESKTOP_RECORDS = '(min-width: 1024px)';
const DEFAULT_DESKTOP_RECORDS = '(min-width: 1440px)';
const desktopRecordsSnapshot = () => window.matchMedia(DESKTOP_RECORDS).matches;
const defaultRecordsSnapshot = () =>
  window.matchMedia(DEFAULT_DESKTOP_RECORDS).matches;
const WIDE_ROOM_VIEWPORT = '(min-width: 768px) and (min-aspect-ratio: 5/4)';
const wideRoomSnapshot = () => window.matchMedia(WIDE_ROOM_VIEWPORT).matches;
// 브라우저 너비를 알기 전에는 옆 패널을 위한 서재 축소를 적용하지 않는다.
const desktopRecordsServerSnapshot = () => false;
const wideRoomServerSnapshot = () => false;
const subscribeRoomViewport = (listener: () => void) => {
  const records = window.matchMedia(DESKTOP_RECORDS);
  const defaultRecords = window.matchMedia(DEFAULT_DESKTOP_RECORDS);
  const wideRoom = window.matchMedia(WIDE_ROOM_VIEWPORT);
  records.addEventListener('change', listener);
  defaultRecords.addEventListener('change', listener);
  wideRoom.addEventListener('change', listener);
  return () => {
    records.removeEventListener('change', listener);
    defaultRecords.removeEventListener('change', listener);
    wideRoom.removeEventListener('change', listener);
  };
};

const rug = sceneAssets.props.find(({ id }) => id === 'rug')!;
const ROOM_FOCUS_BOTTOM = rug.y + rug.h;
const ROOM_TOOLBAR_CLEARANCE = 56;
const ROOM_FLOOR_CLEARANCE = 16;

const DEMO_URL = '/images/library-preview/demo-books.json';
const SEASON_INTERVAL_MS = 2200;
const VIEWPOINTS = [
  { value: 0, label: '왼쪽 책장' },
  { value: 0.5, label: '창가' },
  { value: 1, label: '오른쪽 책장' },
] as const;

const viewpointAt = (position: number, windowPosition: number) => {
  if (position < windowPosition / 2) return 0;
  if (position > (1 + windowPosition) / 2) return 1;
  return 0.5;
};

/**
 * 자라는 서재 미리보기 — 장면 + 조작 패널.
 *
 * 상태는 전부 이 화면 안(useState)에만 둔다. 설정 저장(배경·소품을 다음 방문에도 유지)은 후속 범위라
 * 새로고침하면 처음으로 돌아간다(HJ, 2026-12-07).
 */
/** 미리보기용 1년치 예시 쪽지 — 돌려보기에서 달마다 쌓이는 모습을 보려고(저장되지 않는다) */
type PreviewGuestNote = GuestNote & { detached?: boolean };
const SAMPLE_NOTES: PreviewGuestNote[] = [
  { id: 's1', name: '지은', text: '새해 첫 책 뭐야?', month: 1 },
  { id: 's2', name: '민수', text: '책장 예쁘다!', month: 3 },
  { id: 's3', name: '하나', text: '이 책 나도 읽었어', month: 5 },
  { id: 's4', name: '도윤', text: '여름에 읽기 좋은 책 추천해 줘', month: 7 },
  { id: 's5', name: '서연', text: '고양이 너무 귀여워', month: 9 },
  { id: 's6', name: '익명', text: '올해도 수고했어요', month: 11 },
]
  .reverse()
  .map((note) => ({ ...note, attached: true }));

const placePreviewNotes = (notes: PreviewGuestNote[]) => {
  const placed = new Set(
    notes
      .filter((note) => !note.detached)
      .slice(0, GUESTBOOK_WINDOW_SIZE)
      .map(({ id }) => id)
  );
  return notes.map((note) => ({ ...note, attached: placed.has(note.id) }));
};

const STARTER_REWARD_LIMIT = 5;

const PREVIEW_PROPS = sceneAssets.props.filter(
  ({ id }) => !IMAC_PART_IDS.some((member) => member === id)
);

export const GrowingLibraryPreview = ({
  books,
  placedBookId,
  exampleBooks = false,
  personalityPreview = false,
  ownerRoom,
  ownerName,
  visitorView,
  initialMobile = false,
  initialRoomStyle,
  windowCity,
  roomAvatar,
  roomAvatarLook,
  roomSettings,
  roomDecor,
  onHideTaste,
  hidingTaste,
  hideTasteError,
  decorCatalog,
  openDecorOnLoad,
  canPreviewGrowth = false,
  roomSettingsFooter,
  roomSettingsPending,
  onCloseRoomSettings,
  guestbook,
  calendarSentence,
  canSetReadingGoal = false,
  canCompleteDeskBook = false,
  deskBadges,
  exportBadges,
  presentation,
  initialMinutes,
  initialSeason,
  initialNewYear,
  initialDate,
  profilePhoto,
  card,
  deskBooks,
  publicBooks,
  verifyExport,
  roomSnapshot,
}: GrowingLibraryPreviewProps) => {
  const router = useRouter();
  const figureRef = useRef<HTMLElement>(null);
  const roomInputRef = useRef<HTMLDivElement>(null);
  const inRoom = Boolean(presentation);
  useEffect(() => {
    if (inRoom) return observeRoomScriptError();
  }, [inRoom]);
  useEffect(() => {
    const pointer = () => roomInputRef.current?.setAttribute('data-room-input', 'pointer');
    const keyboard = (event: KeyboardEvent) => {
      if (!event.altKey && !event.ctrlKey && !event.metaKey && !event.isComposing) {
        roomInputRef.current?.removeAttribute('data-room-input');
      }
    };
    document.addEventListener('pointerdown', pointer, true);
    document.addEventListener('keydown', keyboard, true);
    return () => {
      document.removeEventListener('pointerdown', pointer, true);
      document.removeEventListener('keydown', keyboard, true);
    };
  }, []);
  useEffect(() => {
    if (!placedBookId) return;
    const url = new URL(window.location.href);
    url.searchParams.delete('placedBook', placedBookId);
    url.searchParams.delete('firstBook', placedBookId);
    if (url.href !== window.location.href) {
      window.history.replaceState(window.history.state, '', url);
    }
  }, [placedBookId]);
  // 일반 서재와 관리자 미리보기 모두 서버에서 로그인 사용자와 서재 주인을 비교한다.
  const canUseRecap = !visitorView;
  const [showCard, setShowCard] = useState(false);
  const [readingGoalOpen, setReadingGoalOpen] = useState(false);
  const closeReadingGoal = useCallback(() => setReadingGoalOpen(false), []);
  const refreshReadingGoal = useCallback(() => router.refresh(), [router]);
  const defaultFitRoom = books.length === 0;
  const [fitRoom, setFitRoom] = useState(defaultFitRoom);
  const [roomZoom, setRoomZoom] = useState(1);
  const [cameraReset, setCameraReset] = useState(0);
  const [shelfOrder, setShelfOrder] = useState<ShelfOrder>('completed');
  const [bookFinder, setBookFinder] = useState<BookFinderMode | null>(null);
  const bookFinderOpener = useRef<HTMLButtonElement>(null);
  const viewOptionsTrigger = useRef<HTMLButtonElement>(null);
  const [bookToFind, setBookToFind] = useState<{ book: ShelfBook; mode: BookFinderMode }>();
  const clearBookFocus = useCallback(() => setBookToFind(undefined), []);
  const [growthStyle, setGrowthStyle] = useState<RoomStyle | null>(null);
  const mobileRoom = useSyncExternalStore(
    subscribeMobileRoom,
    mobileRoomSnapshot,
    () => initialMobile
  );
  const desktopRecords = useSyncExternalStore(
    subscribeRoomViewport,
    desktopRecordsSnapshot,
    desktopRecordsServerSnapshot
  );
  const defaultRecords = useSyncExternalStore(
    subscribeRoomViewport,
    defaultRecordsSnapshot,
    desktopRecordsServerSnapshot
  );
  const wideRoomViewport = useSyncExternalStore(
    subscribeRoomViewport,
    wideRoomSnapshot,
    wideRoomServerSnapshot
  );
  const [showDesktopRecords, setShowDesktopRecords] = useState<boolean | null>(
    null
  );
  const profileOpener = useRef<HTMLButtonElement | null>(null);
  const settingsOpener = useRef<HTMLButtonElement | null>(null);
  const initialPanel = initialRoomPanel({
    openDecorOnLoad,
    hasSettings: Boolean(roomSettings),
    visitorView,
    canEditAvatar: Boolean(roomSettings?.avatar),
    roomAvatar,
  });
  const [roomPanel, setRoomPanel] = useState<
    'profile' | 'settings' | 'decor' | 'guestbook' | 'calendar' | 'recap' | null
  >(initialPanel.panel);
  const [roomSettingsSection, setRoomSettingsSection] =
    useState<RoomSettingsSection>(initialPanel.section);
  const [placedTastes, setPlacedTastes] = useState<TasteId[]>([]);
  const trackPlacedTastes = useCallback((next: TasteId[]) => {
    setPlacedTastes((current) =>
      current.length === next.length && current.every((id, index) => id === next[index])
        ? current
        : next
    );
  }, []);
  const [settingsHeight, setSettingsHeight] = useState(72);
  const [recordsReturn, setRecordsReturn] = useState<'profile' | null>(
    null
  );
  const canLeaveGuestbookNote =
    visitorView &&
    Boolean(guestbook ? guestbook.writer : presentation?.visitorName);
  const guestbookLabel = canLeaveGuestbookNote ? '방명록 남기기' : '방명록';
  const [unreadGuestbookCount, setUnreadGuestbookCount] = useState(
    guestbook?.unreadCount ?? 0
  );
  const [pinnedNotes, setPinnedNotes] = useState(
    guestbook?.initial?.window ?? []
  );
  const canSeeGuestbookCount =
    !visitorView &&
    Boolean(guestbook?.canManage) &&
    guestbook?.unreadCount !== undefined;
  useEffect(() => {
    if (!canSeeGuestbookCount || roomPanel === 'guestbook') return;
    let active = true;
    let checking = false;
    const refresh = async () => {
      if (document.hidden || checking) return;
      checking = true;
      try {
        const result = await refreshOwnRoomGuestbookAction();
        if (!active || !result) return;
        if (result.unreadCount !== null)
          setUnreadGuestbookCount(result.unreadCount);
        const { window: notes } = result;
        if (notes)
          setPinnedNotes((previous) =>
            notes.length === previous.length &&
            notes.every(
              (note, index) =>
                note.id === previous[index].id &&
                note.windowSlot === previous[index].windowSlot
            )
              ? previous
              : notes
          );
      } catch {
        // Keep the last known guestbook state until the room can check again.
      } finally {
        checking = false;
      }
    };
    document.addEventListener('visibilitychange', refresh);
    const timer = window.setInterval(refresh, 30_000);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', refresh);
      window.clearInterval(timer);
    };
  }, [canSeeGuestbookCount, roomPanel]);
  const openGuestbook = (fromProfile = false) => {
    setRecordsReturn(fromProfile ? 'profile' : null);
    setRoomPanel('guestbook');
  };
  const [openDeskBadgeId, setOpenDeskBadgeId] = useState<BadgeId | null>(null);
  const openDeskBadge = deskBadges?.find(({ id }) => id === openDeskBadgeId);
  const [yearBookId, setYearBookId] = useState<string | null>(null);
  const [saving, setSaving] = useState<'idle' | 'saving' | 'failed'>('idle');
  const [fileToSave, setFileToSave] = useState<File | null>(null);
  const [sharingFailed, setSharingFailed] = useState(false);
  const saveToPhotos = async () => {
    if (!canUseRecap || !fileToSave) return;
    setSharingFailed(false);
    try {
      await navigator.share({ files: [fileToSave] });
      setFileToSave(null);
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) {
        setSharingFailed(true);
      }
    }
  };
  const [exportKind, setExportKind] = useState<RoomExport | null>(null);
  const exportInProgress = useRef(false);
  const videoPreview = useRef<HTMLCanvasElement>(null);
  const exportSvg = (kind: RoomExport) => {
    const figure = figureRef.current;
    if (figure?.dataset.exportKind !== kind) return null;
    return figure.querySelector<SVGSVGElement>('svg[data-room-style]');
  };
  const [source, setSource] = useState<Source>('mine');
  const canUseDemo = !ownerRoom && !visitorView;
  const [roomPersonality, setRoomPersonality] = useState<RoomPersonality>(
    DEFAULT_ROOM_PERSONALITY
  );
  const [usePersonalityLandscape, setUsePersonalityLandscape] = useState(true);
  const [requestedView, setView] = useState<View>('room');
  const [demoBooks, setDemoBooks] = useState<ShelfBook[] | null>(null);
  const [demoError, setDemoError] = useState(false);
  const [demoStage, setDemoStage] = useState(1);
  const [demoEarlyCount, setDemoEarlyCount] = useState(1);
  const [fillSamples, setFillSamples] = useState(true);
  const [previewAvatar, setAvatar] = useState<AvatarChoice>('woman');
  const firstRelease = Boolean(presentation && !personalityPreview);
  const avatar = roomAvatar ?? (firstRelease ? 'none' : previewAvatar);
  const [previewAvatarLook, setPreviewAvatarLook] = useState(() =>
    readRoomAvatarLook()
  );
  const avatarLook = roomAvatarLook ?? previewAvatarLook;
  const [previewStyle, setPreviewStyle] =
    useState<RoomStyle>(DEFAULT_ROOM_STYLE);
  const roomStyle = ownerRoom?.style ?? initialRoomStyle ?? previewStyle;
  const [props, setProps] = useState(DEFAULT_PROPS);
  /** 기록 따라 소품 열기 — 끄면 모든 소품을 마음대로 켜 볼 수 있다(미리보기용) */
  const [unlockByRecord, setUnlockByRecord] = useState(true);
  const [place, setPlace] = useState<BackgroundPlace>(
    personalityPreview ? ROOM_LOOKS[DEFAULT_ROOM_PERSONALITY].place : 'sea'
  );
  const [season, setSeason] = useState<BackgroundSeason>(initialSeason);
  const [liveDate, setLiveDate] = useState(() => ({
    ...initialDate,
    year: card.year,
    newYear: initialNewYear,
  }));
  const [playing, setPlaying] = useState(false);
  const [followNow, setFollowNow] = useState(!personalityPreview);
  const [roomTime, setRoomTime] = useState<number | null>(null);
  const followRoomCalendar = Boolean(presentation && followNow);
  const [minutes, setMinutes] = useState(
    personalityPreview ? 720 : initialMinutes
  );
  // 시간대마다 정해진 자리와 자세를 번갈아 보여 준다.
  const [catAdopted, setCatAdopted] = useState(false);
  const [catRoam, setCatRoam] = useState(true);
  const focusAfterAdopting = useRef(false);
  const onFloorCatReady = useCallback((node: SVGGElement | null) => {
    if (!node || !focusAfterAdopting.current) return;
    focusAfterAdopting.current = false;
    node.focus();
  }, []);
  const [catAppearance, setCatAppearance] = useState<CatAppearance>('cheese');
  // 새해 창문 글씨 — 새해 기간엔 켜진 채로 시작, 미리보기에선 언제든 켜 볼 수 있다
  const [showNewYear, setShowNewYear] = useState(initialNewYear !== null);
  const [showPhoto, setShowPhoto] = useState(true);
  const [previewPrecipitation, setPreviewPrecipitation] = useState<
    Partial<Record<BackgroundSeason, boolean>>
  >({});
  const [showCalendar, setShowCalendar] = useState(true);
  const [photoStyle, setPhotoStyle] = useState<'frame' | 'cd'>('cd');
  const [roamStep, setRoamStep] = useState(0);
  const [showClock, setShowClock] = useState(true);
  const [showDeskBooks, setShowDeskBooks] = useState(true);
  const [openStack, setOpenStack] = useState<DeskStackKind | null>(null);
  const [selectedBookId, setSelectedBookId] = useState<string | null>(null);
  useLayoutEffect(() => {
    // 서버가 그린 책을 먼저 눌렀다면 현재 서재에서 열 수 있는 책인지 다시 확인한다.
    const frame = figureRef.current?.querySelector<RoomTapFrame>('.gl-room-frame');
    const id = frame?.takeRoomTap?.();
    if (!id || !books.some((book) => book.id === id && !book.is_masked && book.detail)) return;
    setSelectedBookId(id);
  }, [books]);
  const [savingDeskBook, setSavingDeskBook] = useState(false);
  const [deskCompletionError, setDeskCompletionError] = useState('');
  const [completedDeskBookId, setCompletedDeskBookId] = useState<string>();
  const [openTaste, setOpenTaste] = useState<TasteEvidenceId | null>(null);
  const [hideCatPopup, setHideCatPopup] = useLocalStorage(
    'page0127:growing-library:hide-cat-popup',
    false
  );
  const [localCatHeartOnly, setLocalCatHeartOnly] = useState<boolean>();
  const catHeartOnly = localCatHeartOnly ?? hideCatPopup;
  const tasteOpener = useRef<SVGGElement | HTMLButtonElement>(null);
  // 1년 돌려보기 — null 이면 지금 서재, 0~12 면 그해 그달까지의 서재
  // 몇 번째 컷인지(TIMELAPSE_FRAMES) — 컷마다 달·밤 여부·조명 세기가 정해져 있다
  const [timelapseFrame, setTimelapseFrame] = useState<number | null>(null);
  const frame =
    !canUseRecap || timelapseFrame === null ? null : TIMELAPSE_FRAMES[timelapseFrame];
  const timelapseStep = frame?.step ?? null;
  const [timelapsePlaying, setTimelapsePlaying] = useState(false);
  const viewBeforeTimelapse = useRef<View>('room');
  const [recording, setRecording] = useState<'idle' | 'recording' | 'failed'>(
    'idle'
  );
  const [notes, setNotes] = useState<PreviewGuestNote[]>([]);
  const [noteText, setNoteText] = useState('');

  // 지금 시각 따라가기 — 30초마다 다시 잰다(분침이 1분 안에 따라온다)
  useEffect(() => {
    if (!followNow) return;
    const tick = () => {
      const now = new Date();
      setMinutes(seoulMinutes(now));
      if (!followRoomCalendar) return;
      const { month, day } = seoulMonthDay(now);
      const year = seoulYear(now);
      setLiveDate((previous) =>
        previous.month === month &&
        previous.day === day &&
        previous.year === year
          ? previous
          : { day, month, year, newYear: newYearOf(now) }
      );
    };
    tick();
    const timer = setInterval(tick, 30_000);
    return () => clearInterval(timer);
  }, [followNow, followRoomCalendar]);

  // The example books are needed only when the preview settings are opened.
  const [loadDemo, setLoadDemo] = useState(
    roomPanel === 'settings' || roomPanel === 'decor'
  );
  useEffect(() => {
    if (!canUseDemo || !loadDemo) return;
    const controller = new AbortController();
    fetch(DEMO_URL, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(String(response.status));
        return response.json() as Promise<DemoBookJson[]>;
      })
      .then((json) => {
        setDemoBooks(json.map(toDemoShelfBook));
      })
      .catch(() => {
        if (!controller.signal.aborted) setDemoError(true);
      });
    return () => controller.abort();
  }, [canUseDemo, loadDemo]);

  // 계절 재생 — 2.2초마다 다음 계절. 화면을 떠나면 타이머도 멈춘다(cleanup)
  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(
      () => setSeason((current) => nextSeason(current)),
      SEASON_INTERVAL_MS
    );
    return () => clearInterval(timer);
  }, [playing]);

  // 영상 저장과 같은 시간표를 쓰고 마지막 컷에서 멈춘다.
  useEffect(() => {
    if (!timelapsePlaying || timelapseFrame === null) return;
    const last = TIMELAPSE_FRAMES.length - 1;
    const timer = setTimeout(() => {
      const next = timelapseFrame + 1;
      const showNext = () => {
        setTimelapseFrame(next);
        if (next === last) setTimelapsePlaying(false);
      };
      const duration = TIMELAPSE_FRAMES[next].transition;
      if (
        !duration ||
        !document.startViewTransition ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ) {
        showNext();
        return;
      }

      const root = document.documentElement;
      root.classList.add('gl-replay-transition');
      root.style.setProperty('--gl-replay-duration', `${duration}ms`);
      const transition = document.startViewTransition(() => flushSync(showNext));
      const clearTransition = () => {
        root.classList.remove('gl-replay-transition');
        root.style.removeProperty('--gl-replay-duration');
      };
      void transition.finished.then(clearTransition, clearTransition);
    }, TIMELAPSE_FRAMES[timelapseFrame].duration);
    return () => clearTimeout(timer);
  }, [timelapsePlaying, timelapseFrame]);

  const samples = useMemo(() => demoBooks ?? [], [demoBooks]);
  // 돌려볼 책 — 내 책, 또는 데모일 땐 예시 책 1→100권 1년치(HJ 12/8)
  const demoYearBooks = useMemo(
    () => demoYear(samples, card.year),
    [samples, card.year]
  );
  const exportBooks = useMemo(
    () => toSharedShelfBooks(books, publicBooks ?? books),
    [books, publicBooks]
  );
  const videoBookCount = useMemo(
    () => yearSummary(exportBooks, card.year).yearCount,
    [exportBooks, card.year]
  );
  const replaying = timelapseStep !== null;
  const publicScene = Boolean(exportKind) || replaying;
  const roomBooks = publicScene ? exportBooks : books;
  const timelineBooks = source === 'mine' ? roomBooks : demoYearBooks;
  // 돌려보기 중이면 그달 말까지 다 읽은 책으로 소품·통계와 표시 대상을 정한다
  const timelapseBooks = useMemo(
    () =>
      timelapseStep === null
        ? timelineBooks
        : timelineBooks.filter((book) =>
            isOnShelfBy(book.completedOn, card.year, timelapseStep)
          ),
    [timelineBooks, timelapseStep, card.year]
  );
  // 공개 서재와 같은 위치를 끝까지 쓰고, 월별로 보이는 책만 바꾼다.
  const layoutBooks = useMemo(
    () => replaying
      ? timelineBooks.filter((book) => isOnShelfBy(book.completedOn, card.year, 12))
      : timelineBooks,
    [replaying, timelineBooks, card.year]
  );
  const visibleBookIds = useMemo(
    () => replaying ? new Set(timelapseBooks.map(({ id }) => id)) : undefined,
    [replaying, timelapseBooks]
  );
  const order = source === 'mine' ? shelfOrder : 'completed';
  const { books: shelfBooks, dividers: categoryDividers } = useMemo(() => {
    if (source === 'demo' && !replaying) {
      return { books: samples, dividers: undefined };
    }
    const recent = recentShelfBooks(layoutBooks);
    if (order === 'category') return groupShelfBooksByCategory(recent);
    return {
      books: order === 'series' ? orderShelfBooksBySeries(recent) : recent,
      dividers: undefined,
    };
  }, [source, replaying, layoutBooks, samples, order]);
  const deskBookOnShelf =
    completedDeskBookId &&
    shelfBooks.some(({ id }) => id === completedDeskBookId)
      ? completedDeskBookId
      : undefined;
  const [finishedPlacementId, setFinishedPlacementId] = useState<string>();
  const lastFinishedPlacement = useRef<string>(undefined);
  const finishPlacement = useCallback(
    (id: string) => {
      if (lastFinishedPlacement.current === id) return;
      lastFinishedPlacement.current = id;
      setFinishedPlacementId(id);
      setCompletedDeskBookId((current) =>
        current === id ? undefined : current
      );
      void notifyNewBadges(id, router.push);
    },
    [router]
  );
  const pendingPlacementId = deskBookOnShelf ?? placedBookId;
  const insertingBook =
    !exportKind && timelapseStep === null && pendingPlacementId !== finishedPlacementId
      ? shelfBooks.find(({ id }) => id === pendingPlacementId)
      : undefined;
  const insertingBookId = insertingBook?.id;
  useEffect(() => {
    if (
      !exportKind &&
      pendingPlacementId &&
      pendingPlacementId !== finishedPlacementId &&
      !insertingBook &&
      source === 'mine' &&
      timelapseStep === null
    ) {
      finishPlacement(pendingPlacementId);
    }
  }, [
    exportKind,
    pendingPlacementId,
    finishedPlacementId,
    insertingBook,
    source,
    timelapseStep,
    finishPlacement,
  ]);
  // 취향 소품은 상세가 있는 완독 기록에서 계산한다(데모·가린 비공개 책은 제외).
  const tasteBooks = useMemo(
    () =>
      source === 'mine' ? timelapseBooks.filter((book) => book.detail) : [],
    [source, timelapseBooks]
  );
  const tastes = useMemo(
    () => unlockedTastes(tasteBooks).filter(({ id }) => !isRoomTasteHidden(roomDecor, id)),
    [tasteBooks, roomDecor]
  );
  const layoutTastes = useMemo(
    () => source === 'mine'
      ? unlockedTastes(layoutBooks.filter((book) => book.detail))
          .filter(({ id }) => !isRoomTasteHidden(roomDecor, id))
      : [],
    [source, layoutBooks, roomDecor]
  );
  const hiddenRewards = source === 'mine' ? hiddenRoomRewardProps(roomDecor) : {};
  const placedRewards =
    roomDecor && source === 'mine'
      ? roomDecorFor(
          roomDecor,
          timelapseBooks.length,
          firstRelease ? FIRST_RELEASE_ROOM_REWARDS : undefined
        )
      : null;
  const reserveVase = Boolean(
    (roomDecor && source === 'mine' &&
      roomDecorFor(roomDecor, layoutBooks.length, firstRelease ? FIRST_RELEASE_ROOM_REWARDS : undefined).vase) ||
      (!firstRelease &&
        hiddenRewards.vase !== false &&
        props.vase &&
        (!unlockByRecord || isUnlocked('vase', layoutBooks.length)))
  );
  const travelBooks = useMemo(
    () => tasteEvidenceBooks(tasteBooks, 'travel-map'),
    [tasteBooks]
  );
  const hasTravelShelf = travelBooks.length > 0 && !isRoomTasteHidden(roomDecor, 'travel-map');
  const selectedRoomPersonality =
    source === 'mine'
      ? ownerRoom
        ? (ownerRoom.personality ?? undefined)
        : personalityPreview
          ? roomPersonality
          : undefined
      : undefined;
  const activeRoomPersonality = selectedRoomPersonality;
  const roomLook = selectedRoomPersonality
    ? ROOM_LOOKS[selectedRoomPersonality]
    : undefined;
  const personalityLandscape =
    !windowCity && usePersonalityLandscape ? roomLook?.landscape : undefined;
  const scenePlace =
    windowCity ?? (ownerRoom ? (roomLook?.place ?? 'sea') : place);
  const showBookends = activeRoomPersonality === 'all-genres';
  const authorCollection = useMemo(
    () =>
      activeRoomPersonality === 'one-author'
        ? authorCollectionFor(shelfBooks)
        : undefined,
    [activeRoomPersonality, shelfBooks]
  );
  // 지난달까지 꽂혀 있던 책 — 이번 달에 새로 꽂힌 책만 내려오게 한다
  const previousBooks = useMemo(
    () =>
      timelapseStep === null || timelapseStep === 0
        ? null
        : timelineBooks.filter((book) =>
            isOnShelfBy(book.completedOn, card.year, timelapseStep - 1)
          ),
    [timelineBooks, timelapseStep, card.year]
  );
  const freshBookIds = useMemo(() => {
    if (!previousBooks) return undefined;
    const before = new Set(
      previousBooks.map((book) => book.id)
    );
    return new Set(
      timelapseBooks.filter((book) => !before.has(book.id)).map((b) => b.id)
    );
  }, [previousBooks, timelapseBooks]);
  const featuredLifeBookIds = useMemo(
    () =>
      presentation && source === 'mine'
        ? recentShelfBooks(layoutBooks)
            .filter(({ detail }) => detail?.lifeBook)
            .slice(-5)
            .map(({ id }) => id)
        : undefined,
    [presentation, source, layoutBooks]
  );
  const reserveProfileFrame = Boolean(showPhoto && profilePhoto);
  const shelfOptions = useMemo<RoomPlanOptions>(
    () => ({
      reserveTravelMap: layoutTastes.some(({ id }) => id === 'travel-map'),
      reserveDeskCalendar: showCalendar,
      authorCollection: order === 'completed' ? authorCollection : undefined,
      showBookends,
      categoryDividers,
      // 작가·인생책 전용 칸으로 빠져 같은 시리즈가 흩어지지 않게 한다.
      featuredLifeBookIds: order === 'series' ? undefined : featuredLifeBookIds,
      reserveProps: shelfPropReservations(
        layoutTastes
          .filter(({ id }) => !isShelfTaste(id))
          .map(({ id }) => id),
        activeRoomPersonality,
        reserveVase
      ),
    }),
    [
      showCalendar, authorCollection, showBookends, layoutTastes,
      activeRoomPersonality, reserveVase, order, categoryDividers,
      featuredLifeBookIds,
    ]
  );
  const shelfTastes = useMemo(() => earnedShelfProps(layoutTastes), [layoutTastes]);
  const centerPlan = useMemo(() => planRoomWithShelfTastes(
    shelfBooks, shelfOptions, shelfTastes
  ), [shelfBooks, shelfOptions, shelfTastes]);
  const starterView = Boolean(presentation) && source === 'mine' && !exportKind &&
    timelapseStep === null && shelfBooks.length > 0 && shelfBooks.length <= STARTER_REWARD_LIMIT;
  const hasExpansion = centerPlan.remainder.length > 0;
  const openWideForPlacement =
    source === 'mine' && Boolean(insertingBookId) && hasExpansion;
  const settingsPreview = Boolean(presentation?.settingsIntro);
  const view = presentation && !settingsPreview
    ? !replaying && hasExpansion
      ? 'wide'
      : 'room'
    : openWideForPlacement
      ? 'wide'
      : requestedView;
  const expandingFrom = useMemo(() => {
    if (!presentation || !openWideForPlacement || !insertingBookId) return;

    const before = shelfBooks.filter(({ id }) => id !== insertingBookId);
    const earned = unlockedTastes(tasteBooks.filter(({ id }) => id !== insertingBookId))
      .filter(({ id }) => !isRoomTasteHidden(roomDecor, id));
    const previousTastes = earned.map(({ id }) => id);
    const options = {
      ...shelfOptions,
      reserveTravelMap: tasteEvidenceBooks(before, 'travel-map').length > 0,
      authorCollection: shelfOptions.authorCollection
        ? authorCollectionFor(before)
        : undefined,
      featuredLifeBookIds: shelfOptions.featuredLifeBookIds?.filter((id) => id !== insertingBookId),
      categoryDividers: shelfOptions.categoryDividers
        ? groupShelfBooksByCategory(before).dividers
        : undefined,
      reserveProps: shelfPropReservations(
        previousTastes.filter((id) => !isShelfTaste(id)),
        activeRoomPersonality,
        reserveVase
      ),
    };
    const plan = planRoomWithShelfTastes(
      before, options, earnedShelfProps(earned)
    );
    return plan.remainder.length ? undefined : plan;
  }, [
    presentation,
    openWideForPlacement,
    insertingBookId,
    shelfBooks,
    activeRoomPersonality,
    shelfOptions,
    tasteBooks,
    reserveVase,
    roomDecor,
  ]);
  const [arrivalId, setArrivalId] = useState<string>();
  useEffect(() => {
    if (!arrivalId) return;
    const timer = window.setTimeout(() => setArrivalId(undefined), 3500);
    return () => window.clearTimeout(timer);
  }, [arrivalId]);
  const finishVisiblePlacement = useCallback(
    (id: string) => {
      if (!presentation && openWideForPlacement) setView('wide');
      if (expandingFrom) setFitRoom(true);
      if (starterView && !visitorView) setArrivalId(id);
      finishPlacement(id);
    },
    [
      expandingFrom,
      finishPlacement,
      openWideForPlacement,
      presentation,
      starterView,
      visitorView,
      setFitRoom,
      setView,
    ]
  );
  const showFullRoom =
    fitRoom || timelapseStep !== null || Boolean(expandingFrom);

  const scene = useMemo(() => {
    if (view === 'wide' && source === 'demo') {
      // 데모로 볼 때는 시안처럼 가운데 169권 + 추가 칸 예시 책
      const plan = widePlan(
        shelfBooks.slice(0, 169),
        samples,
        fillSamples,
        { ...shelfOptions, reserveProfileFrame }
      );
      return {
        plan: plan.center,
        wings: plan.wings,
        overflow: plan.overflow,
        expanded: undefined,
      };
    }
    if (source === 'demo' && timelapseStep === null) {
      const stage = ROOM_STAGES[demoStage - 1];
      const count = stage.range ? demoEarlyCount : stage.count;
      return {
        plan: roomPlan(demoStage, samples.slice(0, count), {
          reserveDeskCalendar: showCalendar,
        }),
        wings: undefined,
        overflow: 0,
        expanded: undefined,
      };
    }
    if (source === 'mine' && (
      view === 'wide' || (!settingsPreview && centerPlan.remainder.length)
    )) {
      const full = {
        ...planWideRoom(
          shelfBooks,
          roomStyle === 'brown' ? walnutBookcase : blueBookcase,
          { ...shelfOptions, reserveProfileFrame },
          shelfTastes
        ),
        wings: undefined,
      };
      if (view === 'wide') return full;
      const centerCount = [...full.plan.wall, ...full.plan.upper].reduce(
        (count, row) => count + row.slots.length,
        0
      );
      return { ...full, overflow: shelfBooks.length - centerCount };
    }
    return {
      plan: centerPlan,
      wings: undefined,
      overflow: centerPlan.remainder.length,
      expanded: undefined,
    };
  }, [
    view,
    source,
    shelfBooks,
    samples,
    fillSamples,
    demoStage,
    demoEarlyCount,
    timelapseStep,
    showCalendar,
    roomStyle,
    shelfOptions,
    shelfTastes,
    reserveProfileFrame,
    centerPlan,
    settingsPreview,
  ]);

  const realCount = books.length;
  const goalTarget = presentation?.identity?.goal ?? 0;
  const caption =
    source === 'demo'
      ? view === 'wide'
        ? '데모 169권 · 창가 11칸과 양옆 확장'
        : `데모 ${scene.plan.wall.reduce((n, row) => n + row.slots.length, 0)}권 · ${scene.plan.stage.name}`
      : realCount === 0
        ? `${ownerName}님은 아직 다 읽은 책이 없어요 · 첫 책이 벽 선반 1단에 꽂혀요`
        : `${ownerName}님의 책 ${realCount}권 · ${scene.expanded ? scene.plan.stage.name : view === 'wide' ? '창가 11칸과 양옆 확장' : scene.plan.stage.name}${realCount > ROOM_SHELF_LIMIT ? ` · 최근 완독 ${ROOM_SHELF_LIMIT}권 표시` : ''}`;
  const sceneLabel = publicScene
    ? `창가 서재 일러스트 — ${ownerName}님의 서재`
    : `창가 서재 일러스트 — ${caption}`;
  const deskSetup = currentDeskSetup(props);
  // 돌려보기 중엔 그달까지 쌓인 권수로 소품이 열린다(고양이는 50권 즈음 나타난다)
  const recordCount =
    timelapseStep !== null
      ? timelapseBooks.length
      : source === 'mine'
        ? roomBooks.length
        : scene.plan.wall.reduce((n, row) => n + row.slots.length, 0) +
          scene.plan.upper.reduce((n, row) => n + row.slots.length, 0);
  const evidenceFor = (id: TasteEvidenceId) => {
    if (id === 'travel-map') return travelBooks;
    if (id === 'author-shelf') return authorCollection?.books ?? [];
    return tasteEvidenceBooks(tasteBooks, id);
  };
  const timelapseActive = replaying;
  const boardBio = presentation?.bio?.trim();
  const boardEditHref = visitorView ? undefined : presentation?.profileEditHref;
  const boardCanWriteNote = visitorView && Boolean(guestbook?.writer);
  const announceMap =
    presentation &&
    !visitorView &&
    source === 'mine' &&
    !timelapseActive &&
    openTaste !== 'travel-map' &&
    hasTravelShelf &&
    travelBooks.length === TASTE_THRESHOLD &&
    travelBooks.some(({ id }) => id === finishedPlacementId);
  const sceneAvatar =
    timelapseBooks.length > 0 ||
    (roomAvatar && source === 'mine' && !timelapseActive)
      ? avatar
      : 'none';
  const showFirstBookPrompt =
    !exportKind &&
    canSetReadingGoal &&
    source === 'mine' &&
    realCount === 0 &&
    !timelapseActive;
  const readingGoal =
    goalTarget > 0 && source === 'mine' && !timelapseActive
      ? {
          target: goalTarget,
          completed: exportKind ? yearSummary(roomBooks, card.year).yearCount : card.yearCount,
        }
      : undefined;
  const boardBadges = publicScene ? exportBadges : deskBadges;
  const shownBadges =
    source !== 'mine' ? undefined
      : timelapseStep === null || timelapseStep === 12 ? boardBadges
      : boardBadges?.filter(
          ({ earnedAt }) => earnedAt && isOnShelfBy(earnedAt, card.year, timelapseStep)
        );
  const hasCatBooks = evidenceFor('cat-visit').length > 0;
  const adoptedHere = !exportKind && source === 'mine' && !timelapseActive && catAdopted;
  const residentCat = adoptedHere || isUnlocked('cat', recordCount);
  const roomProps =
    source === 'mine' && roomDecor?.deskSetup
      ? { ...props, ...DESK_SETUPS[roomDecor.deskSetup] }
      : props;
  const milestoneProps = unlockByRecord
    ? { ...roomProps, ...lockedProps(recordCount) }
    : roomProps;
  const shownProps: PropVisibility = {
    ...milestoneProps,
    ...(hasCatBooks || adoptedHere ? { cat: props.cat !== false } : {}),
    ...(firstRelease ? { vase: false } : placedRewards?.vase ? { vase: true } : {}),
    ...(firstRelease && !residentCat ? { cat: false } : {}),
    ...hiddenRewards,
  };
  const shownCatAppearance = firstRelease
    ? 'cheese'
    : (placedRewards?.cat?.cat ?? catAppearance);
  const catPart = sceneAssets.props.find((part) => part.id === 'cat');
  const catVisible = !!catPart && isPropVisible(catPart, shownProps);
  const visitingCat = catVisible && hasCatBooks && !residentCat;
  const canOpenCatShelf = catVisible && hasCatBooks && !catHeartOnly;
  const showCatShelfOption = hasCatBooks && catHeartOnly && !timelapseActive;
  const rotateCatSpots =
    catVisible && catRoam && !timelapseActive && !visitingCat;
  const catEntering = adoptedHere && catRoam && roamStep === 0;

  useEffect(() => {
    if (!rotateCatSpots) return;
    const timer = setTimeout(
      () => setRoamStep((step) => step + 1),
      catEntering ? 2200 : CAT_ROAM_SECONDS * 1000
    );
    return () => clearTimeout(timer);
  }, [rotateCatSpots, catEntering, roamStep]);

  const adoptCat = () => {
    focusAfterAdopting.current = true;
    setCatAdopted(true);
    setCatRoam(true);
    setRoamStep(0);
    setOpenTaste(null);
  };
  const next = nextMilestone(recordCount, adoptedHere ? ['cat'] : []);
  const nextLabel = next ? roomReward(next.id)?.name : undefined;
  const starterReward =
    unlockByRecord && next && nextLabel && canSetReadingGoal && !visitorView &&
    presentation && source === 'mine' && !exportKind && !timelapseActive && realCount <= STARTER_REWARD_LIMIT
      ? { remaining: next.left, name: nextLabel }
      : undefined;
  const arrivals = starterReward && arrivalId ? [
    ...FIRST_RELEASE_ROOM_REWARDS.filter(({ count, prop }) =>
      count === realCount && shownProps[prop] !== false
    ).map(({ name }) => name),
    ...tastes.filter(({ id, count }) =>
      count === TASTE_THRESHOLD && id !== 'travel-map' &&
      evidenceFor(id).some((book) => book.id === arrivalId)
    ).map(({ id }) => TASTE_LABEL[id]),
  ] : [];
  const starterProgress = starterReward && realCount > 0 ? (
    <div role='group' aria-label='다음 서재 보상' className='flex items-center justify-between gap-3 border-t border-line-soft pt-2 text-xs leading-snug text-text-strong'>
      <p className='break-keep'>
        <span className='block'>{starterReward.remaining}권 더 읽으면</span>
        <strong>{withSubject(starterReward.name)} 열려요</strong>
      </p>
      {canCompleteDeskBook && (
        <Button asChild size='lg' className='min-h-11 shrink-0 gap-1 rounded-full has-[>svg]:px-3'>
          <Link href='/books/add?from=room'>
            <Plus className='size-4' aria-hidden='true' />책 추가
          </Link>
        </Button>
      )}
    </div>
  ) : null;
  const hasScienceShelf = evidenceFor('science-globe').length > 0;
  const hasDevelopmentShelf =
    evidenceFor('development-laptop').length > 0 && shownProps.desk !== false;
  const upcomingTaste = nextTaste(tasteBooks);
  const selectedBook = selectedBookId
    ? (shelfBooks.find((book) => book.id === selectedBookId) ??
      books.find((book) => book.id === selectedBookId) ??
      deskBooks.reading.find((book) => book.id === selectedBookId) ??
      deskBooks.wanted.find((book) => book.id === selectedBookId))
    : undefined;
  const selectedReadingBook =
    canCompleteDeskBook && openStack === 'reading'
      ? deskBooks.reading.find(({ id }) => id === selectedBookId)
      : undefined;
  const recentBooks = useMemo(
    () =>
      books
        .filter((book) => book.detail && book.completedOn)
        .sort((a, b) =>
          (b.completedOn ?? '').localeCompare(a.completedOn ?? '')
        ),
    [books]
  );
  const canUseBookFinder =
    presentation &&
    source === 'mine' &&
    !timelapseActive &&
    books.some(({ detail }) => detail);
  const hasCategories = books.some(({ category }) => Boolean(category));
  const hasSeriesOrder = books.some(({ seriesRank }) => seriesRank !== undefined);
  const canSortShelves =
    presentation &&
    source === 'mine' &&
    !timelapseActive &&
    books.length > 1 &&
    (hasCategories || hasSeriesOrder);
  const findableBookIds = useMemo(
    () => new Set(shelfBooks.map(({ id }) => id)),
    [shelfBooks]
  );
  const unplacedInView = useMemo(
    () => new Set(scene.plan.remainder.map(({ id }) => id)),
    [scene.plan.remainder]
  );
  const canShowOnShelf = ({ id }: ShelfBook) =>
    findableBookIds.has(id) && !(scene.expanded && unplacedInView.has(id));
  const openBookRecord = useCallback((id: string) => {
    setBookToFind(undefined);
    setSelectedBookId(id);
  }, []);
  const findBook = (book: ShelfBook) => {
    if (!bookFinder) return;
    setBookFinder(null);
    setOpenTaste(null);
    setOpenStack(null);
    if (!canShowOnShelf(book)) {
      openBookRecord(book.id);
      return;
    }
    setSelectedBookId(null);
    if (
      view === 'room' &&
      ![...scene.plan.wall, ...scene.plan.upper].some((row) =>
        row.slots.some((slot) => slot.book.id === book.id)
      )
    ) {
      setView('wide');
    }
    setFitRoom(!desktopRecords);
    setRoomZoom((zoom) => desktopRecords ? Math.max(zoom, 1.5) : 1);
    setBookToFind({ book, mode: bookFinder });
  };
  const yearBooks = (publicScene ? roomBooks : recentBooks).filter(
    (book) => !book.is_masked && book.completedOn?.slice(0, 4) === String(card.year)
  );
  const lifeBooks = yearBooks.filter((book) => book.detail?.lifeBook);
  const bestRating = Math.max(
    0,
    ...yearBooks.map((book) => book.detail?.rating ?? 0)
  );
  const yearCandidates = lifeBooks.length
    ? lifeBooks
    : yearBooks.filter((book) => (book.detail?.rating ?? 0) === bestRating);
  const yearBook =
    yearBooks.find((book) => book.id === yearBookId) ??
    (yearCandidates.length === 1 ? yearCandidates[0] : null);
  const shownCard: ShareCardInfo = presentation || publicScene
    ? {
        ...card,
        totalCount: publicScene ? roomBooks.length : card.totalCount,
        yearCount: yearSummary(roomBooks, card.year).yearCount,
        yearBook: yearBook
          ? {
              title: yearBook.title,
              cover: yearBook.detail?.cover ?? null,
            }
          : null,
      }
    : card;
  const openTasteBooks =
    openTaste &&
    !timelapseActive &&
    (!isTaste(openTaste) || !isRoomTasteHidden(roomDecor, openTaste))
      ? evidenceFor(openTaste)
      : [];
  const expandedTaste =
    openTaste &&
    openTasteBooks.length > 0 &&
    (openTaste !== 'development-laptop' || hasDevelopmentShelf) &&
    (openTaste !== 'cat-visit' || hasCatBooks) &&
    (openTaste !== 'author-shelf' || scene.plan.authorShelf)
      ? openTaste
      : null;
  const selectTaste = (id: TasteEvidenceId, opener: SVGGElement) => {
    tasteOpener.current = opener;
    setSelectedBookId(null);
    setOpenTaste((open) => (open === id ? null : id));
  };
  const closeTasteShelf = () => {
    setOpenTaste(null);
    if (!presentation) tasteOpener.current?.focus();
  };
  const monthlyCounts = useMemo(
    () => replayMonthlyCounts(timelineBooks, card.year),
    [timelineBooks, card.year]
  );
  const yearCount = monthlyCounts.reduce((total, count) => total + count, 0);
  const replayProfile =
    source === 'mine'
      ? {
          name: ownerName,
          photo: profilePhoto,
          message: (presentation?.identity?.analysis
            ? presentation.identity.headline?.trim() || presentation.identity.title?.trim()
            : undefined) || presentation?.bio?.trim(),
        }
      : { name: '예시 서재', photo: null };
  const replayBooks = useMemo(
    () =>
      timelapseStep !== null && !frame?.phase
        ? replayMonthBooks(timelineBooks, card.year, timelapseStep)
        : [],
    [card.year, frame?.phase, timelapseStep, timelineBooks]
  );
  // 올해의 책 — 내 책은 공유 카드와 같은 책, 데모는 예시 책 중 표지로 세운 책(앞 100권엔 없어 전체에서 고른다)
  const recapYearBook =
    source === 'mine'
      ? shownCard.yearBook
      : (() => {
          const book = samples.find((candidate) => candidate.kind === 'cover');
          return book ? { title: book.title, cover: book.art } : null;
        })();
  const sceneMinutes = frame?.minutes ?? roomTime ?? minutes;
  const lampLevel = frame?.lamp ?? 1;
  const showRoomTime = Boolean(
    presentation && !presentation.settingsIntro && !timelapseActive
  );
  // 고양이 — 평소엔 20초마다, 돌려보기 중엔 달이 바뀔 때마다 다음 자리로
  const roamSpots = CAT_ROAMS[timeOfDayAt(sceneMinutes)];
  const roamIndex = timelapseActive
    ? timelapseStep
    : adoptedHere && roamStep > 0
      ? roamStep - 1
      : roamStep;
  const catSpot = visitingCat
    ? WINDOW_CAT_SPOT
    : catEntering
      ? CAT_ENTRY_SPOT
      : roamSpots[catRoam ? roamIndex % roamSpots.length : 0];
  // 돌려보기 중엔 그달의 계절 — 1월 겨울 → 봄 → 여름 → 가을 → 12월 겨울(영상에도 그대로 남는다)
  const shownSeason = timelapseActive
    ? seasonOfMonth(Math.max(timelapseStep, 1))
    : followRoomCalendar
      ? seasonOfMonth(liveDate.month)
      : season;
  // 벽걸이 달력 — 돌려보기 중엔 그달, 평소엔 서울의 오늘을 표시한다.
  const calendarDate = followRoomCalendar ? liveDate : initialDate;
  const calendarYear =
    !timelapseActive && followRoomCalendar ? liveDate.year : card.year;
  const calendarMonth = timelapseActive
    ? Math.max(timelapseStep, 1)
    : calendarDate.month;
  const calendarShortcut =
    !timelapseActive && source === 'mine' ? calendarSentence : undefined;
  const calendar = showCalendar
    ? {
        year: calendarYear,
        month: calendarMonth,
        today: timelapseActive ? null : calendarDate.day,
        sentenceDays: visitorView ? undefined : calendarShortcut?.days,
        hasTodaySentence: Boolean(calendarShortcut?.modal.today),
        doneDays: doneDaysIn(
          timelineBooks.map((book) => book.completedOn),
          calendarYear,
          calendarMonth
        ),
      }
    : null;
  const precipitationOverride = followRoomCalendar
    ? undefined
    : previewPrecipitation[shownSeason];
  const shownWeather = timelapseActive
    ? weatherForTime(shownSeason, { year: calendarYear, month: calendarMonth, day: 15 }, 720)
    : precipitationOverride === undefined
      ? weatherForTime(shownSeason, { ...calendarDate, year: calendarYear }, minutes)
      : weatherKind(shownSeason, precipitationOverride);
  const shownNewYear = timelapseActive
    ? null
    : followRoomCalendar
      ? liveDate.newYear
      : showNewYear
        ? (initialNewYear ?? card.year + 1)
        : null;
  const timedView = personalityLandscape
    ? null
    : timedBackgroundUrl(scenePlace, shownSeason, timeOfDayAt(sceneMinutes));
  const monsoonView =
    !personalityLandscape &&
    scenePlace === 'coast' &&
    shownSeason === 'summer' &&
    shownWeather === 'rain';
  const leaveTimelapse = () => {
    setTimelapsePlaying(false);
    setTimelapseFrame(null);
    setView(viewBeforeTimelapse.current);
  };
  const playTimelapse = () => {
    if (!canUseRecap) return;
    if (!timelapseActive) viewBeforeTimelapse.current = view;
    setRecording('idle');
    setView('room');
    setBookFinder(null);
    setBookToFind(undefined);
    setSelectedBookId(null);
    setTimelapseFrame(0);
    setTimelapsePlaying(true);
  };
  const offerFile = async (file: File, kind: RoomExport) => {
    if (verifyExport) {
      const included = kind === 'image'
        ? [...exportBooks, ...deskBooks.reading, ...deskBooks.wanted]
        : exportBooks;
      const ids = included.filter((book) => book.is_public === true).map((book) => book.id);
      if (!(await verifyExport(ids))) {
        toast.error('공개 범위를 다시 확인해 주세요. 서재를 새로고침한 뒤 저장해 주세요.');
        router.refresh();
        return;
      }
    }
    if (window.matchMedia('(any-pointer: coarse)').matches &&
        navigator.canShare?.({ files: [file] })) {
      setSharingFailed(false);
      setFileToSave(file);
      return;
    }
    downloadBlob(file, file.name);
  };
  const saveTimelapse = async () => {
    if (!canUseRecap || !videoBookCount || exportInProgress.current) return;
    exportInProgress.current = true;
    if (!timelapseActive) viewBeforeTimelapse.current = view;
    flushSync(() => {
      setExportKind('video');
      setView('room');
      setTimelapsePlaying(false);
      setRecording('recording');
    });
    try {
      const { recordTimelapse } = await import('../lib/recordTimelapse');
      const file = await recordTimelapse({
        getSvg: () => exportSvg('video'),
        canvas: videoPreview.current ?? undefined,
        frames: TIMELAPSE_FRAMES,
        showStep: (step) => flushSync(() => setTimelapseFrame(step)),
        filename: `page0127-${card.ownerName}-${card.year}`,
      });
      await offerFile(file, 'video');
      setRecording('idle');
    } catch {
      setRecording('failed');
      toast.error('영상을 저장하지 못했어요. 다시 시도해 주세요.');
      setTimelapseFrame(TIMELAPSE_FRAMES.length - 1);
    } finally {
      setExportKind(null);
      exportInProgress.current = false;
    }
  };
  const addNote = () => {
    const text = noteText.trim();
    if (!text || !visitorView || !presentation?.visitorName) return;
    const name = presentation.visitorName;
    const note = {
      id: crypto.randomUUID(),
      name,
      text,
      month: initialDate.month,
      attached: true,
    };
    setNotes((current) => placePreviewNotes([note, ...current]));
    setNoteText('');
  };

  const tastePanel = expandedTaste ? (
    <TasteEvidenceShelf
      key={expandedTaste}
      id={expandedTaste}
      books={openTasteBooks}
      onClose={closeTasteShelf}
      catPopup={
        expandedTaste === 'cat-visit'
          ? {
              heartOnly: catHeartOnly,
              toggle: () => {
                const next = !catHeartOnly;
                setLocalCatHeartOnly(next);
                setHideCatPopup(next);
                if (next) closeTasteShelf();
              },
            }
          : undefined
      }
      hiding={hidingTaste}
      hideError={hideTasteError?.id === expandedTaste ? hideTasteError.message : undefined}
      onHide={
        !visitorView && isTaste(expandedTaste) && onHideTaste
          ? () => onHideTaste(expandedTaste, () => setOpenTaste(null))
          : undefined
      }
      headingText={
        expandedTaste === 'author-shelf' && authorCollection
          ? `${authorCollection.name}의 완독 책`
          : undefined
      }
      onAdoptCat={
        expandedTaste === 'cat-visit' && visitingCat && !visitorView
          ? adoptCat
          : undefined
      }
    />
  ) : null;
  const selectStack = (kind: DeskStackKind) => {
    setDeskCompletionError('');
    setOpenTaste(null);
    setOpenStack(kind);
    const [onlyBook] = deskBooks[kind];
    setSelectedBookId(
      kind === 'reading' &&
        canCompleteDeskBook &&
        deskBooks.reading.length === 1 &&
        onlyBook?.detail
        ? onlyBook.id
        : null
    );
  };
  const closeBookPanel = () => {
    if (savingDeskBook) return;
    setDeskCompletionError('');
    if (selectedReadingBook && deskBooks.reading.length === 1)
      setOpenStack(null);
    setSelectedBookId(null);
  };
  const completeDeskBook = async (id: string, notes: BookCompletionNotes) => {
    if (savingDeskBook || id === completedDeskBookId) return;
    setSavingDeskBook(true);
    setDeskCompletionError('');
    try {
      await bookApi.completeReadingToday(id, notes);
      setCompletedDeskBookId(id);
      setSelectedBookId(null);
      setOpenStack(null);
      router.refresh();
      trackEvent('book_complete', { from: 'growing_library' });
      if (notes.one_line_review) {
        trackEvent('review_save', {
          from: 'growing_library',
          edit: Boolean(selectedReadingBook?.detail?.review?.trim()),
        });
      }
      toast.success(
        books.length === 0 ? FIRST_BOOK_CELEBRATION : '완독 기록을 저장했어요.'
      );
    } catch (error) {
      if (isAxiosError(error) && error.response?.status === 409) {
        setOpenStack(null);
        setSelectedBookId(null);
        router.refresh();
        toast.info('이미 독서 상태가 바뀌었어요.');
      } else {
        setDeskCompletionError(
          '완독 기록을 저장하지 못했어요. 다시 시도해 주세요.'
        );
      }
    } finally {
      setSavingDeskBook(false);
    }
  };
  const bookPanel = selectedBook?.detail ? (
    <BookDetailCard
      book={selectedBook}
      showEmptyReview={!visitorView}
      onClose={closeBookPanel}
      completionForm={
        selectedReadingBook?.detail && (
          <DeskBookCompletionForm
            key={selectedReadingBook.id}
            detail={selectedReadingBook.detail}
            busy={
              savingDeskBook || selectedReadingBook.id === completedDeskBookId
            }
            error={deskCompletionError}
            onSubmit={(notes) =>
              void completeDeskBook(selectedReadingBook.id, notes)
            }
          />
        )
      }
    />
  ) : null;
  const showRoomTop = () =>
    figureRef.current?.scrollIntoView({ block: 'start' });
  const playRoomYear = () => {
    setRoomPanel(null);
    setSource('mine');
    playTimelapse();
    showRoomTop();
  };
  const saveRoomCard = async () => {
    if (!canUseRecap || exportInProgress.current) return;
    exportInProgress.current = true;
    try {
      flushSync(() => {
        setExportKind('image');
        setSaving('saving');
        setSource('mine');
        setView('room');
        setTimelapsePlaying(false);
        setTimelapseFrame(null);
        setShowCard(true);
      });
      const svg = exportSvg('image');
      if (!svg) throw new Error('공유할 서재를 찾지 못했어요.');
      const { exportSceneImage } = await import('../lib/exportSceneImage');
      const file = await exportSceneImage(svg, {
        filename: `page0127-${card.ownerName}-서재.png`,
      });
      await offerFile(file, 'image');
      setSaving('idle');
    } catch {
      setSaving('failed');
    } finally {
      setShowCard(showCard);
      setSource(source);
      setView(view);
      setExportKind(null);
      exportInProgress.current = false;
    }
  };

  // 내 방 사진: 방이 바뀌었으면(열쇠가 다르면) 방이 자리 잡은 뒤 조용히 한 번 찍어 올린다.
  // 방문자용 장면(비공개 책 가림)으로 바꿔 SVG 를 복제하고 같은 작업 안에서 되돌려 화면은 깜빡이지 않는다.
  const snapshotDone = useRef(false);
  const snapshotKey = useMemo(
    () =>
      roomSnapshotKey({
        books: exportBooks,
        style: roomStyle,
        avatar: roomAvatar,
        look: roomAvatarLook,
        decor: roomDecor,
      }),
    [exportBooks, roomStyle, roomAvatar, roomAvatarLook, roomDecor]
  );
  const snapshotIdle =
    Boolean(roomSnapshot) &&
    canTakeRoomSnapshot({
      visitorView,
      source,
      view,
      panelOpen: roomPanel !== null,
      exporting: Boolean(exportKind),
      timelapse: timelapseActive,
    });
  useEffect(() => {
    if (!roomSnapshot || !snapshotIdle || snapshotDone.current) return;
    if (snapshotKey === roomSnapshot.key) return;
    const timer = window.setTimeout(async () => {
      if (exportInProgress.current || snapshotDone.current) return;
      snapshotDone.current = true;
      try {
        const { startRoomSnapshot } = await import('../lib/roomSnapshotImage');
        exportInProgress.current = true;
        let pending: ReturnType<typeof startRoomSnapshot> | null = null;
        try {
          flushSync(() => setExportKind('image'));
          const svg = exportSvg('image');
          if (svg) pending = startRoomSnapshot(svg);
        } finally {
          flushSync(() => setExportKind(null));
          exportInProgress.current = false;
        }
        if (!pending) return;
        const files = await pending;
        const form = new FormData();
        form.set('key', snapshotKey);
        form.set('thumb', files.thumb);
        form.set('wide', files.wide);
        await roomSnapshot.save(form);
      } catch (error) {
        // 사진은 카드 장식이라 실패해도 방 이용에는 영향이 없다. 다음 방문 때 다시 찍는다.
        // 조용히 넘기면 안 찍히는 걸 아무도 모른다(12/24) — 콘솔에는 남긴다.
        console.warn('[room-snapshot] 방 사진 저장 실패', error);
      }
    }, 4000);
    return () => window.clearTimeout(timer);
  }, [roomSnapshot, snapshotIdle, snapshotKey]);

  const mobileSettings = Boolean(
    presentation && !desktopRecords && roomSettings && roomPanel === 'settings'
  );
  const sideDialogOpen =
    presentation &&
    desktopRecords &&
    (roomPanel === 'decor' ||
      (roomPanel === 'settings' &&
        (roomSettings || presentation.settingsIntro)));
  const showRecordRail =
    presentation &&
    desktopRecords &&
    (showDesktopRecords ?? (defaultRecords && !wideRoomViewport)) &&
    !timelapseActive &&
    !sideDialogOpen &&
    roomPanel !== 'profile';
  const hasSidePanel = Boolean(showRecordRail || sideDialogOpen);
  const changeShelfOrder = (value: string) => {
    setBookToFind(undefined);
    setShelfOrder(value === 'category' || value === 'series' ? value : 'completed');
  };
  const canCustomize = Boolean(roomSettings && !timelapseActive);
  const resetRoomCamera = (fit = defaultFitRoom) => {
    setFitRoom(fit);
    setRoomZoom(1);
    setCameraReset((reset) => reset + 1);
    clearBookFocus();
  };
  const openRoomSettings = (opener: HTMLButtonElement) => {
    settingsOpener.current = opener;
    setShowDesktopRecords(false);
    setRoomSettingsSection('style');
    resetRoomCamera(true);
    setRoomPanel('settings');
  };
  const closeRoomSettings = () => {
    if (roomSettingsPending) return;
    onCloseRoomSettings?.();
    resetRoomCamera();
    setRoomPanel(null);
  };
  const viewingTools = (closeOptions: () => void) => {
    const openFinder = (mode: BookFinderMode) => {
      bookFinderOpener.current = viewOptionsTrigger.current;
      closeOptions();
      setBookFinder(mode);
    };
    return (
      <>
        {canUseBookFinder && (
          <fieldset className='m-0 grid min-w-0 grid-cols-2 gap-1.5 border-0 border-t border-line p-0 pt-1.5'>
            <legend className='pr-2 text-xs font-medium text-text-subtle'>책 강조</legend>
            <button
              type='button'
              aria-haspopup='dialog'
              aria-pressed={(bookFinder ?? bookToFind?.mode) === 'recent'}
              className={roomViewAction}
              onClick={() => openFinder('recent')}
            >
              <History size={14} aria-hidden='true' />
              최근 완독
            </button>
            <button
              type='button'
              aria-haspopup='dialog'
              aria-pressed={(bookFinder ?? bookToFind?.mode) === 'life'}
              className={roomViewAction}
              onClick={() => openFinder('life')}
            >
              <Heart size={14} aria-hidden='true' />
              인생책
            </button>
          </fieldset>
        )}
        {canSortShelves && (
          <label className='flex items-center justify-between gap-2 border-t border-line pt-2 text-sm'>
            책장 정렬
            <RoomSelect
              aria-label='책장 정렬'
              value={shelfOrder}
              disabled={Boolean(insertingBook || expandingFrom)}
              onValueChange={changeShelfOrder}
              className='min-h-10 cursor-pointer text-sm'
            >
              <SelectItem value='completed'>완독순</SelectItem>
              {hasCategories && (
                <SelectItem value='category'>카테고리순</SelectItem>
              )}
              {hasSeriesOrder && (
                <SelectItem value='series'>시리즈순</SelectItem>
              )}
            </RoomSelect>
          </label>
        )}
        {showCatShelfOption && (
          <button
            type='button'
            aria-haspopup='dialog'
            className='min-h-8 justify-self-start rounded-sm px-1 text-xs font-medium text-primary underline underline-offset-4 hover:text-primary/80 focus-visible:outline-2 focus-visible:outline-offset-2 [@media(pointer:coarse)]:min-h-11'
            onClick={() => {
              tasteOpener.current = viewOptionsTrigger.current;
              closeOptions();
              setSelectedBookId(null);
              setOpenTaste('cat-visit');
            }}
          >
            고양이를 부른 책 보기
          </button>
        )}
      </>
    );
  };
  const recapProps = {
    year: card.year,
    count: card.yearCount,
    videoCount: videoBookCount,
    onPlay: playRoomYear,
    onSaveCard: saveRoomCard,
    onSaveVideo: () => {
      setRoomPanel(null);
      setSource('mine');
      void saveTimelapse();
    },
    saving,
    videoFailed: recording === 'failed',
  };
  const openRecapSheet = () => {
    setRecordsReturn('profile');
    setRoomPanel('recap');
  };
  const roomRecords = (embedded: boolean) =>
    presentation && (
      <LibraryRoomProfile
        embedded={embedded}
        profileEditHref={boardEditHref}
        name={ownerName}
        username={presentation.username}
        bio={presentation.bio}
        photo={profilePhoto}
        identity={presentation.identity}
        card={shownCard}
        reading={deskBooks.reading}
        readingData={presentation.readingData}
        yearBooks={yearBooks}
        yearBook={yearBook}
        candidates={yearCandidates}
        visitor={visitorView}
        canAddBook={canCompleteDeskBook}
        shelfLimit={realCount > ROOM_SHELF_LIMIT ? ROOM_SHELF_LIMIT : undefined}
        onSettings={
          presentation.settingsIntro
            ? () => {
                setLoadDemo(true);
                setRoomPanel('settings');
              }
            : undefined
        }
        settingsLabel='미리보기 설정'
        onOpenBook={(book) => {
          setOpenTaste(null);
          setSelectedBookId(book.id);
        }}
        onPickYearBook={setYearBookId}
        recap={
          <RoomYearRecapCard
            {...recapProps}
            onOpenSheet={embedded ? undefined : openRecapSheet}
          />
        }
        onGuestbook={() => openGuestbook(!embedded)}
        canLeaveGuestbookNote={canLeaveGuestbookNote}
        unreadGuestbookCount={unreadGuestbookCount}
      />
    );

  if (growthStyle) {
    return (
      <RoomGrowthPreview
        initialStyle={growthStyle}
        decor={roomDecor}
        avatar={avatar}
        calendar={{
          year: card.year,
          month: initialDate.month,
          today: initialDate.day,
          doneDays: [],
        }}
        onClose={() => setGrowthStyle(null)}
      />
    );
  }

  return (
    <div
      ref={roomInputRef}
      data-growing-library=''
      className={
        presentation
          ? `relative grid h-svh grid-cols-1 grid-rows-[minmax(0,1fr)] ${hasSidePanel ? 'min-[1024px]:grid-cols-[minmax(0,1fr)_var(--room-panel-width)]' : ''}`
          : ownerRoom || guestbook
            ? 'mx-auto w-full max-w-[550px] px-4 pb-10'
            : 'mx-auto grid w-full max-w-[880px] gap-4 px-4 pb-10 md:grid-cols-[minmax(0,420px)_minmax(0,1fr)] md:items-start'
      }
      style={
        hasSidePanel || mobileSettings
          ? ({
              '--room-settings-height': `${settingsHeight}svh`,
              '--room-panel-width': sideDialogOpen
                ? '32rem'
                : 'clamp(360px, 32vw, 580px)',
            } as CSSProperties)
          : undefined
      }
    >
      <figure
        ref={figureRef}
        data-export-kind={exportKind ?? undefined}
        id={presentation ? 'library-room' : undefined}
        data-room-compact-top={mobileSettings || undefined}
        style={
          presentation
            ? ({ '--room-camera-clearance': `${ROOM_TOOLBAR_CLEARANCE}px` } as CSSProperties)
            : undefined
        }
        className={
          presentation
            ? `gl-room-figure relative m-0 min-w-0 [container-type:size] ${mobileSettings ? 'h-[calc(100svh-var(--room-settings-height))]' : 'h-full'}`
            : `relative m-0 grid justify-items-center gap-2 rounded-lg border border-line bg-card p-2 ${ownerRoom ? '' : 'md:sticky md:top-4 md:max-h-[calc(100dvh-2rem)] md:overflow-y-auto'}`
        }
      >
        {presentation && <h1 className='sr-only'>{ownerName}님의 서재</h1>}
        {timelapseActive && (
          <style>{`
            .gl-replay-transition::view-transition-group(root) {
              animation-duration: var(--gl-replay-duration);
              animation-timing-function: ease-in-out;
            }
          `}</style>
        )}
        {!presentation &&
          ownerRoom &&
          (scene.overflow > 0 || view === 'wide') && (
            <Options>
              <Toggle pressed={view === 'room'} onClick={() => setView('room')}>
                방 전체
              </Toggle>
              <Toggle pressed={view === 'wide'} onClick={() => setView('wide')}>
                양옆 책장 펼치기
              </Toggle>
            </Options>
          )}
        <Panorama
          wide={view === 'wide'}
          frameLedges={Boolean(scene.plan.stage.ledges && presentation && !timelapseActive && !exportKind)}
          label={sceneLabel}
          immersive={Boolean(presentation)}
          mobileLive={Boolean(presentation) && mobileRoom && !publicScene && roomPanel !== 'recap'}
          fit={timelapseActive || (!mobileSettings && showFullRoom)}
          frameWindow={!timelapseActive && Boolean(presentation) && (
            mobileSettings || wideRoomViewport || hasSidePanel || (settingsPreview && desktopRecords)
          )}
          fitWidth={!timelapseActive && (hasSidePanel || (settingsPreview && desktopRecords))}
          cameraPanelWidth={settingsPreview && desktopRecords && !timelapseActive ? '32rem' : undefined}
          zoom={timelapseActive || mobileSettings ? 1 : roomZoom}
          cameraReset={cameraReset}
          onZoomChange={
            timelapseActive || mobileSettings || expandingFrom
              ? undefined
              : (zoom, fit) => {
                  setBookToFind(undefined);
                  setRoomZoom(zoom);
                  setFitRoom(fit);
                }
          }
          keepGoalInView={Boolean(readingGoal)}
          insertingBook={insertingBook}
          expandingFrom={expandingFrom}
          onPlacementEnd={finishVisiblePlacement}
          mapArrivalRoomId={announceMap ? guestbook?.roomId : undefined}
          onTasteSelect={selectTaste}
          bookToFind={
            canUseBookFinder && !insertingBook ? bookToFind?.book : undefined
          }
          onShelfBookMissing={openBookRecord}
          onShelfBookFocusEnd={clearBookFocus}
          viewOptionsTrigger={viewOptionsTrigger}
          viewOptions={canUseBookFinder || canSortShelves || showCatShelfOption ? viewingTools : undefined}
          customizeAction={canCustomize && (
            <button
              className={compactRoomAction}
              type='button'
              aria-label='서재 꾸미기'
              title='서재 꾸미기'
              aria-haspopup='dialog'
              onClick={(event) => openRoomSettings(event.currentTarget)}
            >
              <Settings size={16} aria-hidden='true' />
            </button>
          )}
          timeControl={showRoomTime && (
            <RoomTimePicker
              now={minutes}
              selected={roomTime}
              onChange={setRoomTime}
              triggerClassName={compactRoomAction}
              iconOnly
            />
          )}
          showToolbar={!mobileSettings}
          toolbarActions={
            presentation && (
              <>
                {presentation.profileHref && !timelapseActive && (
                  <Link
                    href={presentation.profileHref}
                    aria-label='공개 서재로 돌아가기'
                    title='공개 서재로 돌아가기'
                    className={compactRoomAction}
                  >
                    <ArrowLeft size={15} aria-hidden='true' />
                  </Link>
                )}
                {timelapseActive ? (
                  <>
                    <button
                      className={`${roomOverlayAction} min-h-11`}
                      type='button'
                      onClick={leaveTimelapse}
                      disabled={recording === 'recording'}
                    >
                      지금 서재로
                    </button>
                    {frame?.phase === 'reflection' && recording !== 'recording' && (
                      <>
                        <button
                          className={`${roomOverlayAction} min-h-11`}
                          type='button'
                          onClick={playTimelapse}
                        >
                          <RotateCcw size={14} aria-hidden='true' />
                          다시 보기
                        </button>
                        <button
                          className={`${roomOverlayAction} min-h-11`}
                          type='button'
                          disabled={!videoBookCount}
                          aria-describedby="room-video-note"
                          onClick={() => void saveTimelapse()}
                        >
                          <Download size={14} aria-hidden='true' />
                          {recording === 'failed' ? '재시도' : '영상 저장'}
                        </button>
                      </>
                    )}
                  </>
                ) : (
                  <button
                    className={compactRoomAction}
                    type='button'
                    aria-label='기본 구도로 돌아가기'
                    title='기본 구도로 돌아가기'
                    onClick={() => resetRoomCamera()}
                    disabled={Boolean(expandingFrom)}
                  >
                    <Minimize2 size={15} aria-hidden='true' />
                  </button>
                )}
              </>
            )
          }
          surround={
            roomStyle === 'brown'
              ? timeOfDayAt(sceneMinutes) === 'night'
                ? '#382b2a'
                : '#84654e'
              : timeOfDayAt(sceneMinutes) === 'night'
                ? '#29354d'
                : '#d2d8df'
          }
        >
          <LibraryScene
            extendBackdrop={
              Boolean(presentation) && !publicScene && (!mobileRoom || showFullRoom || mobileSettings)
            }
            plan={scene.plan}
            personality={activeRoomPersonality}
            wings={scene.wings}
            balanceWingBooks={source === 'demo'}
            categoryDividers={categoryDividers}
            expandedBookcase={scene.expanded}
            showExpansion={view === 'wide' || (timelapseActive && Boolean(presentation))}
            visibleBookIds={visibleBookIds}
            layoutTastes={layoutTastes.map(({ id }) => id)}
            earnedProps={layoutTastes}
            reserveVase={reserveVase}
            avatar={sceneAvatar}
            hairstyle={
              sceneAvatar === 'none' ? undefined : avatarLook.hair[sceneAvatar]
            }
            hairColor={
              sceneAvatar === 'none'
                ? undefined
                : avatarLook.hairColor[sceneAvatar]
            }
            outfit={avatarLook.outfit}
            outfitColor={avatarLook.outfitColor}
            headphones={avatarLook.headphones}
            props={shownProps}
            background={
              monsoonView
                ? COAST_MONSOON_BACKGROUND
                : (personalityLandscape ??
                  timedView ??
                  backgroundUrl(scenePlace, shownSeason))
            }
            backgroundTimed={!monsoonView && !!timedView}
            backgroundOvercast={monsoonView}
            showSeaCloud={scenePlace === 'sea'}
            cloudMinutes={timelapseActive ? 12 * 60 : undefined}
            windowTree={
              !personalityLandscape &&
              scenePlace === 'sky' &&
              roomLook?.windowTree !== false
                ? cherryTreeUrl(shownSeason)
                : undefined
            }
            showDistantBuildings={
              !personalityLandscape &&
              scenePlace === 'sky' &&
              roomLook?.distantBuildings !== false
            }
            label={sceneLabel}
            minutes={sceneMinutes}
            lampLevel={lampLevel}
            propPositions={{ cat: catPlacement(catSpot, shownCatAppearance) }}
            animateCatChanges={!timelapseActive && !exportKind}
            visitingCat={visitingCat}
            catHasEvidence={canOpenCatShelf}
            catInteractive={Boolean(presentation) && !timelapseActive && !exportKind}
            catAppearance={shownCatAppearance}
            onFloorCatReady={onFloorCatReady}
            showClock={showClock}
            roomStyle={roomStyle}
            card={
              showCard && source === 'mine' && !timelapseActive
                ? shownCard
                : undefined
            }
            yearDisplay={
              presentation && source === 'mine' && !timelapseActive
                ? (yearBook ?? undefined)
                : undefined
            }
            deskBadges={shownBadges}
            onDeskBadgeClick={timelapseActive || exportKind ? undefined : setOpenDeskBadgeId}
            boardNotes={notesForBoard(
              guestbook && source === 'mine' ? pinnedNotes : notes,
              timelapseStep ?? undefined,
              card.year
            )}
            boardEmptyState={
              presentation && source === 'mine' && !timelapseActive
                ? boardBio
                  ? { kind: 'intro', text: boardBio }
                  : boardEditHref
                    ? { kind: 'edit', href: boardEditHref }
                    : boardCanWriteNote
                      ? { kind: 'write' }
                      : { kind: 'news' }
                : undefined
            }
            unreadGuestbookCount={
              canSeeGuestbookCount && source === 'mine' && !timelapseActive
                ? unreadGuestbookCount
                : 0
            }
            onBoardGuestbook={
              !timelapseActive && (guestbook || presentation)
                ? () => openGuestbook()
                : undefined
            }
            readingGoal={readingGoal}
            onReadingGoalClick={
              canSetReadingGoal && readingGoal
                ? () => setReadingGoalOpen(true)
                : undefined
            }
            tastes={tastes.map((taste) => taste.id)}
            onPlacedTastesChange={
              roomPanel === 'decor' || (roomPanel === 'settings' && roomSettingsSection === 'decor')
                ? trackPlacedTastes
                : undefined
            }
            placedRewards={placedRewards}
            hideSeasonalPlant={hiddenRewards.plant === false}
            replayMonth={timelapseStep ?? undefined}
            season={shownSeason}
            christmasOrnaments={showChristmasOrnaments(calendarDate, timelapseStep)}
            weather={shownWeather}
            newYear={shownNewYear}
            profilePhoto={showPhoto ? profilePhoto : null}
            calendar={calendar}
            onCalendarClick={
              calendarShortcut ? () => setRoomPanel('calendar') : undefined
            }
            profilePhotoStyle={photoStyle}
            freshBookIds={timelapseActive && !frame?.phase ? freshBookIds : undefined}
            insertingBookId={insertingBookId}
            deskBooks={
              showDeskBooks && source === 'mine' && !timelapseActive
                ? exportKind
                  ? {
                      reading: deskBooks.reading.filter((book) => book.is_public === true),
                      wanted: deskBooks.wanted.filter((book) => book.is_public === true),
                    }
                  : deskBooks
                : undefined
            }
            onDeskStackClick={presentation ? selectStack : undefined}
            onBookClick={
              source === 'mine'
                ? (id) => {
                    setOpenTaste(null);
                    setSelectedBookId(id);
                  }
                : undefined
            }
            expandedTaste={expandedTaste}
            onTasteClick={
              !timelapseActive &&
              (tastes.length > 0 || scene.plan.authorShelf || canOpenCatShelf)
                ? selectTaste
                : undefined
            }
            overlay={
              timelapseActive &&
              view === 'room' &&
              (frame?.phase === 'intro' ? (
                <ReplayIntro
                  year={card.year}
                  existingCount={shelfBooks.filter(({ id }) => visibleBookIds?.has(id)).length}
                  sceneTransform={scene.expanded && presentation ? REPLAY_PANORAMA : undefined}
                />
              ) : frame?.phase === 'reflection' ? (
                <ReplayReflection {...replayReflection(
                  timelineBooks,
                  card.year,
                  source === 'mine' && !exampleBooks && presentation?.identity?.analysis
                    ? presentation.identity
                    : null
                )} />
              ) : frame?.phase ? (
                <YearRecap
                  yearCount={yearCount}
                  highlights={replayHighlights(timelineBooks, card.year)}
                  monthlyCounts={monthlyCounts}
                  yearBook={recapYearBook}
                  profile={replayProfile}
                  showSummary={frame.phase === 'recap'}
                />
              ) : (
                <TimelapseBadge
                  books={replayBooks}
                  yearCount={yearCount}
                  month={timelapseStep}
                  cumulative={monthlyCounts.slice(0, timelapseStep).reduce((total, count) => total + count, 0)}
                  profile={replayProfile}
                />
              ))
            }
          />
        </Panorama>
        {recording === 'recording' && (
          <div className='absolute inset-0 z-30 grid place-items-center overflow-hidden bg-[#192439] text-white'>
            <span role='status' className='absolute top-[calc(env(safe-area-inset-top)+1rem)] z-10 rounded-full bg-[#192439]/90 px-4 py-2 text-sm'>
              영상 저장 중…
            </span>
            {/* 장면을 미리 만드는 동안의 빠른 월 전환 대신 실제 녹화 화면을 보여 준다. */}
            <canvas ref={videoPreview} aria-hidden='true' className='peer absolute inset-0 size-full object-contain' />
            <span className='text-sm peer-[&[width]]:hidden'>서재를 준비하고 있어요</span>
          </div>
        )}
        {arrivals.length > 0 && !mobileSettings && (
          <p role='status' className='pointer-events-none absolute top-[calc(env(safe-area-inset-top)+4.5rem)] left-1/2 z-10 w-max max-w-[92%] -translate-x-1/2 rounded-2xl bg-[#233343] px-4 py-2 text-center text-sm font-semibold break-keep text-white shadow-md'>
            {realCount === 1 ? '첫 책을 꽂았어요! ' : ''}{withSubject(arrivals.join(' · '))} 열렸어요
          </p>
        )}
        {frame?.phase === 'reflection' && recording !== 'recording' && presentation && (
          <p
            id='room-video-note'
            className='pointer-events-none absolute top-[calc(env(safe-area-inset-top)+4.5rem)] left-1/2 z-10 w-max max-w-[95%] -translate-x-1/2 rounded-full bg-[#233343] px-3 py-1.5 text-center text-xs text-white'
          >
            {videoSaveHint(videoBookCount)}
          </p>
        )}
        {showFirstBookPrompt && !mobileSettings && (
          <section
            aria-label='빈 서재 안내'
            className={`gl-room-first-book absolute left-1/2 z-10 grid w-max max-w-[calc(100%-1.5rem)] -translate-x-1/2 justify-items-center gap-2 rounded-2xl border border-white/60 bg-[#fffaf0] px-4 py-3 text-center text-[#293d5b] shadow-lg shadow-[#4c422d]/15 sm:px-5 lg:top-20`}
          >
            <h2 className='text-sm font-semibold sm:text-base'>
              첫 책으로 서재를 꾸며보세요
            </h2>
            {starterReward && (
              <p className='text-xs'>
                첫 완독을 기록하면 {withSubject(starterReward.name)} 열려요.
              </p>
            )}
            <div className='flex flex-wrap items-center justify-center gap-2'>
              <Button
                asChild
                size='lg'
                className='gap-1.5 rounded-full has-[>svg]:px-3'
              >
                <Link href='/books/add?from=room'>
                  <BookOpen className='size-3.5' aria-hidden='true' />책
                  기록하기
                </Link>
              </Button>
              {goalTarget === 0 && (
                <Button
                  type='button'
                  size='lg'
                  variant='outline'
                  onClick={() => setReadingGoalOpen(true)}
                  className='gap-1.5 rounded-full border-[#baaa95]/45 bg-white/60 text-[#293d5b] has-[>svg]:px-3 hover:bg-white hover:text-[#293d5b]'
                >
                  <Target className='size-3.5' aria-hidden='true' />
                  올해 목표 정하기
                </Button>
              )}
            </div>
          </section>
        )}
        {guestbook && !presentation && (
          <Toggle pressed={false} onClick={() => openGuestbook()}>
            {guestbookLabel}
          </Toggle>
        )}
        {!presentation && tastePanel}
        <figcaption
          className={
            presentation
              ? 'sr-only'
              : 'w-full max-w-[390px] text-[13px] text-text-subtle'
          }
          data-testid='library-caption'
        >
          {caption}
          {catVisible && (
            <span className='block' data-testid='cat-spot'>
              고양이는 {catSpot.label}.
            </span>
          )}
          <span className='block' data-testid='weather'>
            창밖엔 {WEATHER_LABEL[shownWeather]}
            {shownSeason === 'winter' ? ', 창 위엔 겨울 전구를 달았어요' : ''}.
          </span>
          {tastes.length > 0 && (
            <span className='block' data-testid='tastes'>
              취향 소품:{' '}
              {tastes
                .map(
                  (taste) =>
                    `${TASTE_LABEL[taste.id]}(${TASTE_GENRE[taste.id]} 근거 ${taste.count}권)`
                )
                .join(', ')}
            </span>
          )}
          {!firstRelease && upcomingTaste && (
            <span className='block' data-testid='next-taste'>
              {TASTE_GENRE[upcomingTaste.id]} 책을 {upcomingTaste.left}권 더
              읽으면 {withSubject(TASTE_LABEL[upcomingTaste.id])} 생겨요.
            </span>
          )}
          {source === 'mine' && showDeskBooks && !timelapseActive && (
            <span className='block' data-testid='desk-books'>
              읽는 중 {deskBooks.reading.length}권은 책상 위에
              {deskBooks.reading.length > DESK_STACK_MAX
                ? `(${DESK_STACK_MAX}권만 보여요)`
                : ''}
              , 읽고 싶어요 {deskBooks.wanted.length}권은 책상 옆에
              {deskBooks.wanted.length > FLOOR_STACK_MAX
                ? `(${FLOOR_STACK_MAX}권만 보여요)`
                : ''}{' '}
              있어요.
            </span>
          )}
          {source === 'mine' && !timelapseActive && (
            <span className='block'>책장의 책을 누르면 기록이 보여요.</span>
          )}
          {hasScienceShelf && !timelapseActive && (
            <span className='block'>
              지구본을 누르면 관련 과학책을 볼 수 있어요.
            </span>
          )}
          {hasDevelopmentShelf && !timelapseActive && (
            <span className='block'>
              노트북을 누르면 관련 개발책을 볼 수 있어요.
            </span>
          )}
          {hasTravelShelf && !timelapseActive && (
            <span className='block'>
              세계지도를 누르면 관련 여행책을 볼 수 있어요.
            </span>
          )}
          {!firstRelease && unlockByRecord && next && nextLabel && !starterReward && (
            <span className='block' data-testid='next-milestone'>
              {next.left}권 더 읽으면 {withSubject(nextLabel)} 열려요.
            </span>
          )}
          {source === 'mine' && visitorView && realCount > 0 && (
            <span className='block'>
              방문자 규칙으로 봤어요. 비공개 책은 북커버를 씌워 권수만 보여요.
            </span>
          )}
          {source === 'mine' && scene.overflow > 0 && (
            <span className='block'>
              {view === 'room'
                ? `가운데에 보이지 않는 ${scene.overflow}권은 확장 책장에서 볼 수 있어요.`
                : `${scene.overflow}권은 아직 자리가 없어요.`}
            </span>
          )}
        </figcaption>
        {!presentation && bookPanel}
        {presentation && !timelapseActive && !mobileSettings && (
          <LibraryRoomWidget
            name={ownerName}
            username={presentation.username}
            bio={presentation.bio}
            photo={profilePhoto}
            card={shownCard}
            identity={presentation.identity}
            readingData={presentation.readingData}
            readingCount={deskBooks.reading.length}
            visitor={visitorView}
            hideOnDesktop={hasSidePanel}
            compact={wideRoomViewport}
            starterProgress={roomPanel === 'profile' ? null : starterProgress}
            unreadGuestbookCount={unreadGuestbookCount}
            onGuestbook={
              guestbook &&
              (canLeaveGuestbookNote ||
                (canSeeGuestbookCount && unreadGuestbookCount > 0))
                ? () => openGuestbook()
                : undefined
            }
            onOpen={(event) => {
              if (desktopRecords) {
                setShowDesktopRecords(true);
              } else {
                profileOpener.current = event.currentTarget;
                setRoomPanel('profile');
              }
            }}
          />
        )}
      </figure>

      {presentation && (
        <>
          {showRecordRail && (
            <aside
              className='relative z-10 hidden h-full min-h-0 flex-col overflow-hidden border-l border-line bg-card px-5 text-text-strong min-[1024px]:flex min-[1800px]:px-7'
              aria-label='펼쳐진 독서 기록'
            >
              <RoomRecordsHeader onClose={() => setShowDesktopRecords(false)} />
              <div className='min-h-0 flex-1 overflow-y-auto overscroll-contain'>
                {starterReward && realCount > 0 && (
                  <p className='mx-5 mt-3 text-sm text-text-subtle'>
                    {starterReward.remaining}권 더 읽으면 {withSubject(starterReward.name)} 열려요
                  </p>
                )}
                {roomRecords(true)}
              </div>
            </aside>
          )}
          {roomPanel === 'profile' &&
            !tastePanel &&
            !bookPanel &&
            !openStack && (
              <RoomRecordDialog
                label='프로필과 독서 기록'
                onClose={() => setRoomPanel(null)}
                restoreFocusRef={profileOpener}
                showHeading={false}
                header={<RoomRecordsHeader onClose={() => setRoomPanel(null)} />}
                panel
              >
                {roomRecords(false)}
              </RoomRecordDialog>
            )}
          {canUseRecap && roomPanel === 'recap' && (
            <RoomRecordDialog
              label={`${card.year}년 독서 결산`}
              bottomSheet
              onClose={() => setRoomPanel(recordsReturn)}
            >
              <RoomYearRecap
                {...recapProps}
                onClose={() => setRoomPanel(recordsReturn)}
              />
            </RoomRecordDialog>
          )}
          {roomPanel === 'guestbook' && !guestbook && (
            <RoomRecordDialog
              label={guestbookLabel}
              onClose={() => setRoomPanel(recordsReturn)}
              showHeading
            >
              <div className='grid gap-4 px-5 pt-4 pb-5 text-sm'>
                <p className='text-xs text-text-subtle'>
                  미리보기에서 남긴 쪽지는 이 화면에 표시돼요.
                </p>
                {visitorView && presentation.visitorName && (
                  <form
                    className='grid gap-2'
                    onSubmit={(event) => {
                      event.preventDefault();
                      addNote();
                    }}
                  >
                    <label className='grid gap-1.5'>
                      <span className='font-medium'>
                        {presentation.visitorName}님의 쪽지
                      </span>
                      <textarea
                        value={noteText}
                        onChange={(event) => setNoteText(event.target.value)}
                        placeholder='서재에 남길 말'
                        maxLength={40}
                        rows={2}
                        required
                        className='w-full rounded-lg border border-line px-3 py-2'
                      />
                    </label>
                    <div className='flex items-center justify-between text-xs text-text-subtle'>
                      <span>{noteText.length}/40자</span>
                      <button
                        type='submit'
                        disabled={!noteText.trim()}
                        className='rounded-full bg-primary px-3 py-2 font-semibold text-primary-foreground disabled:opacity-50'
                      >
                        쪽지 붙이기
                      </button>
                    </div>
                  </form>
                )}
                {!visitorView && source === 'demo' && (
                  <button
                    type='button'
                    className='w-fit rounded-full border border-line px-3 py-2 text-xs'
                    onClick={() => setNotes(SAMPLE_NOTES)}
                  >
                    예시 쪽지 보기
                  </button>
                )}
                {notes.length > 0 ? (
                  <ul
                    className='divide-y divide-line'
                    data-testid='notes'
                    aria-live='polite'
                  >
                    {notes.map((note) => (
                      <li key={note.id} className='flex items-start gap-2 py-2'>
                        <div className='min-w-0 flex-1 break-words'>
                          <p className='text-xs font-semibold'>{note.name}</p>
                          <p className='mt-0.5'>{note.text}</p>
                        </div>
                        {!visitorView && (
                          <button
                            type='button'
                            className='rounded-full border border-line px-2 py-1 text-xs'
                            onClick={() => {
                              const updated = {
                                ...note,
                                detached: note.attached,
                              };
                              setNotes((current) =>
                                placePreviewNotes(
                                  note.attached
                                    ? current.map((item) =>
                                        item.id === note.id ? updated : item
                                      )
                                    : [
                                        updated,
                                        ...current.filter(
                                          (item) => item.id !== note.id
                                        ),
                                      ]
                                )
                              );
                            }}
                          >
                            {note.attached ? '보드에서 떼기' : '보드에 붙이기'}
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className='text-sm text-text-subtle'>
                    아직 남긴 쪽지가 없어요.
                  </p>
                )}
              </div>
            </RoomRecordDialog>
          )}
          {openStack && !bookPanel && (
            <RoomRecordDialog
              label={
                openStack === 'wanted'
                  ? `${DESK_STACK_LABEL.wanted} · ${deskBooks.wanted.length}권`
                  : DESK_STACK_LABEL[openStack]
              }
              onClose={() => setOpenStack(null)}
              showHeading
            >
              <ul className='divide-y divide-line px-3 pb-2'>
                {deskBooks[openStack].map((book) => (
                  <li key={book.id}>
                    <button
                      type='button'
                      disabled={!book.detail}
                      onClick={() => setSelectedBookId(book.id)}
                      className='flex w-full cursor-pointer items-center gap-3 rounded-lg px-2 py-2.5 text-left hover:bg-sunken disabled:cursor-default'
                    >
                      <RoomBookCover book={book} />
                      <span className='min-w-0'>
                        <span className='block text-sm font-semibold wrap-anywhere'>
                          {book.title}
                        </span>
                        {book.detail?.author && (
                          <span className='mt-0.5 block text-xs text-text-subtle'>
                            {book.detail.author}
                          </span>
                        )}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </RoomRecordDialog>
          )}
          {canUseBookFinder && bookFinder && (
            <RoomRecordDialog
              label={BOOK_FINDER_LABEL[bookFinder]}
              restoreFocusRef={bookFinderOpener}
              onClose={() => setBookFinder(null)}
              showHeading
              sheet
            >
              <ShelfBookFinderList
                mode={bookFinder}
                books={
                  bookFinder === 'recent'
                    ? recentBooks.slice(0, 5)
                    : books
                        .toReversed()
                        .filter(({ detail }) => detail?.lifeBook)
                }
                canShowOnShelf={canShowOnShelf}
                onSelect={findBook}
              />
            </RoomRecordDialog>
          )}
          {(tastePanel || bookPanel) && (
            <RoomRecordDialog
              label={tastePanel ? '소품과 관련된 독서 기록' : '책의 독서 기록'}
              onClose={tastePanel ? closeTasteShelf : closeBookPanel}
              restoreFocusRef={tastePanel ? tasteOpener : undefined}
            >
              {tastePanel ?? bookPanel}
            </RoomRecordDialog>
          )}
        </>
      )}

      {calendarShortcut && roomPanel === 'calendar' && (
        <SentenceDialog
          key={calendarShortcut.date}
          {...calendarShortcut.modal}
          onClose={() => setRoomPanel(null)}
          autoStart
        />
      )}

      {openDeskBadge && (
        <RoomRecordDialog
          label={badgePresentation(openDeskBadge).title}
          onClose={() => setOpenDeskBadgeId(null)}
          showHeading
        >
          <div className='flex items-start gap-4 p-5'>
            <BadgeMedal badge={openDeskBadge} size={66} />
            <div className='min-w-0 space-y-1'>
              <p className='text-xs font-semibold text-text-subtle'>
                획득 이유
              </p>
              <p className='text-sm leading-relaxed text-text-strong'>
                {roomBadgeReason(openDeskBadge)}
              </p>
              {openDeskBadge.book && (
                <p className='pt-1 text-xs wrap-anywhere text-text-subtle'>
                  {openDeskBadge.book.title}
                </p>
              )}
              {presentation?.username && (
                <Link
                  href={`/${encodeURIComponent(presentation.username)}/badges`}
                  className='inline-block pt-2 text-xs font-medium text-primary underline-offset-2 hover:underline'
                >
                  배지 책장 보기
                </Link>
              )}
            </div>
          </div>
          {deskBadges && deskBadges.length > 1 && (
            <div
              role='group'
              aria-label='다른 배지 보기'
              className='grid grid-cols-3 gap-1.5 border-t border-line px-5 pt-3 pb-5 sm:hidden'
            >
              {deskBadges.map((badge) => (
                <button
                  key={badge.id}
                  type='button'
                  aria-label={badgePresentation(badge).title}
                  aria-pressed={badge.id === openDeskBadge.id}
                  onClick={() => setOpenDeskBadgeId(badge.id)}
                  className='grid min-h-12 place-items-center rounded-lg border border-transparent p-1.5 hover:bg-sunken aria-pressed:border-primary aria-pressed:bg-primary/10'
                >
                  <BadgeMedal badge={badge} size={30} />
                </button>
              ))}
            </div>
          )}
        </RoomRecordDialog>
      )}

      {canSetReadingGoal && readingGoalOpen && (
        <ReadingGoalDialog
          isOpen
          showGoalCard
          onClose={closeReadingGoal}
          onSuccess={refreshReadingGoal}
          currentYear={card.year}
          currentGoal={
            goalTarget > 0 ? { year: card.year, target: goalTarget } : null
          }
        />
      )}

      {guestbook && roomPanel === 'guestbook' && (
        <RoomRecordDialog
          label={guestbookLabel}
          onClose={() => setRoomPanel(recordsReturn)}
          showHeading
        >
          <RoomGuestbook
            room={guestbook}
            onPinnedChange={setPinnedNotes}
            onUnreadCountChange={setUnreadGuestbookCount}
          />
        </RoomRecordDialog>
      )}

      {canUseRecap && fileToSave && (
        <RoomRecordDialog
          label={fileToSave.type.startsWith('image/') ? '이미지 준비 완료' : '영상 준비 완료'}
          onClose={() => setFileToSave(null)}
          showHeading
          sheet
        >
          <div className='grid gap-3 p-5'>
            <p className='text-sm'>공유 메뉴에서 ‘{fileToSave.type.startsWith('image/') ? '이미지 저장' : '비디오 저장'}’을 선택하면 사진 앱에 저장돼요.</p>
            <button type='button' className='min-h-11 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground' onClick={() => void saveToPhotos()}>
              사진 앱에 저장
            </button>
            <button
              type='button'
              className='min-h-11 rounded-lg border border-line px-4 text-sm'
              onClick={() => {
                downloadBlob(fileToSave, fileToSave.name);
                setFileToSave(null);
              }}
            >
              파일로 다운로드
            </button>
            {sharingFailed && <p role='alert' className='text-sm'>공유 메뉴를 열지 못했어요. 파일로 다운로드할 수 있어요.</p>}
          </div>
        </RoomRecordDialog>
      )}

      {roomPanel === 'decor' && (
        <RoomRecordDialog
          label='소품 미리보기'
          onClose={() => setRoomPanel(openDecorOnLoad ? null : 'settings')}
          panel
        >
          {decorCatalog?.(setGrowthStyle, placedTastes) ?? (
            <LazyRoomDecorCatalog
              books={shelfBooks}
              placedTastes={placedTastes}
              style={roomStyle}
              decor={roomDecor}
              onPreviewGrowth={canPreviewGrowth ? setGrowthStyle : undefined}
            />
          )}
        </RoomRecordDialog>
      )}

      {roomSettings && roomPanel === 'settings' && (
        <RoomRecordDialog
          label='서재 꾸미기'
          onClose={closeRoomSettings}
          restoreFocusRef={settingsOpener}
          panel
          previewSheet
          drawerHandle={
            <RoomDrawerHandle
              height={settingsHeight}
              onChange={setSettingsHeight}
            />
          }
          footer={roomSettingsFooter}
          bodyKey={roomSettingsSection}
          header={<div className='shrink-0 border-b border-line bg-card px-4 py-2'>
            <div
              className='flex gap-1 rounded-lg bg-sunken p-0.5'
              role='group'
              aria-label='꾸미기 항목'
            >
              {ROOM_SETTINGS_SECTIONS.filter(
                ({ id }) => id === 'decor' || roomSettings[id]
              ).map(({ id, label }) => (
                <button
                  key={id}
                  type='button'
                  className='min-h-11 min-w-0 flex-1 rounded-md px-1 text-sm font-medium text-text-subtle hover:text-text-strong aria-pressed:bg-card aria-pressed:text-primary aria-pressed:shadow-sm'
                  aria-pressed={roomSettingsSection === id}
                  onClick={() => setRoomSettingsSection(id)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>}
        >
          {roomSettingsSection === 'decor' ? (
            decorCatalog?.(setGrowthStyle, placedTastes)
          ) : (
            <div className='pt-4'>{roomSettings[roomSettingsSection]}</div>
          )}
        </RoomRecordDialog>
      )}

      {!ownerRoom &&
        (!presentation
          ? !guestbook
          : presentation.settingsIntro && roomPanel === 'settings') && (
          <PreviewSettings
            presentation={presentation}
            onClose={() => setRoomPanel(desktopRecords ? null : 'profile')}
          >
            {presentation && (
              <button
                type='button'
                className='w-full rounded-lg border border-line bg-card p-3 text-left text-sm font-semibold text-text-strong hover:bg-sunken'
                onClick={() => setRoomPanel('decor')}
              >
                소품 미리보기
              </button>
            )}
            <aside
              aria-label='서재 미리보기 설정'
              className='grid gap-4 rounded-lg border border-line bg-card p-4 text-sm'
            >
              <Section title='창밖 배경'>
                <Options>
                  {BACKGROUND_PLACES.map((item) => (
                    <Toggle
                      key={item.id}
                      pressed={!personalityLandscape && place === item.id}
                      onClick={() => {
                        setPlace(item.id);
                        setUsePersonalityLandscape(false);
                      }}
                    >
                      {item.name}
                    </Toggle>
                  ))}
                </Options>
                <fieldset className='mt-3'>
                  <legend className='px-1 text-[13px] font-semibold'>계절</legend>
                  <div className='grid grid-cols-4 gap-1.5'>
                    {BACKGROUND_SEASONS.map((item) => (
                      <Toggle
                        key={item.id}
                        pressed={shownSeason === item.id}
                        onClick={() => {
                          setFollowNow(false);
                          setPlaying(false);
                          setSeason(item.id);
                        }}
                      >
                        {item.name}
                      </Toggle>
                    ))}
                  </div>
                </fieldset>
                <fieldset className='mt-2'>
                  <legend className='px-1 text-[13px] font-semibold'>날씨</legend>
                  <div className='grid grid-cols-3 gap-1.5'>
                    {(
                      [
                        [undefined, '자동'],
                        [false, '강수 없음'],
                        [true, shownSeason === 'winter' ? '눈' : '비'],
                      ] as const
                    ).map(([value, label]) => (
                      <Toggle
                        key={label}
                        pressed={precipitationOverride === value}
                        onClick={() => {
                          setFollowNow(false);
                          setPlaying(false);
                          setSeason(shownSeason);
                          setPreviewPrecipitation((previous) => ({
                            ...previous,
                            [shownSeason]: value,
                          }));
                        }}
                      >
                        {label}
                      </Toggle>
                    ))}
                  </div>
                </fieldset>
                <div className='mt-2'>
                  <Toggle
                    pressed={playing}
                    onClick={() => {
                      setSeason(shownSeason);
                      setFollowNow(false);
                      setPlaying((value) => !value);
                    }}
                  >
                    {playing ? '계절 일시정지' : '계절 재생'}
                  </Toggle>
                </div>
              </Section>

              <Section title='서재 스타일'>
                <RoomStylePicker
                  value={previewStyle}
                  onChange={setPreviewStyle}
                />
              </Section>
              {personalityPreview && (
                <label className='grid w-full max-w-[390px] gap-1 px-1 text-sm font-semibold text-text-strong'>
                  독서 성향
                  <RoomSelect
                    value={roomPersonality}
                    className='min-h-10 w-full text-sm'
                    onValueChange={(value) => {
                      const id = value as RoomPersonality;
                      setRoomPersonality(id);
                      setPlace(ROOM_LOOKS[id].place);
                      setUsePersonalityLandscape(true);
                      setSource('mine');
                      setTimelapsePlaying(false);
                      setTimelapseFrame(null);
                      setOpenTaste(null);
                    }}
                  >
                    {ROOM_PERSONALITY_GROUPS.map(({ name, types }) => (
                      <SelectGroup key={name}>
                        <SelectLabel>{name}</SelectLabel>
                        {types.map(({ id, name }) => (
                          <SelectItem key={id} value={id}>
                            {name}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    ))}
                  </RoomSelect>
                </label>
              )}

              <Section title='책'>
                <Options>
                  <Toggle
                    pressed={source === 'mine'}
                    onClick={() => {
                      setTimelapseFrame(null);
                      setSource('mine');
                    }}
                  >
                    {exampleBooks ? '기능 예시' : '실제 책'} {realCount}권
                  </Toggle>
                  {canUseDemo && (
                    <Toggle
                      pressed={source === 'demo'}
                      onClick={() => {
                        setTimelapseFrame(null);
                        setSource('demo');
                      }}
                      disabled={!demoBooks}
                    >
                      데모 169권
                    </Toggle>
                  )}
                </Options>
                {demoError && (
                  <p className='mt-2 text-text-subtle'>
                    데모 책을 불러오지 못했어요.
                  </p>
                )}
                {source === 'demo' && view === 'room' && (
                  <div className='mt-3 grid gap-2'>
                    <div className='grid grid-cols-2 gap-1.5'>
                      {ROOM_STAGES.map((stage, i) => (
                        <Toggle
                          key={stage.name}
                          pressed={demoStage === i + 1}
                          onClick={() => setDemoStage(i + 1)}
                          align='left'
                        >
                          <strong className='block'>{stage.name}</strong>
                          <small className='block text-text-subtle'>
                            {stage.upper
                              ? '창 위 3칸까지'
                              : stage.range
                                ? `1–${stage.count}권`
                                : `${stage.count}권`}
                          </small>
                        </Toggle>
                      ))}
                    </div>
                    {ROOM_STAGES[demoStage - 1].range && (
                      <label className='grid grid-cols-[1fr_auto] gap-1'>
                        첫 선반 책 수<output>{demoEarlyCount}권</output>
                        <input
                          type='range'
                          min={1}
                          max={ROOM_STAGES[0].count}
                          value={demoEarlyCount}
                          onChange={(event) =>
                            setDemoEarlyCount(Number(event.target.value))
                          }
                          className='col-span-2 w-full'
                        />
                      </label>
                    )}
                  </div>
                )}
              </Section>

              <Section title='책장 구성'>
                <Options>
                  <Toggle
                    pressed={view === 'room'}
                    onClick={() => setView('room')}
                  >
                    {source === 'demo' ? '성장 단계' : '지금 내 서재'}
                  </Toggle>
                  <Toggle
                    pressed={view === 'wide'}
                    onClick={() => setView('wide')}
                  >
                    11칸 + 양옆 확장
                  </Toggle>
                </Options>
                {view === 'wide' && source === 'demo' && (
                  <label className='mt-2 flex items-center gap-1.5 text-[13px]'>
                    <input
                      type='checkbox'
                      checked={fillSamples}
                      onChange={(event) => setFillSamples(event.target.checked)}
                    />
                    빈 추가 칸에 예시 책 채우기
                  </label>
                )}
              </Section>


              <Section title='시간'>
                <div className='flex items-center justify-between gap-2'>
                  <p
                    className='text-[13px] text-text-body'
                    data-testid='time-label'
                  >
                    <strong className='text-base text-text-strong'>
                      {formatClock(minutes)}
                    </strong>{' '}
                    {TIME_OF_DAY_LABEL[timeOfDayAt(minutes)]}
                  </p>
                  <Toggle
                    pressed={followNow}
                    onClick={() => setFollowNow((value) => !value)}
                  >
                    지금 시각 따라가기
                  </Toggle>
                </div>
                <input
                  type='range'
                  aria-label='시각'
                  min={0}
                  max={1425}
                  step={15}
                  value={minutes - (minutes % 15)}
                  onChange={(event) => {
                    setFollowNow(false);
                    setMinutes(Number(event.target.value));
                  }}
                  className='mt-2 w-full'
                />
                <div className='mt-1 grid grid-cols-4 gap-1.5'>
                  {(
                    [
                      [300, '새벽'],
                      [720, '낮'],
                      [1110, '저녁'],
                      [1380, '밤'],
                    ] as const
                  ).map(([value, label]) => (
                    <Toggle
                      key={value}
                      pressed={
                        !followNow &&
                        timeOfDayAt(minutes) === timeOfDayAt(value)
                      }
                      onClick={() => {
                        setFollowNow(false);
                        setMinutes(value);
                      }}
                    >
                      {label}
                    </Toggle>
                  ))}
                </div>
                <label className='mt-2 flex items-center gap-1.5 text-[13px]'>
                  <input
                    type='checkbox'
                    checked={showClock}
                    onChange={(event) => setShowClock(event.target.checked)}
                  />
                  탁상 시계
                </label>
                {!visitingCat && (
                  <label className='mt-2 flex items-center gap-1.5 text-[13px]'>
                    <input
                      type='checkbox'
                      checked={catRoam}
                      onChange={(event) => setCatRoam(event.target.checked)}
                    />
                    고양이 자리 바꾸기({CAT_ROAM_SECONDS}초마다)
                  </label>
                )}
                {catVisible && (
                  <div role='group' aria-label='고양이 종류' className='mt-2'>
                    <Options>
                      {CAT_APPEARANCES.map(({ id, label }) => (
                        <Toggle
                          key={id}
                          pressed={catAppearance === id}
                          onClick={() => setCatAppearance(id)}
                        >
                          {label}
                        </Toggle>
                      ))}
                    </Options>
                  </div>
                )}
                <label className='mt-2 flex items-center gap-1.5 text-[13px]'>
                  <input
                    type='checkbox'
                    checked={showNewYear}
                    onChange={(event) => setShowNewYear(event.target.checked)}
                  />
                  새해 창문 글씨(12/31~1/7엔 저절로)
                </label>
                <label className='mt-2 flex items-center gap-1.5 text-[13px]'>
                  <input
                    type='checkbox'
                    checked={showCalendar}
                    onChange={(event) => setShowCalendar(event.target.checked)}
                  />
                  벽걸이 달력(다 읽은 날에 도장)
                </label>
                {profilePhoto && (
                  <label className='mt-2 flex items-center gap-1.5 text-[13px]'>
                    <input
                      type='checkbox'
                      checked={showPhoto}
                      onChange={(event) => setShowPhoto(event.target.checked)}
                    />
                    서재에 프로필 사진
                  </label>
                )}
                {profilePhoto && showPhoto && !scene.plan.shelfProfile && (
                  <div className='mt-1.5 grid grid-cols-2 gap-1.5'>
                    {(
                      [
                        ['frame', '나무 액자'],
                        ['cd', 'CD 플레이어'],
                      ] as const
                    ).map(([id, name]) => (
                      <Toggle
                        key={id}
                        pressed={photoStyle === id}
                        onClick={() => setPhotoStyle(id)}
                      >
                        {name}
                      </Toggle>
                    ))}
                  </div>
                )}
              </Section>

              <Section title='책상 위 책'>
                <label className='flex items-center gap-1.5 text-[13px]'>
                  <input
                    type='checkbox'
                    checked={showDeskBooks}
                    disabled={source !== 'mine'}
                    onChange={(event) => setShowDeskBooks(event.target.checked)}
                  />
                  읽는 중·읽고 싶어요 책 쌓아 두기
                </label>
              </Section>

              <Section title='아바타'>
                <Options>
                  {(
                    [
                      ['woman', '여성'],
                      ['man', '남성'],
                      ['none', '아바타 숨기기'],
                    ] as const
                  ).map(([value, label]) => (
                    <Toggle
                      key={value}
                      pressed={avatar === value}
                      onClick={() => setAvatar(value)}
                    >
                      {label}
                    </Toggle>
                  ))}
                </Options>
                {avatar !== 'none' && (
                  <RoomAvatarLookControls
                    avatar={avatar}
                    look={previewAvatarLook}
                    season={season}
                    onChange={setPreviewAvatarLook}
                  />
                )}
              </Section>

              <Section title='책상과 소품'>
                <Options>
                  {(
                    [
                      ['reading', '종이책'],
                      ['ebook', '전자책'],
                      ['computer', '아이맥 세트'],
                    ] as const
                  ).map(([value, label]) => (
                    <Toggle
                      key={value}
                      pressed={deskSetup === value}
                      onClick={() =>
                        setProps((current) => ({
                          ...current,
                          ...DESK_SETUPS[
                            value === 'computer' && currentDeskSetup(current) === value
                              ? 'reading'
                              : value
                          ],
                        }))
                      }
                    >
                      {label}
                    </Toggle>
                  ))}
                </Options>
                <label className='mt-2 flex items-center gap-1.5 text-[13px]'>
                  <input
                    type='checkbox'
                    checked={unlockByRecord}
                    onChange={(event) =>
                      setUnlockByRecord(event.target.checked)
                    }
                  />
                  기록 따라 소품 열기(다 읽은 책 {recordCount}권)
                </label>
                <div className='mt-2 grid grid-cols-2 gap-x-2 sm:grid-cols-3'>
                  {PREVIEW_PROPS.map((part) => {
                    const locked =
                      unlockByRecord &&
                      !(part.id === 'cat' && (hasCatBooks || adoptedHere)) &&
                      !isUnlocked(part.id, recordCount);
                    return (
                      <label
                        key={part.id}
                        className={`flex items-center gap-1.5 py-1 text-[13px] ${locked ? 'text-text-subtle' : ''}`}
                      >
                        <input
                          type='checkbox'
                          data-prop-option={part.id}
                          disabled={locked}
                          checked={!locked && isPropVisible(part, props)}
                          onChange={(event) =>
                            setProps((current) =>
                              toggleProp(current, part.id, event.target.checked)
                            )
                          }
                        />
                        {part.label}
                        {locked && (
                          <span className='text-[11px]'>
                            🔒 {unlockCount(part.id)}권
                          </span>
                        )}
                      </label>
                    );
                  })}
                </div>
              </Section>
            </aside>
          </PreviewSettings>
        )}
    </div>
  );
};

const roomOverlayAction =
  'inline-flex h-8 shrink-0 cursor-pointer items-center justify-center gap-1 rounded-full px-2.5 text-xs font-medium whitespace-nowrap text-white hover:bg-white/15 aria-pressed:bg-white/25 disabled:opacity-50 max-[360px]:px-1.5';

const compactRoomAction = `${roomOverlayAction} max-lg:size-11 max-lg:px-0`;
const roomViewAction =
  'inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-line px-2.5 text-sm text-text-body hover:bg-sunken aria-pressed:border-primary aria-pressed:bg-primary/10 aria-pressed:text-primary';

const PreviewSettings = ({
  presentation,
  onClose,
  children,
}: {
  presentation: GrowingLibraryPreviewProps['presentation'];
  onClose: () => void;
  children: ReactNode;
}) =>
  presentation ? (
    <RoomRecordDialog label='미리보기 설정' onClose={onClose} panel>
      {presentation.settingsIntro}
      <div className='px-4 pb-4'>{children}</div>
    </RoomRecordDialog>
  ) : (
    children
  );

const RoomRecordsHeader = ({ onClose }: { onClose: () => void }) => (
  <div className='flex min-h-12 shrink-0 items-center justify-between gap-3 border-b border-line bg-card pl-4 lg:py-3 lg:pl-5'>
    <h2 className='text-sm font-semibold lg:text-base'>프로필과 독서 기록</h2>
    <div className='shrink-0'>
      <RoomCloseButton label='독서 기록 닫기' onClose={onClose} />
    </div>
  </div>
);

const RoomRecordDialog = ({
  label,
  onClose,
  children,
  panel = false,
  sheet = false,
  bottomSheet = false,
  showHeading = panel,
  previewSheet = false,
  drawerHandle,
  header,
  footer,
  bodyKey,
  restoreFocusRef,
}: {
  label: string;
  onClose: () => void;
  children: ReactNode;
  panel?: boolean;
  sheet?: boolean;
  bottomSheet?: boolean;
  showHeading?: boolean;
  previewSheet?: boolean;
  drawerHandle?: ReactNode;
  header?: ReactNode;
  footer?: ReactNode;
  bodyKey?: string;
  restoreFocusRef?: RefObject<HTMLElement | SVGElement | null>;
}) => {
  const ref = useRef<HTMLDialogElement>(null);
  const pressedBackdrop = useRef(false);
  useEffect(() => {
    const dialog = ref.current;
    const restoreFocusTo = restoreFocusRef?.current;
    dialog?.showModal();
    return () => {
      dialog?.close();
      if (restoreFocusTo) {
        requestAnimationFrame(() => {
          if (
            restoreFocusTo.isConnected &&
            !document.querySelector('dialog:modal')
          ) {
            restoreFocusTo.focus({ preventScroll: true });
          }
        });
      }
    };
  }, [restoreFocusRef]);
  return (
    <dialog
      ref={ref}
      aria-label={label}
      onKeyDown={(event) => {
        if (event.key !== 'Tab' || !restoreFocusRef) return;
        const focusable = Array.from(
          event.currentTarget.querySelectorAll<HTMLElement>(
            'a[href], button, input, select, textarea, summary, [tabindex]'
          )
        ).filter((element) => {
          const disclosure = element.closest('details:not([open])');
          const visibleInDisclosure =
            !disclosure ||
            disclosure.querySelector(':scope > summary')?.contains(element);
          return (
            element.tabIndex >= 0 &&
            !element.matches(':disabled') &&
            element.getClientRects().length > 0 &&
            getComputedStyle(element).visibility === 'visible' &&
            visibleInDisclosure
          );
        });
        const first = focusable[0];
        const last = focusable.at(-1);
        if (event.shiftKey && document.activeElement === first && last) {
          event.preventDefault();
          last.focus();
        } else if (
          !event.shiftKey &&
          document.activeElement === last &&
          first
        ) {
          event.preventDefault();
          first.focus();
        }
      }}
      onPointerDown={(event) => {
        const bounds = event.currentTarget.getBoundingClientRect();
        pressedBackdrop.current =
          event.target === event.currentTarget &&
          (event.clientX < bounds.left ||
            event.clientX >= bounds.right ||
            event.clientY < bounds.top ||
            event.clientY >= bounds.bottom);
      }}
      onClick={(event) => {
        if (pressedBackdrop.current && event.target === event.currentTarget)
          onClose();
        pressedBackdrop.current = false;
      }}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className={
        bottomSheet
          ? 'inset-x-0 top-auto bottom-0 mx-auto mb-0 max-h-[90dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-3xl bg-card pb-[env(safe-area-inset-bottom)] text-text-strong shadow-xl backdrop:bg-black/45 motion-safe:open:animate-in motion-safe:open:slide-in-from-bottom-8 motion-safe:open:duration-200'
          : panel
          ? `inset-y-0 right-0 left-auto m-0 h-dvh max-h-dvh w-full max-w-lg overflow-hidden border-l border-line bg-card text-text-strong shadow-xl open:flex open:flex-col backdrop:bg-black/15 ${previewSheet ? 'gl-settings-drawer max-lg:inset-x-0 max-lg:top-auto max-lg:bottom-0 max-lg:h-[var(--room-settings-height)] max-lg:max-w-none max-lg:rounded-t-2xl max-lg:border-l-0 max-lg:pb-[env(safe-area-inset-bottom)] max-lg:backdrop:bg-transparent' : ''}`
          : `m-auto max-h-[85dvh] w-[calc(100%-2rem)] max-w-[390px] rounded-lg bg-card text-text-strong shadow-xl backdrop:bg-black/45 ${showHeading ? 'overflow-hidden open:flex open:flex-col' : 'overflow-y-auto'} ${sheet ? 'max-sm:mt-auto max-sm:mb-[max(0.75rem,env(safe-area-inset-bottom))] max-sm:max-h-[60dvh]' : ''}`
      }
    >
      {drawerHandle}
      {showHeading && (
        <div className='relative flex min-h-12 shrink-0 items-center border-b border-line bg-card py-2 pr-14 pl-4'>
          <h2 className='text-sm font-semibold'>{label}</h2>
          <div className='absolute top-0.5 right-1.5'>
            <RoomCloseButton label={`${label} 닫기`} onClose={onClose} />
          </div>
        </div>
      )}
      {header}
      {showHeading || panel ? (
        <div key={bodyKey} className='min-h-0 flex-1 overflow-y-auto overscroll-contain'>
          {children}
        </div>
      ) : (
        children
      )}
      {footer && (
        <div className='shrink-0 border-t border-line bg-card px-4 py-2'>
          {footer}
        </div>
      )}
    </dialog>
  );
};

/**
 * 9:16 창 — 확장 모드면 장면이 창보다 넓어지고 가로로 민다.
 *
 * 폰: 브라우저 기본 가로 스크롤(overflow-x)을 그대로 쓴다. 손가락으로 밀면 관성까지 브라우저가 처리한다.
 * PC: 마우스로는 가로 스크롤이 어려워 끌어서 옮기기(pointer capture)와 위치 버튼을 더했다.
 */
const Panorama = ({
  frameLedges,
  wide,
  label,
  immersive,
  mobileLive,
  fit,
  frameWindow,
  fitWidth,
  cameraPanelWidth,
  zoom,
  cameraReset,
  onZoomChange,
  keepGoalInView,
  insertingBook,
  expandingFrom,
  onPlacementEnd,
  mapArrivalRoomId,
  onTasteSelect,
  bookToFind,
  onShelfBookMissing,
  onShelfBookFocusEnd,
  surround,
  toolbarActions,
  showToolbar,
  viewOptionsTrigger,
  viewOptions,
  timeControl,
  customizeAction,
  children,
}: {
  wide: boolean;
  immersive: boolean;
  mobileLive: boolean;
  fit: boolean;
  frameWindow: boolean;
  frameLedges: boolean;
  fitWidth: boolean;
  cameraPanelWidth?: string;
  zoom: number;
  cameraReset: number;
  onZoomChange?: (zoom: number, fit: boolean) => void;
  keepGoalInView: boolean;
  insertingBook?: ShelfBook;
  expandingFrom?: RoomPlan;
  onPlacementEnd: (id: string) => void;
  mapArrivalRoomId?: string;
  onTasteSelect: (id: TasteEvidenceId, opener: SVGGElement) => void;
  bookToFind?: ShelfBook;
  onShelfBookMissing: (id: string) => void;
  onShelfBookFocusEnd: () => void;
  surround: string;
  toolbarActions?: ReactNode;
  showToolbar: boolean;
  viewOptionsTrigger: RefObject<HTMLButtonElement | null>;
  viewOptions?: (close: () => void) => ReactNode;
  timeControl?: ReactNode;
  customizeAction?: ReactNode;
  label: string;
  children: ReactNode;
}) => {
  const topEdgeRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const artRef = useRef<HTMLDivElement>(null);
  const centerScale = useRef<number>(undefined);
  const zoomAnchor = useRef<{ x: number; y: number; viewportX: number; viewportY: number }>(undefined);
  const lastCameraReset = useRef(cameraReset);
  const zoomState = useRef({ zoom, fit, onZoomChange });
  const canPinch = immersive && Boolean(onZoomChange);
  useLayoutEffect(() => {
    zoomState.current = { zoom, fit, onZoomChange };
  }, [zoom, fit, onZoomChange]);
  const dragRef = useRef<{
    id: number;
    x: number;
    y: number;
    left: number;
    top: number;
    maxLeft: number;
    maxTop: number;
    pending?: { left: number; top: number };
  } | null>(null);
  const [selected, setSelected] = useState(0.5);
  const [showViewOptions, setShowViewOptions] = useState(false);
  const windowPositionRef = useRef(0.5);
  const windowTopRef = useRef<number | undefined>(undefined);
  const suppressClick = useRef(false);
  const canPan = immersive ? !fit : wide;
  const widthRatio = wide ? PANORAMA_WIDTH / SCENE_WIDTH : 1;
  // 긴 휴대폰에서도 첫 선반의 왼쪽 끝과 창이 함께 보이게 한다.
  const viewportZoom = frameLedges ? 'min(136cqw, var(--room-viewport-zoom, 65cqh))' : 'var(--room-viewport-zoom, 65cqh)';
  const zoomWidth = `max(${wide ? 100 : 116}cqw, ${viewportZoom})`;
  const focusWidth = `calc((100cqh - var(--room-camera-clearance, ${ROOM_TOOLBAR_CLEARANCE}px) - ${ROOM_FLOOR_CLEARANCE}px) * ${SCENE_WIDTH} / ${ROOM_FOCUS_BOTTOM - WINDOW_FRAME.y})`;
  // Keep the preview's zoom when the settings panel opens and closes.
  const cameraWidth = cameraPanelWidth
    ? `min(100cqw, calc(100vw - ${cameraPanelWidth}))`
    : '100cqw';
  const availableWidth = `calc(${cameraWidth} / ${widthRatio})`;
  const windowWidth = `max(56.25cqh, ${focusWidth})`;
  const baseWidth = fitWidth
    ? `min(${availableWidth}, ${windowWidth})`
    : frameWindow
      ? `min(${zoomWidth}, ${windowWidth})`
      : zoomWidth;

  const stepZoom = (direction: -1 | 1) => {
    const frame = frameRef.current;
    const art = artRef.current;
    if (!onZoomChange || !frame || !art) return;
    if (direction === -1 && (fit || zoom === 1)) return;
    const nextZoom = fit ? 1 : Math.min(MAX_ROOM_ZOOM, Math.max(1, zoom + direction * 0.25));
    if (nextZoom === 1) {
      onZoomChange(1, false);
      return;
    }
    const viewport = frame.getBoundingClientRect();
    const scene = art.getBoundingClientRect();
    zoomAnchor.current = {
      x: (viewport.left + frame.clientWidth / 2 - scene.left) / scene.width,
      y: (viewport.top + frame.clientHeight / 2 - scene.top) / scene.height,
      viewportX: frame.clientWidth / 2,
      viewportY: frame.clientHeight / 2,
    };
    onZoomChange(nextZoom, false);
  };

  const zoomFromKeyboard = (event: ReactKeyboardEvent<HTMLElement>) => {
    if (
      !onZoomChange || event.altKey || event.ctrlKey || event.metaKey || event.nativeEvent.isComposing ||
      event.defaultPrevented || !event.currentTarget.contains(event.target as Node) ||
      (event.target as HTMLElement).closest('input, textarea, select, [contenteditable="true"]')
    ) return;
    if (event.key !== '+' && event.key !== '-') return;
    event.preventDefault();
    stepZoom(event.key === '+' ? 1 : -1);
  };

  const goTo = useCallback((next: number, smooth = false) => {
    const frame = frameRef.current;
    if (!frame) return;
    const target = next === 0.5 ? windowPositionRef.current : next;
    const left = target * (frame.scrollWidth - frame.clientWidth);
    const reduce = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    frame.scrollTo({
      left,
      top: next === 0.5 ? windowTopRef.current : undefined,
      behavior: smooth && !reduce ? 'smooth' : 'auto',
    });
    setSelected(next);
  }, [setSelected]);

  useEffect(() => {
    const frame = frameRef.current;
    const art = artRef.current;
    if (!immersive || !frame || !art) return;
    let pending: { scale: number; x: number; y: number } | undefined;
    let paint: number | undefined;
    let gestureScale: number | undefined;
    const apply = () => {
      paint = undefined;
      if (!pending) return;
      const { scale, x, y } = pending;
      pending = undefined;
      const { zoom: current, fit, onZoomChange: resize } = zoomState.current;
      if (!resize || (fit && scale <= 1)) return;
      const next = Math.round(Math.min(MAX_ROOM_ZOOM, Math.max(1, current * scale)) * 1000) / 1000;
      if (!fit && next === current) return;
      const viewport = frame.getBoundingClientRect();
      const scene = art.getBoundingClientRect();
      zoomAnchor.current = {
        x: (x - scene.left) / scene.width,
        y: (y - scene.top) / scene.height,
        viewportX: x - viewport.left,
        viewportY: y - viewport.top,
      };
      resize(next, false);
    };
    const queue = (scale: number, x: number, y: number) => {
      pending = { scale: (pending?.scale ?? 1) * scale, x, y };
      if (paint === undefined) paint = requestAnimationFrame(apply);
    };
    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey) return;
      if (event.cancelable) event.preventDefault();
      if (gestureScale !== undefined) return;
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? frame.clientHeight : 1;
      const delta = Math.max(-160, Math.min(160, event.deltaY * unit));
      queue(Math.exp(-delta * 0.008), event.clientX, event.clientY);
    };
    // Desktop Safari can report a trackpad pinch as gesture events instead of a wheel.
    const onDesktopGesture = (event: Event) => {
      if (!window.matchMedia('(pointer: fine)').matches) return;
      const { scale, clientX, clientY } = event as MouseEvent & { scale: number };
      if (!(scale > 0)) return;
      if (event.cancelable) event.preventDefault();
      const previous = gestureScale ?? 1;
      gestureScale = scale;
      if (event.type === 'gesturestart') return;
      const viewport = frame.getBoundingClientRect();
      queue(
        scale / previous,
        Number.isFinite(clientX) ? clientX : viewport.left + viewport.width / 2,
        Number.isFinite(clientY) ? clientY : viewport.top + viewport.height / 2
      );
    };
    const endDesktopGesture = () => { gestureScale = undefined; };
    frame.addEventListener('wheel', onWheel, { passive: false });
    frame.addEventListener('gesturestart', onDesktopGesture, { passive: false });
    frame.addEventListener('gesturechange', onDesktopGesture, { passive: false });
    frame.addEventListener('gestureend', endDesktopGesture);
    return () => {
      frame.removeEventListener('wheel', onWheel);
      frame.removeEventListener('gesturestart', onDesktopGesture);
      frame.removeEventListener('gesturechange', onDesktopGesture);
      frame.removeEventListener('gestureend', endDesktopGesture);
      if (paint !== undefined) cancelAnimationFrame(paint);
    };
  }, [immersive]);

  useEffect(() => {
    const frame = frameRef.current;
    const art = artRef.current;
    if (!canPinch || !frame || !art) return;

    const pointsOf = ({ touches }: TouchEvent) => {
      const [a, b] = Array.from(touches);
      if (!a || !b) return;
      return {
        distance: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
        x: (a.clientX + b.clientX) / 2,
        y: (a.clientY + b.clientY) / 2,
      };
    };
    let gesture: { distance: number; zoom: number; x: number; y: number } | undefined;
    let pending: ReturnType<typeof pointsOf>;
    let paint: number | undefined;
    let pinching = false;
    let preview: DOMRect | undefined;

    const clearPreview = () => {
      if (!preview) return;
      art.style.removeProperty('scale');
      art.style.removeProperty('translate');
      art.style.removeProperty('transform-origin');
      art.style.removeProperty('will-change');
      preview = undefined;
    };
    const apply = (finish = false) => {
      paint = undefined;
      if (!gesture || !pending) return;
      const { fit, onZoomChange: resize, zoom: current } = zoomState.current;
      const bounds = frame.getBoundingClientRect();
      const anchor = {
        x: gesture.x,
        y: gesture.y,
        viewportX: pending.x - bounds.left,
        viewportY: pending.y - bounds.top,
      };
      const ratio = pending.distance / gesture.distance;
      const next =
        Math.round(Math.min(MAX_ROOM_ZOOM, Math.max(1, gesture.zoom * ratio)) * 1000) / 1000;
      if (fit && ratio < 1.04) return;
      // 전체 구도에서 나올 때만 기준 폭을 먼저 계산한다. 이후에는 손을 뗄 때까지
      // SVG 크기와 스크롤을 유지해 수백 권의 책을 매 프레임 다시 배치하지 않는다.
      if (!fit && !finish) {
        if (!preview) {
          preview = art.getBoundingClientRect();
          art.style.transformOrigin = '0 0';
          art.style.willChange = 'transform';
        }
        const scale = next / current;
        const left = pinchOffset(anchor.viewportX, anchor.x, preview.width * scale, bounds.width);
        const top = pinchOffset(anchor.viewportY, anchor.y, preview.height * scale, bounds.height);
        art.style.translate = `${bounds.left + left - preview.left}px ${bounds.top + top - preview.top}px`;
        art.style.scale = String(scale);
        return;
      }
      if (current === next && !fit) {
        const scene = art.getBoundingClientRect();
        frame.scrollBy({
          left: scene.left + scene.width * anchor.x - pending.x,
          top: scene.top + scene.height * anchor.y - pending.y,
        });
      } else if (resize) {
        zoomAnchor.current = anchor;
        resize(next, false);
      }
    };
    const start = (event: TouchEvent) => {
      if (event.touches.length === 1) {
        suppressClick.current = false;
        pinching = false;
      }
      if (event.touches.length !== 2 || gesture) return;
      const points = pointsOf(event);
      if (!points || points.distance < 1) return;
      warmRoomOriginals(art);
      if (event.cancelable) event.preventDefault();
      const scene = art.getBoundingClientRect();
      gesture = {
        distance: points.distance,
        zoom: zoomState.current.zoom,
        x: (points.x - scene.left) / scene.width,
        y: (points.y - scene.top) / scene.height,
      };
      pinching = true;
      suppressClick.current = true;
    };
    const move = (event: TouchEvent) => {
      if (!pinching) return;
      if (event.cancelable) event.preventDefault();
      pending = pointsOf(event);
      if (pending && paint === undefined) paint = requestAnimationFrame(() => apply());
    };
    const end = (event: TouchEvent) => {
      if (event.touches.length >= 2) return;
      if (paint !== undefined) cancelAnimationFrame(paint);
      clearPreview();
      if (pending) flushSync(() => apply(true));
      pending = undefined;
      gesture = undefined;
      if (pinching && event.cancelable) event.preventDefault();
      if (!event.touches.length) pinching = false;
    };

    frame.addEventListener('touchstart', start, { passive: false });
    frame.addEventListener('touchmove', move, { passive: false });
    frame.addEventListener('touchend', end, { passive: false });
    frame.addEventListener('touchcancel', end);
    return () => {
      clearPreview();
      frame.removeEventListener('touchstart', start);
      frame.removeEventListener('touchmove', move);
      frame.removeEventListener('touchend', end);
      frame.removeEventListener('touchcancel', end);
      if (paint !== undefined) cancelAnimationFrame(paint);
    };
  }, [canPinch]);

  // Position the scrollable room before the first client paint.
  useLayoutEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    frame.style.setProperty('--room-initial-transform', 'none');
    const resetCamera = () => {
      const toolbarClearance =
        topEdgeRef.current?.offsetHeight || ROOM_TOOLBAR_CLEARANCE;
      const travel = frame.scrollWidth - frame.clientWidth;
      const viewport = frame.getBoundingClientRect();
      const goal =
        keepGoalInView && immersive && !fit
          ? frame.querySelector('[data-prop="reading-goal"]')
          : null;
      const goalLeft = goal
        ? goal.getBoundingClientRect().left - viewport.left + frame.scrollLeft
        : null;
      const goalPosition =
        travel > 0 && goalLeft !== null
          ? Math.min(0.5, Math.max(0, (goalLeft - 8) / travel))
          : 0.5;
      const sceneMatrix = frame.querySelector('svg')?.getScreenCTM();
      const windowMatrix =
        goalPosition < 0.5 && frame.clientWidth < 640 ? sceneMatrix : null;
      // Leave 1px at the right edge to allow for scroll rounding on phones.
      const minimumWindowPosition = windowMatrix
        ? Math.min(
            0.5,
            ((WINDOW_FRAME.x + WINDOW_FRAME.w) * windowMatrix.a +
              windowMatrix.e -
              viewport.right +
              frame.scrollLeft +
              1) /
              travel
          )
        : 0;
      windowPositionRef.current = frame.clientWidth < 640
        ? 0.5
        : Math.max(goalPosition, minimumWindowPosition);
      const verticalTravel = frame.scrollHeight - frame.clientHeight;
      const defaultTop = immersive && !fit ? verticalTravel * 0.68 : 0;
      windowTopRef.current = undefined;
      if (immersive && !fit && sceneMatrix) {
        const windowTop =
          WINDOW_FRAME.y * sceneMatrix.d +
          sceneMatrix.f -
          viewport.top +
          frame.scrollTop;
        const latestTop = windowTop - toolbarClearance;
        const phoneViewport = frame.clientWidth < 640;
        const preferredTop = phoneViewport
          ? windowTop - Math.max(toolbarClearance + 44, frame.clientHeight * 0.13)
          : defaultTop;
        const bottom = frameWindow || phoneViewport
          ? ROOM_FOCUS_BOTTOM + ROOM_FLOOR_CLEARANCE / sceneMatrix.d
          : WINDOW_FRAME.y + WINDOW_FRAME.h;
        const earliestTop = Math.min(
          latestTop,
          windowTop +
            (bottom - WINDOW_FRAME.y) * sceneMatrix.d -
            frame.clientHeight
        );
        windowTopRef.current = Math.max(
          0,
          Math.min(
            verticalTravel,
            Math.min(Math.max(preferredTop, earliestTop), latestTop)
          )
        );
      }
      const anchor = lastCameraReset.current === cameraReset ? zoomAnchor.current : undefined;
      lastCameraReset.current = cameraReset;
      zoomAnchor.current = undefined;
      const scene = artRef.current?.getBoundingClientRect();
      if (anchor && scene) {
        frame.scrollBy({
          left: scene.left + scene.width * anchor.x - viewport.left - anchor.viewportX,
          top: scene.top + scene.height * anchor.y - viewport.top - anchor.viewportY,
        });
      } else {
        goTo(0.5);
        if (windowTopRef.current === undefined) frame.scrollTop = defaultTop;
      }
      if (!wide) {
        centerScale.current = frame.querySelector('svg')?.getScreenCTM()?.a;
      }
    };
    resetCamera();
    if (!immersive) return;
    let width = frame.clientWidth;
    let height = frame.clientHeight;
    const observer = new ResizeObserver(() => {
      if (frame.clientWidth === width && frame.clientHeight === height) return;
      width = frame.clientWidth;
      height = frame.clientHeight;
      resetCamera();
    });
    observer.observe(frame);
    return () => observer.disconnect();
  }, [wide, immersive, fit, frameWindow, fitWidth, zoom, cameraReset, keepGoalInView, goTo]);

  useLayoutEffect(() => {
    if (!insertingBook) return;
    const frame = frameRef.current;
    const book = frame?.querySelector<SVGGElement>('[data-book-inserting]');
    if (!frame || !book) {
      onPlacementEnd(insertingBook.id);
      return;
    }
    const reduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    const finish = () => onPlacementEnd(insertingBook.id);
    let stopInsertion: (() => void) | undefined;
    const place = () => {
      const item = book.getBoundingClientRect();
      const viewport = frame.getBoundingClientRect();
      if (item.left < viewport.left + 16 || item.right > viewport.right - 16) {
        frame.scrollLeft +=
          item.left + item.width / 2 - (viewport.left + viewport.width / 2);
      }
      if (item.top < viewport.top + 48 || item.bottom > viewport.bottom - 16) {
        frame.scrollTop +=
          item.top + item.height / 2 - (viewport.top + viewport.height / 2);
      }
      if (reduced) finish();
      else {
        stopInsertion = animateShelfInsertion(
          frame,
          book,
          insertingBook,
          finish
        );
      }
    };

    const art = artRef.current;
    const stopExpansion =
      !reduced && expandingFrom && art
        ? animateRoomExpansion({
            frame,
            art,
            inserting: book,
            before: expandingFrom,
            previousScale:
              centerScale.current ??
              Math.min(
                frame.clientWidth / SCENE_WIDTH,
                frame.clientHeight / SCENE_HEIGHT
              ),
            onSettled: place,
            onSkip: finish,
          })
        : undefined;
    if (!stopExpansion) place();
    return () => {
      stopExpansion?.();
      stopInsertion?.();
    };
  }, [insertingBook, onPlacementEnd, wide, fit, expandingFrom]);

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame || !canPan) return;
    let dragFrame: number | null = null;

    const applyDrag = () => {
      dragFrame = null;
      const drag = dragRef.current;
      if (drag?.pending) {
        frame.scrollTo(drag.pending);
        drag.pending = undefined;
      }
    };
    const finishDrag = (pointerId: number) => {
      const drag = dragRef.current;
      if (drag?.id !== pointerId) return;
      if (dragFrame !== null) cancelAnimationFrame(dragFrame);
      dragFrame = null;
      dragRef.current = null;
      frame.style.cursor = 'grab';
      if (drag.pending) frame.scrollTo(drag.pending);
    };
    const onDown = (event: PointerEvent) => {
      suppressClick.current = false;
      if (event.pointerType !== 'mouse' || event.button !== 0) return;
      dragRef.current = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        left: frame.scrollLeft,
        top: frame.scrollTop,
        maxLeft: frame.scrollWidth - frame.clientWidth,
        maxTop: frame.scrollHeight - frame.clientHeight,
      };
    };
    const onMove = (event: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag || drag.id !== event.pointerId) return;
      const dx = event.clientX - drag.x;
      const dy = immersive ? event.clientY - drag.y : 0;
      if (!suppressClick.current) {
        if (Math.hypot(dx, dy) < 6) return;
        suppressClick.current = true;
        frame.setPointerCapture(event.pointerId);
        frame.style.cursor = 'grabbing';
      }
      drag.pending = {
        left: Math.min(drag.maxLeft, Math.max(0, drag.left - dx)),
        top: Math.min(drag.maxTop, Math.max(0, drag.top - dy)),
      };
      if (dragFrame === null) {
        dragFrame = requestAnimationFrame(applyDrag);
      }
    };
    const onEnd = (event: PointerEvent) => finishDrag(event.pointerId);
    const onLeave = () => {
      if (!suppressClick.current) dragRef.current = null;
    };

    frame.addEventListener('pointerdown', onDown);
    frame.addEventListener('pointermove', onMove, true);
    frame.addEventListener('pointerup', onEnd);
    frame.addEventListener('pointercancel', onEnd);
    frame.addEventListener('pointerleave', onLeave);
    frame.addEventListener('lostpointercapture', onEnd);
    return () => {
      frame.removeEventListener('pointerdown', onDown);
      frame.removeEventListener('pointermove', onMove, true);
      frame.removeEventListener('pointerup', onEnd);
      frame.removeEventListener('pointercancel', onEnd);
      frame.removeEventListener('pointerleave', onLeave);
      frame.removeEventListener('lostpointercapture', onEnd);
      if (dragFrame !== null) cancelAnimationFrame(dragFrame);
      dragRef.current = null;
      suppressClick.current = false;
    };
  }, [canPan, immersive]);

  return (
    <>
      {immersive && (
        <div ref={topEdgeRef} className='gl-room-top-edge'>
          {showToolbar && (
            <nav
              aria-label='서재 보기'
              onKeyDown={zoomFromKeyboard}
              className='flex items-center gap-0.5 rounded-full border border-white/40 bg-[#233343] p-0.5 max-lg:max-w-[calc(100%-1rem)] max-lg:gap-0 lg:absolute lg:top-3 lg:left-1/2 lg:z-10 lg:-translate-x-1/2'
            >
              {toolbarActions}
              {onZoomChange && (
                <div role='group' aria-label='서재 배율' className='hidden shrink-0 items-center [@media(pointer:fine)]:flex'>
                  <button
                    className={compactRoomAction}
                    type='button'
                    aria-label='서재 축소'
                    title='서재 축소'
                    onClick={() => stepZoom(-1)}
                    disabled={fit || zoom === 1}
                  >
                    <Minus size={14} aria-hidden='true' />
                  </button>
                  <button
                    className={compactRoomAction}
                    type='button'
                    aria-label='서재 확대'
                    title='서재 확대'
                    onClick={() => stepZoom(1)}
                    disabled={!fit && zoom >= MAX_ROOM_ZOOM}
                  >
                    <Plus size={14} aria-hidden='true' />
                  </button>
                </div>
              )}
              {timeControl}
              {customizeAction}
              {viewOptions && (
                <Popover open={showViewOptions} onOpenChange={setShowViewOptions}>
                  <PopoverTrigger
                    ref={viewOptionsTrigger}
                    type='button'
                    aria-label='서재 보기 옵션'
                    title='서재 보기 옵션'
                    className={compactRoomAction}
                  >
                    <SlidersHorizontal size={16} aria-hidden='true' />
                  </PopoverTrigger>
                  <PopoverContent
                    aria-label='서재 보기 옵션'
                    align='end'
                    sideOffset={8}
                    collisionPadding={12}
                    onCloseAutoFocus={(event) => {
                      if (document.querySelector('dialog:modal')) event.preventDefault();
                    }}
                    className='grid w-[min(19rem,calc(100vw-1.5rem))] gap-2 rounded-2xl border-line p-3 motion-reduce:animate-none'
                  >
                    {viewOptions(() => setShowViewOptions(false))}
                  </PopoverContent>
                </Popover>
              )}
            </nav>
          )}
        </div>
      )}
      <div
        ref={frameRef}
        tabIndex={canPan || (immersive && onZoomChange) ? 0 : -1}
        onKeyDown={zoomFromKeyboard}
        role='region'
        aria-label={
          canPan
            ? `${label} · ${immersive ? '상하좌우로' : '옆으로'} 밀어서 보세요`
            : label
        }
        data-testid='library-frame'
        data-expanded={wide}
        className={
          immersive
            ? 'gl-room-frame relative h-full w-full overflow-auto [scrollbar-width:none] focus-visible:outline-2 [&::-webkit-scrollbar]:hidden'
            : 'aspect-[9/16] w-full max-w-[390px] overflow-x-auto overflow-y-hidden rounded-[5px] bg-[#d7e7f6] [scrollbar-width:none] focus-visible:outline-2 focus-visible:outline-offset-2 md:max-w-[clamp(0px,calc((100dvh-10rem)*0.5625),390px)] [&::-webkit-scrollbar]:hidden'
        }
        style={{
          backgroundColor: immersive ? surround : undefined,
          overscrollBehavior: immersive ? 'none' : undefined,
          overscrollBehaviorX: 'none',
          touchAction: 'pan-x pan-y',
          cursor: canPan ? 'grab' : undefined,
        }}
        onScroll={(event) => {
          const frame = event.currentTarget;
          const travel = frame.scrollWidth - frame.clientWidth;
          if (!immersive && canPan && travel > 0)
            setSelected(
              viewpointAt(frame.scrollLeft / travel, windowPositionRef.current)
            );
        }}
        onClickCapture={(event) => {
          if (suppressClick.current && event.detail > 0) {
            event.stopPropagation();
            suppressClick.current = false;
          }
        }}
      >
        {immersive && <script dangerouslySetInnerHTML={{ __html: ROOM_FIRST_TAP }} />}
        <div
          ref={artRef}
          className={`pointer-events-none select-none ${immersive ? 'gl-room-art relative mx-auto w-[calc(var(--room-width)*var(--room-ratio))] [height:calc(var(--room-width)*16/9)] [margin-top:max(0px,calc((100cqh-var(--room-width)*16/9)/2))] max-sm:[--room-viewport-zoom:70cqh] @max-[640px]:[--room-initial-y:var(--room-mobile-y)]' : 'h-full'}`}
          style={
            immersive
              ? ({
                  '--room-width': fit
                    ? `min(${availableWidth}, 56.25cqh)`
                    : `calc(${baseWidth} * ${zoom})`,
                  '--room-ratio': widthRatio,
                  // 첫 렌더에서도 resetCamera와 같은 창·러그 기준으로 모바일 구도를 잡는다.
                  '--room-window-y': `calc(var(--room-width) * ${WINDOW_FRAME.y} / ${SCENE_WIDTH})`,
                  '--room-floor-y': `calc(var(--room-width) * ${ROOM_FOCUS_BOTTOM} / ${SCENE_WIDTH} + ${ROOM_FLOOR_CLEARANCE}px)`,
                  '--room-travel': 'max(0px, calc(var(--room-width) * 16 / 9 - 100cqh))',
                  '--room-preferred': 'calc(var(--room-window-y) - max(var(--room-camera-clearance) + 44px, 13cqh))',
                  '--room-latest': 'calc(var(--room-window-y) - var(--room-camera-clearance))',
                  '--room-mobile-y': 'calc(-1 * clamp(0px, min(var(--room-latest), max(var(--room-preferred), var(--room-floor-y) - 100cqh)), var(--room-travel)))',
                  transform: fit
                    ? undefined
                    : 'var(--room-initial-transform, translate(calc((100cqw - var(--room-width) * var(--room-ratio)) / 2), var(--room-initial-y, calc((100cqh - var(--room-width) * 16 / 9) * .68))))',
                } as CSSProperties)
              : { width: `${widthRatio * 100}%` }
          }
        >
          <RoomMedia.Provider value={!mobileLive ? 'original' : zoom > 1 ? 'zoom' : 'mobile'}>
            {children}
          </RoomMedia.Provider>
          {bookToFind && (
            <ShelfBookFocus
              book={bookToFind}
              frame={frameRef}
              art={artRef}
              onMissing={onShelfBookMissing}
              onFinish={onShelfBookFocusEnd}
              overview={fit}
            />
          )}
        </div>
      </div>
      {mapArrivalRoomId && (
        <MapArrivalHint
          roomId={mapArrivalRoomId}
          frame={frameRef}
          onOpen={(opener) => onTasteSelect('travel-map', opener)}
        />
      )}
      {!immersive && canPan && (
          <nav
            aria-label='서재 위치'
            className='grid w-full max-w-[390px] grid-cols-[1fr_.8fr_1fr] gap-1.5'
          >
            {VIEWPOINTS.map((item) => (
              <Toggle
                key={item.value}
                pressed={selected === item.value}
                onClick={() => goTo(item.value, true)}
              >
                {item.label}
              </Toggle>
            ))}
          </nav>
        )}
    </>
  );
};

const Section = ({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) => (
  <section className='border-t border-line pt-3 first:border-t-0 first:pt-0'>
    <h2 className='mb-2 text-base font-semibold text-text-strong'>{title}</h2>
    {children}
  </section>
);

const Options = ({ children }: { children: ReactNode }) => (
  <div className='flex flex-wrap gap-1.5'>{children}</div>
);

/** 받침 따라 이/가 — "고양이가", "화분이" */
const withSubject = (word: string) => {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  const hasFinal = code >= 0 && code <= 11171 && code % 28 !== 0;
  return `${word}${hasFinal ? '이' : '가'}`;
};

const Toggle = ({
  pressed,
  onClick,
  disabled,
  align = 'center',
  children,
}: {
  pressed: boolean;
  onClick: () => void;
  disabled?: boolean;
  align?: 'center' | 'left';
  children: ReactNode;
}) => (
  <button
    type='button'
    aria-pressed={pressed}
    disabled={disabled}
    onClick={onClick}
    className={`min-w-0 rounded-md border px-2.5 py-2 text-[13px] transition-colors disabled:cursor-default disabled:opacity-55 ${
      align === 'left' ? 'text-left' : 'text-center'
    } ${
      pressed
        ? 'border-primary bg-primary/10 font-semibold text-text-strong'
        : 'border-line bg-sunken text-text-body hover:border-primary/50'
    }`}
  >
    {children}
  </button>
);
