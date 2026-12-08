'use client';

import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import {
  BACKGROUND_PLACES,
  BACKGROUND_SEASONS,
  type BackgroundPlace,
  type BackgroundSeason,
  backgroundUrl,
  nextSeason,
  timedBackgroundUrl,
} from '../config/backgrounds';
import { sceneAssets } from '../config/sceneAssets';
import { exportSceneImage } from '../lib/exportSceneImage';
import { recordTimelapse } from '../lib/recordTimelapse';
import { doneDaysIn } from '../model/calendar';
import { CAT_ROAM_SECONDS, CAT_ROAMS, catPlacement } from '../model/catSpot';
import {
  isUnlocked,
  lockedProps,
  nextMilestone,
  unlockCount,
  unlockedBetween,
} from '../model/milestones';
import {
  currentDeskSetup,
  DEFAULT_PROPS,
  DESK_SETUPS,
  type DeskSetup,
  isPropVisible,
  toggleProp,
} from '../model/props';
import {
  ORIGINAL_HUE,
  ROOM_THEME_PRESETS,
  type RoomTheme,
} from '../model/roomTheme';
import { seasonOfMonth, WEATHER_LABEL, weatherKind } from '../model/season';
import {
  ROOM_STAGES,
  roomPlan,
  type ShelfBook,
  stageForBooks,
  widePlan,
} from '../model/shelfLayout';
import {
  nextTaste,
  TASTE_GENRE,
  TASTE_LABEL,
  unlockedTastes,
} from '../model/tasteProps';
import {
  demoYear,
  isOnShelfBy,
  stepLabel,
  TIMELAPSE_FRAMES,
  TIMELAPSE_NIGHT_MINUTES,
  TIMELAPSE_STEPS,
  yearSummary,
} from '../model/timelapse';
import {
  formatClock,
  seoulMinutes,
  TIME_OF_DAY_LABEL,
  timeOfDayAt,
} from '../model/timeOfDay';
import { type DemoBookJson, toDemoShelfBook } from '../model/toShelfBook';
import { BookDetailCard } from './BookDetailCard';
import { DESK_STACK_MAX, FLOOR_STACK_MAX } from './DeskBooks';
import {
  type AvatarChoice,
  LibraryScene,
  PANORAMA_WIDTH,
  SCENE_WIDTH,
} from './LibraryScene';
import {
  type GuestNote,
  GuestNotes,
  NOTE_MAX,
  TimelapseBadge,
  YearRecap,
} from './SceneOverlays';

import type { ShareCardInfo } from '../model/shareCard';

type GrowingLibraryPreviewProps = {
  /** 선반에 꽂을 실제 책(먼저 다 읽은 책부터). 공개 범위 규칙은 서버에서 이미 적용됐다 */
  books: ShelfBook[];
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
  initialRainy: boolean;
  /** 서버가 정한 오늘(서울) — 벽걸이 달력 */
  initialDate: { month: number; day: number };
  /** 서재 주인 프로필 사진 — 왼쪽 벽 액자 */
  profilePhoto: string | null;
  /** 방문자 규칙으로 본 경우(주인이 아님) — 가린 비공개 책이 섞여 있다 */
  visitorView: boolean;
  /** 공유 카드 글자(이름·올해 권수·올해의 책) — 서버가 실제 책으로 계산한다 */
  card: ShareCardInfo;
  /** 읽는 중(먼저 시작한 책부터)·읽고 싶어요 책 — 책상 위·옆 더미 */
  deskBooks: { reading: ShelfBook[]; wanted: ShelfBook[] };
};

type Source = 'mine' | 'demo';
type View = 'room' | 'wide';

const DEMO_URL = '/images/library-preview/demo-books.json';
const SEASON_INTERVAL_MS = 2200;
const VIEWPOINTS = [
  { value: 0, label: '왼쪽 책장' },
  { value: 0.5, label: '창가' },
  { value: 1, label: '오른쪽 책장' },
] as const;

/**
 * 자라는 서재 미리보기 — 장면 + 조작 패널.
 *
 * 상태는 전부 이 화면 안(useState)에만 둔다. 설정 저장(배경·소품을 다음 방문에도 유지)은 후속 범위라
 * 새로고침하면 처음으로 돌아간다(HJ, 2026-12-07).
 */
/** 미리보기용 1년치 예시 쪽지 — 돌려보기에서 달마다 쌓이는 모습을 보려고(저장되지 않는다) */
const SAMPLE_NOTES: GuestNote[] = [
  { id: 's1', name: '지은', text: '새해 첫 책 뭐야?', month: 1 },
  { id: 's2', name: '민수', text: '책장 예쁘다!', month: 3 },
  { id: 's3', name: '하나', text: '이 책 나도 읽었어', month: 5 },
  { id: 's4', name: '도윤', text: '여름에 읽기 좋은 책 추천해 줘', month: 7 },
  { id: 's5', name: '서연', text: '고양이 너무 귀여워', month: 9 },
  { id: 's6', name: '익명', text: '올해도 수고했어요', month: 11 },
].map((note) => ({ ...note, attached: true }));

export const GrowingLibraryPreview = ({
  books,
  ownerName,
  visitorView,
  initialMinutes,
  initialSeason,
  initialNewYear,
  initialRainy,
  initialDate,
  profilePhoto,
  card,
  deskBooks,
}: GrowingLibraryPreviewProps) => {
  const figureRef = useRef<HTMLElement>(null);
  const [showCard, setShowCard] = useState(false);
  const [saving, setSaving] = useState<'idle' | 'saving' | 'failed'>('idle');
  const saveImage = async () => {
    const svg = figureRef.current?.querySelector('svg');
    if (!svg) return;
    setSaving('saving');
    try {
      await exportSceneImage(svg, {
        filename: `page0127-${card.ownerName}-서재.png`,
      });
      setSaving('idle');
    } catch {
      setSaving('failed');
    }
  };
  const [source, setSource] = useState<Source>('mine');
  const [view, setView] = useState<View>('room');
  const [demoBooks, setDemoBooks] = useState<ShelfBook[] | null>(null);
  const [demoError, setDemoError] = useState(false);
  const [demoStage, setDemoStage] = useState(1);
  const [demoEarlyCount, setDemoEarlyCount] = useState(1);
  const [fillSamples, setFillSamples] = useState(true);
  const [avatar, setAvatar] = useState<AvatarChoice>('woman');
  // 재미나이로 받은 그림(창밖 시간대 4장·여성 아바타 고해상도) 비교용 스위치
  const [geminiArt, setGeminiArt] = useState(true);
  const [themeId, setThemeId] = useState('blue');
  const [customHue, setCustomHue] = useState(ORIGINAL_HUE);
  const theme: RoomTheme =
    themeId === 'custom'
      ? { hue: customHue - ORIGINAL_HUE, saturate: 1, brightness: 1 }
      : ROOM_THEME_PRESETS.find((preset) => preset.id === themeId)!.theme;
  const [props, setProps] = useState(DEFAULT_PROPS);
  /** 기록 따라 소품 열기 — 끄면 모든 소품을 마음대로 켜 볼 수 있다(미리보기용) */
  const [unlockByRecord, setUnlockByRecord] = useState(true);
  const [place, setPlace] = useState<BackgroundPlace>('coast');
  const [season, setSeason] = useState<BackgroundSeason>(initialSeason);
  const [playing, setPlaying] = useState(false);
  const [followNow, setFollowNow] = useState(true);
  const [minutes, setMinutes] = useState(initialMinutes);
  // 고양이는 시간대마다 자리와 자세가 바뀌고, 그 안에서도 몇십 초마다 산책한다
  const [catRoam, setCatRoam] = useState(true);
  // 새해 창문 글씨 — 새해 기간엔 켜진 채로 시작, 미리보기에선 언제든 켜 볼 수 있다
  const [showNewYear, setShowNewYear] = useState(initialNewYear !== null);
  const [showPhoto, setShowPhoto] = useState(true);
  // 여름 날씨 — 장마(흐림·비) / 맑음(밤 반딧불). 미리보기에선 여름일 때 직접 바꿔 볼 수 있다
  const [summerRain, setSummerRain] = useState(initialRainy);
  const [showCalendar, setShowCalendar] = useState(true);
  const [photoStyle, setPhotoStyle] = useState<'frame' | 'cd'>('cd');
  const [roamStep, setRoamStep] = useState(0);
  const [showClock, setShowClock] = useState(true);
  const [showDeskBooks, setShowDeskBooks] = useState(true);
  // 소품 색 — 카펫·컵을 방 테마와 따로 고른다(고르지 않으면 'room' = 방 테마 따라가기)
  const [propColors, setPropColors] = useState<Record<string, string>>({
    rug: 'room',
    mug: 'room',
  });
  const propThemes = Object.fromEntries(
    Object.entries(propColors)
      .filter(([, id]) => id !== 'room')
      .map(([part, id]) => [
        part,
        ROOM_THEME_PRESETS.find((preset) => preset.id === id)!.theme,
      ])
  );
  const [selectedBookId, setSelectedBookId] = useState<string | null>(null);
  // 1년 돌려보기 — null 이면 지금 서재, 0~12 면 그해 그달까지의 서재
  // 몇 번째 컷인지(TIMELAPSE_FRAMES) — 컷마다 달·밤 여부·조명 세기가 정해져 있다
  const [timelapseFrame, setTimelapseFrame] = useState<number | null>(null);
  const frame =
    timelapseFrame === null ? null : TIMELAPSE_FRAMES[timelapseFrame];
  const timelapseStep = frame?.step ?? null;
  const [timelapsePlaying, setTimelapsePlaying] = useState(false);
  const [recording, setRecording] = useState<'idle' | 'recording' | 'failed'>(
    'idle'
  );
  const [notes, setNotes] = useState<GuestNote[]>([]);
  const [noteName, setNoteName] = useState('');
  const [noteText, setNoteText] = useState('');

  // 지금 시각 따라가기 — 30초마다 다시 잰다(분침이 1분 안에 따라온다)
  useEffect(() => {
    if (!followNow) return;
    const tick = () => setMinutes(seoulMinutes(new Date()));
    tick();
    const timer = setInterval(tick, 30_000);
    return () => clearInterval(timer);
  }, [followNow]);

  useEffect(() => {
    if (!catRoam) return;
    const timer = setInterval(
      () => setRoamStep((step) => step + 1),
      CAT_ROAM_SECONDS * 1000
    );
    return () => clearInterval(timer);
  }, [catRoam]);

  // 데모 책(시안 169권, 책등 그림 포함 460KB)은 필요할 때 한 번만 받는다.
  // 번들에 넣으면 실제 책만 보는 사람도 매번 받게 된다
  useEffect(() => {
    let cancelled = false;
    fetch(DEMO_URL)
      .then((response) => {
        if (!response.ok) throw new Error(String(response.status));
        return response.json() as Promise<DemoBookJson[]>;
      })
      .then((json) => {
        if (!cancelled) setDemoBooks(json.map(toDemoShelfBook));
      })
      .catch(() => {
        if (!cancelled) setDemoError(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // 계절 재생 — 2.2초마다 다음 계절. 화면을 떠나면 타이머도 멈춘다(cleanup)
  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(
      () => setSeason((current) => nextSeason(current)),
      SEASON_INTERVAL_MS
    );
    return () => clearInterval(timer);
  }, [playing]);

  // 1년 돌려보기 재생 — 컷마다 0.8초 × hold 만큼 머물고, 마지막 컷(12월 밤)에서 멈춘다
  useEffect(() => {
    if (!timelapsePlaying || timelapseFrame === null) return;
    const last = TIMELAPSE_FRAMES.length - 1;
    const timer = setTimeout(() => {
      const next = timelapseFrame + 1;
      if (next >= last) setTimelapsePlaying(false);
      setTimelapseFrame(Math.min(next, last));
    }, 800 * TIMELAPSE_FRAMES[timelapseFrame].hold);
    return () => clearTimeout(timer);
  }, [timelapsePlaying, timelapseFrame]);

  const samples = useMemo(() => demoBooks ?? [], [demoBooks]);
  // 돌려볼 책 — 내 책, 또는 데모일 땐 예시 책 1→100권 1년치(HJ 12/8)
  const demoYearBooks = useMemo(
    () => demoYear(samples, card.year),
    [samples, card.year]
  );
  const timelineBooks = source === 'mine' ? books : demoYearBooks;
  // 돌려보기 중이면 그달 말까지 다 읽은 책만 — 단계(방 크기)도 그 권수에 맞춰 자란다
  const timelapseBooks = useMemo(
    () =>
      timelapseStep === null
        ? timelineBooks
        : timelineBooks.filter((book) =>
            isOnShelfBy(book.completedOn, card.year, timelapseStep)
          ),
    [timelineBooks, timelapseStep, card.year]
  );
  const shelfBooks =
    source === 'mine' || timelapseStep !== null ? timelapseBooks : samples;
  // 지난달까지 꽂혀 있던 책 — 이번 달에 새로 꽂힌 책(내려오는 움직임)과 책장이 는 순간을 찾는다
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
    const before = new Set(previousBooks.map((book) => book.id));
    return new Set(
      timelapseBooks.filter((book) => !before.has(book.id)).map((b) => b.id)
    );
  }, [previousBooks, timelapseBooks]);
  const stageGrew =
    !!previousBooks &&
    stageForBooks(previousBooks) !== stageForBooks(timelapseBooks);

  const scene = useMemo(() => {
    if (view === 'wide') {
      // 데모로 볼 때는 시안처럼 가운데 169권 + 추가 칸 예시 책
      const plan = widePlan(
        shelfBooks.slice(0, source === 'demo' ? 169 : undefined),
        samples,
        fillSamples
      );
      return { plan: plan.center, wings: plan.wings, overflow: plan.overflow };
    }
    if (source === 'demo' && timelapseStep === null) {
      const stage = ROOM_STAGES[demoStage - 1];
      const count = stage.range ? demoEarlyCount : stage.count;
      return {
        plan: roomPlan(demoStage, samples.slice(0, count)),
        wings: undefined,
        overflow: 0,
      };
    }
    const plan = roomPlan(stageForBooks(shelfBooks), shelfBooks, {
      pack: true,
    });
    return { plan, wings: undefined, overflow: plan.remainder.length };
  }, [
    view,
    source,
    shelfBooks,
    samples,
    fillSamples,
    demoStage,
    demoEarlyCount,
    timelapseStep,
  ]);

  const realCount = books.length;
  const placedReal = [...scene.plan.wall, ...scene.plan.upper].reduce(
    (total, row) => total + row.slots.filter((slot) => !slot.book.demo).length,
    0
  );
  const caption =
    source === 'demo'
      ? view === 'wide'
        ? '데모 169권 · 창가 11칸과 양옆 확장'
        : `데모 ${scene.plan.wall.reduce((n, row) => n + row.slots.length, 0)}권 · ${scene.plan.stage.name}`
      : realCount === 0
        ? `${ownerName}님은 아직 다 읽은 책이 없어요 · 첫 책이 벽 선반 1단에 꽂혀요`
        : `${ownerName}님의 책 ${realCount}권 · ${view === 'wide' ? '창가 11칸과 양옆 확장' : scene.plan.stage.name}`;
  const sceneLabel = `창가 서재 일러스트 — ${caption}`;
  const deskSetup = currentDeskSetup(props);
  // 돌려보기 중엔 그달까지 쌓인 권수로 소품이 열린다(고양이는 50권 즈음 나타난다)
  const recordCount =
    timelapseStep !== null
      ? shelfBooks.length
      : source === 'mine'
        ? realCount
        : scene.plan.wall.reduce((n, row) => n + row.slots.length, 0) +
          scene.plan.upper.reduce((n, row) => n + row.slots.length, 0);
  const shownProps = unlockByRecord
    ? { ...props, ...lockedProps(recordCount) }
    : props;
  const catPart = sceneAssets.props.find((part) => part.id === 'cat');
  const catVisible = !!catPart && isPropVisible(catPart, shownProps);
  const next = nextMilestone(recordCount);
  const nextLabel = next
    ? sceneAssets.props.find((part) => part.id === next.id)?.label
    : undefined;
  // 취향 소품 — 내 책으로 볼 때만(데모 책엔 분류가 없다)
  const tasteBooks = source === 'mine' ? shelfBooks : [];
  const tastes = unlockedTastes(tasteBooks);
  const upcomingTaste = nextTaste(tasteBooks);
  const selectedBook = selectedBookId
    ? shelfBooks.find((book) => book.id === selectedBookId)
    : undefined;
  const timelapseActive = timelapseStep !== null;
  // 마지막 컷(12월 밤) = 한 해 결산
  const isRecapFrame =
    timelapseFrame !== null && timelapseFrame === TIMELAPSE_FRAMES.length - 1;
  const recap = yearSummary(timelineBooks, card.year);
  // 책장이 얼마나 자랐는지·올해 생긴 소품 — 1월 1일 책과 12월 책을 비교한다
  const recapGrowth = useMemo(() => {
    const start = timelineBooks.filter((book) =>
      isOnShelfBy(book.completedOn, card.year, 0)
    );
    const end = timelineBooks.filter((book) =>
      isOnShelfBy(book.completedOn, card.year, TIMELAPSE_STEPS - 1)
    );
    return {
      startCount: start.length,
      from: ROOM_STAGES[stageForBooks(start) - 1].name,
      to: ROOM_STAGES[stageForBooks(end) - 1].name,
      props: unlockedBetween(start.length, end.length).map(
        (id) => sceneAssets.props.find((part) => part.id === id)?.label ?? id
      ),
    };
  }, [timelineBooks, card.year]);
  // 올해의 책 — 내 책은 공유 카드와 같은 책, 데모는 예시 책 중 표지로 세운 책(앞 100권엔 없어 전체에서 고른다)
  const recapYearBook =
    source === 'mine'
      ? card.yearBook
      : (() => {
          const book = samples.find((candidate) => candidate.kind === 'cover');
          return book ? { title: book.title, cover: book.art } : null;
        })();
  // 돌려보기 밤 컷은 22시로 — 방이 어두워지고 아이맥·독서등이 lamp 만큼 켜진다
  const sceneMinutes =
    timelapseActive && frame?.night ? TIMELAPSE_NIGHT_MINUTES : minutes;
  const lampLevel = timelapseActive && frame ? frame.lamp : 1;
  // 고양이 — 평소엔 20초마다, 돌려보기 중엔 달이 바뀔 때마다 다음 자리로
  const roamSpots = CAT_ROAMS[timeOfDayAt(sceneMinutes)];
  const roamIndex = timelapseActive ? (timelapseStep ?? 0) : roamStep;
  const catSpot = roamSpots[catRoam ? roamIndex % roamSpots.length : 0];
  // 돌려보기 중엔 그달의 계절 — 1월 겨울 → 봄 → 여름 → 가을 → 12월 겨울(영상에도 그대로 남는다)
  const shownSeason = timelapseActive
    ? seasonOfMonth(Math.max(timelapseStep, 1))
    : season;
  // 벽걸이 달력 — 돌려보기 중엔 그달, 평소엔 이번 달(오늘 표시). 다 읽은 날에 도장
  const calendarMonth = timelapseActive
    ? Math.max(timelapseStep, 1)
    : initialDate.month;
  const calendar = showCalendar
    ? {
        year: card.year,
        month: calendarMonth,
        today: timelapseActive ? null : initialDate.day,
        doneDays: doneDaysIn(
          timelineBooks.map((book) => book.completedOn),
          card.year,
          calendarMonth
        ),
      }
    : null;
  // 돌려보기에선 7월만 장마
  const shownRainy = timelapseActive ? timelapseStep === 7 : summerRain;
  // 돌려보기 1월엔 그해 새해 글씨가 창에 적혀 있다
  const shownNewYear = timelapseActive
    ? timelapseStep === 1
      ? card.year
      : null
    : showNewYear
      ? (initialNewYear ?? card.year + 1)
      : null;
  const timedView = geminiArt
    ? timedBackgroundUrl(place, shownSeason, timeOfDayAt(sceneMinutes))
    : null;
  const playTimelapse = () => {
    setView('room');
    setSelectedBookId(null);
    setTimelapseFrame(0);
    setTimelapsePlaying(true);
  };
  const saveTimelapse = async () => {
    setView('room');
    setTimelapsePlaying(false);
    setRecording('recording');
    try {
      await recordTimelapse({
        getSvg: () => figureRef.current?.querySelector('svg'),
        steps: TIMELAPSE_FRAMES.length,
        showStep: setTimelapseFrame,
        holdFor: (index) => TIMELAPSE_FRAMES[index].hold,
        filename: `page0127-${card.ownerName}-${card.year}`,
      });
      setRecording('idle');
    } catch {
      setRecording('failed');
    }
  };
  const addNote = () => {
    const text = noteText.trim();
    if (!text) return;
    setNotes((current) => [
      {
        id: `${Date.now()}`,
        name: noteName.trim() || '익명',
        text,
        month: initialDate.month,
        // 창에 자리가 남아 있으면 바로 붙인다
        attached: current.filter((note) => note.attached).length < NOTE_MAX,
      },
      ...current,
    ]);
    setNoteText('');
  };

  return (
    <div className='mx-auto grid w-full max-w-[880px] gap-4 px-4 pb-10 md:grid-cols-[minmax(0,420px)_minmax(0,1fr)] md:items-start'>
      <figure
        ref={figureRef}
        className='m-0 grid justify-items-center gap-2 rounded-lg border border-line bg-card p-2'
      >
        <Panorama wide={view === 'wide'} label={sceneLabel}>
          <LibraryScene
            plan={scene.plan}
            wings={scene.wings}
            avatar={avatar}
            props={
              view === 'wide'
                ? // 책장 밖 벽이 없어서 액자는 걸 자리가 없다
                  { ...shownProps, vase: false, 'print-olive': false }
                : shownProps
            }
            background={timedView ?? backgroundUrl(place, shownSeason)}
            backgroundTimed={!!timedView}
            avatarSrc={
              geminiArt && avatar === 'woman'
                ? '/images/library-preview/avatar-woman-hd.webp'
                : undefined
            }
            label={sceneLabel}
            minutes={sceneMinutes}
            lampLevel={lampLevel}
            propPositions={{ cat: catPlacement(catSpot) }}
            showClock={showClock}
            theme={theme}
            card={
              showCard && source === 'mine' && !timelapseActive
                ? card
                : undefined
            }
            tastes={tastes.map((taste) => taste.id)}
            propThemes={propThemes}
            season={shownSeason}
            rainy={shownRainy}
            newYear={shownNewYear}
            profilePhoto={showPhoto ? profilePhoto : null}
            calendar={source === 'mine' || timelapseActive ? calendar : null}
            profilePhotoStyle={photoStyle}
            freshBookIds={timelapseActive ? freshBookIds : undefined}
            deskBooks={
              showDeskBooks && source === 'mine' && !timelapseActive
                ? deskBooks
                : undefined
            }
            onBookClick={source === 'mine' ? setSelectedBookId : undefined}
            overlay={
              timelapseActive &&
              view === 'room' &&
              (isRecapFrame ? (
                <YearRecap
                  owner={card.ownerName}
                  year={card.year}
                  totalCount={shelfBooks.length}
                  yearBook={recapYearBook}
                  shelfFrom={recapGrowth.from}
                  shelfTo={recapGrowth.to}
                  newProps={recapGrowth.props}
                  startCount={recapGrowth.startCount}
                  {...recap}
                />
              ) : (
                <TimelapseBadge
                  owner={card.ownerName}
                  covers={timelapseBooks
                    .filter((book) => freshBookIds?.has(book.id))
                    .map(
                      (book) =>
                        book.detail?.cover ??
                        (book.kind === 'cover' ? book.art : null)
                    )
                    .filter((cover): cover is string => !!cover)}
                  label={stepLabel(card.year, timelapseStep)}
                  count={shelfBooks.length}
                  note={
                    stageGrew
                      ? '책장이 늘었어요!'
                      : freshBookIds?.size
                        ? `이번 달 +${freshBookIds.size}권`
                        : undefined
                  }
                />
              ))
            }
          >
            <GuestNotes
              notes={notes}
              upToMonth={timelapseActive ? calendarMonth : undefined}
            />
          </LibraryScene>
        </Panorama>
        <figcaption
          className='w-full max-w-[390px] text-[13px] text-text-subtle'
          data-testid='library-caption'
        >
          {caption}
          {catVisible && (
            <span className='block' data-testid='cat-spot'>
              고양이는 {catSpot.label}.
            </span>
          )}
          <span className='block' data-testid='weather'>
            창밖엔 {WEATHER_LABEL[weatherKind(shownSeason, shownRainy)]}
            {shownSeason === 'winter' ? ', 창 위엔 겨울 전구를 달았어요' : ''}.
          </span>
          {tastes.length > 0 && (
            <span className='block' data-testid='tastes'>
              취향 소품:{' '}
              {tastes
                .map(
                  (taste) =>
                    `${TASTE_LABEL[taste.id]}(${TASTE_GENRE[taste.id]} ${taste.count}권)`
                )
                .join(', ')}
            </span>
          )}
          {upcomingTaste && (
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
          {unlockByRecord && next && nextLabel && (
            <span className='block' data-testid='next-milestone'>
              {next.left}권 더 읽으면 {withSubject(nextLabel)} 생겨요.
            </span>
          )}
          {source === 'mine' && visitorView && realCount > 0 && (
            <span className='block'>
              방문자 규칙으로 봤어요. 비공개 책은 북커버를 씌워 권수만 보여요.
            </span>
          )}
          {source === 'mine' && scene.overflow > 0 && (
            <span className='block'>
              {scene.overflow}권은 아직 자리가 없어요.{' '}
              {view === 'room' && placedReal > 0
                ? '양옆 확장에서 더 꽂혀요. '
                : ''}
              1,000권 자동 배치는 다음 작업이에요.
            </span>
          )}
        </figcaption>
        {selectedBook && (
          <BookDetailCard
            book={selectedBook}
            onClose={() => setSelectedBookId(null)}
          />
        )}
      </figure>

      <aside
        aria-label='서재 미리보기 설정'
        className='grid gap-4 rounded-lg border border-line bg-card p-4 text-sm'
      >
        <Section title='책'>
          <Options>
            <Toggle
              pressed={source === 'mine'}
              onClick={() => {
                setTimelapseFrame(null);
                setSource('mine');
              }}
            >
              실제 책 {realCount}권
            </Toggle>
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
            <Toggle pressed={view === 'room'} onClick={() => setView('room')}>
              {source === 'demo' ? '성장 단계' : '지금 내 서재'}
            </Toggle>
            <Toggle pressed={view === 'wide'} onClick={() => setView('wide')}>
              11칸 + 양옆 확장
            </Toggle>
          </Options>
          {view === 'wide' && (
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

        <Section title='창밖 배경'>
          <Options>
            {BACKGROUND_PLACES.map((item) => (
              <Toggle
                key={item.id}
                pressed={place === item.id}
                onClick={() => setPlace(item.id)}
              >
                {item.name}
              </Toggle>
            ))}
          </Options>
          <div className='mt-2 grid grid-cols-4 gap-1.5'>
            {BACKGROUND_SEASONS.map((item) => (
              <Toggle
                key={item.id}
                pressed={season === item.id}
                onClick={() => {
                  setPlaying(false);
                  setSeason(item.id);
                }}
                align='left'
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- 55px 썸네일, 같은 그림을 장면이 이미 받는다 */}
                <img
                  src={backgroundUrl(place, item.id)}
                  alt=''
                  className='block h-[55px] w-full rounded-sm object-cover'
                  style={{ objectPosition: '50% 54%' }}
                />
                <span className='mt-1 block text-[13px] font-semibold'>
                  {item.name}
                </span>
              </Toggle>
            ))}
          </div>
          {season === 'summer' && (
            <div className='mt-2 grid grid-cols-2 gap-1.5'>
              {(
                [
                  [true, '장마(흐림·비)'],
                  [false, '맑음(밤 반딧불)'],
                ] as const
              ).map(([value, label]) => (
                <Toggle
                  key={label}
                  pressed={summerRain === value}
                  onClick={() => setSummerRain(value)}
                >
                  {label}
                </Toggle>
              ))}
            </div>
          )}
          <div className='mt-2'>
            <Toggle
              pressed={playing}
              onClick={() => setPlaying((value) => !value)}
            >
              {playing ? '계절 일시정지' : '계절 재생'}
            </Toggle>
          </div>
        </Section>

        <Section title='시간'>
          <div className='flex items-center justify-between gap-2'>
            <p className='text-[13px] text-text-body' data-testid='time-label'>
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
                  !followNow && timeOfDayAt(minutes) === timeOfDayAt(value)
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
          <label className='mt-2 flex items-center gap-1.5 text-[13px]'>
            <input
              type='checkbox'
              checked={catRoam}
              onChange={(event) => setCatRoam(event.target.checked)}
            />
            고양이 산책({CAT_ROAM_SECONDS}초마다 자리 옮기기)
          </label>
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
              벽에 프로필 사진
            </label>
          )}
          {profilePhoto && showPhoto && (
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

        <Section title='1년 돌려보기'>
          <Options>
            <Toggle
              pressed={timelapsePlaying}
              disabled={recording === 'recording'}
              onClick={() =>
                timelapsePlaying ? setTimelapsePlaying(false) : playTimelapse()
              }
            >
              {timelapsePlaying ? '멈추기' : `${card.year}년 돌려보기`}
            </Toggle>
            <Toggle
              pressed={false}
              disabled={recording === 'recording'}
              onClick={() => void saveTimelapse()}
            >
              {recording === 'recording' ? '영상 만드는 중…' : '영상으로 저장'}
            </Toggle>
            {timelapseStep !== null && (
              <Toggle
                pressed={false}
                disabled={recording === 'recording'}
                onClick={() => {
                  setTimelapsePlaying(false);
                  setTimelapseFrame(null);
                }}
              >
                지금 서재로
              </Toggle>
            )}
          </Options>
          {timelapseStep !== null && (
            <input
              type='range'
              min={0}
              max={TIMELAPSE_FRAMES.length - 1}
              value={timelapseFrame ?? 0}
              aria-label='돌려볼 달'
              className='mt-2 w-full'
              onChange={(event) => {
                setTimelapsePlaying(false);
                setTimelapseFrame(Number(event.target.value));
              }}
            />
          )}
          {recording === 'failed' && (
            <p className='text-[12px] text-red-600 dark:text-red-400'>
              영상을 만들지 못했어요. 다시 눌러 주세요.
            </p>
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

        <Section title='방명록(미리보기)'>
          <p className='mb-2 text-[12px] text-text-subtle'>
            친구 서재 창문에 쪽지를 붙여요. 주인은 쪽지마다 떼거나 다시 붙일 수
            있어요. 지금은 저장되지 않는 미리보기예요.
          </p>
          <div className='grid gap-1.5'>
            <input
              value={noteName}
              onChange={(event) => setNoteName(event.target.value)}
              placeholder='이름'
              maxLength={12}
              className='rounded-md border border-line bg-sunken px-2 py-1.5 text-[13px]'
            />
            <textarea
              value={noteText}
              onChange={(event) => setNoteText(event.target.value)}
              placeholder='남길 말(40자)'
              maxLength={40}
              rows={2}
              className='rounded-md border border-line bg-sunken px-2 py-1.5 text-[13px]'
            />
            <Options>
              <Toggle
                pressed={false}
                disabled={!noteText.trim()}
                onClick={addNote}
              >
                쪽지 붙이기
              </Toggle>
              <Toggle pressed={false} onClick={() => setNotes(SAMPLE_NOTES)}>
                예시 쪽지(1년치)
              </Toggle>
            </Options>
          </div>
          {notes.length > 0 && (
            <ul className='mt-2 grid gap-1.5 text-[13px]' data-testid='notes'>
              {notes.map((note) => {
                const full =
                  !note.attached &&
                  notes.filter((item) => item.attached).length >= NOTE_MAX;
                return (
                  <li key={note.id} className='flex items-center gap-2'>
                    <span className='min-w-0 flex-1'>
                      <strong>{note.name}</strong> {note.text}
                    </span>
                    <Toggle
                      pressed={note.attached}
                      disabled={full}
                      onClick={() =>
                        setNotes((current) =>
                          current.map((item) =>
                            item.id === note.id
                              ? { ...item, attached: !item.attached }
                              : item
                          )
                        )
                      }
                    >
                      {note.attached
                        ? '떼기'
                        : full
                          ? '창이 꽉 찼어요'
                          : '붙이기'}
                    </Toggle>
                  </li>
                );
              })}
            </ul>
          )}
        </Section>

        <Section title='공유 카드'>
          <label className='flex items-center gap-1.5 text-[13px]'>
            <input
              type='checkbox'
              checked={showCard}
              disabled={source !== 'mine'}
              onChange={(event) => setShowCard(event.target.checked)}
            />
            이름·올해 권수·올해의 책 얹기
            {card.yearBook ? ` (올해의 책: ${card.yearBook.title})` : ''}
          </label>
          <Options>
            <Toggle
              pressed={false}
              disabled={view !== 'room' || saving === 'saving'}
              onClick={() => void saveImage()}
            >
              {saving === 'saving' ? '만드는 중…' : '이미지로 저장(1080×1920)'}
            </Toggle>
          </Options>
          {view !== 'room' && (
            <p className='text-[12px] text-text-subtle'>
              카드는 방 보기(9:16)에서만 저장해요.
            </p>
          )}
          {saving === 'failed' && (
            <p className='text-[12px] text-red-600 dark:text-red-400'>
              이미지를 만들지 못했어요. 다시 눌러 주세요.
            </p>
          )}
        </Section>

        <Section title='소품 색'>
          {(
            [
              ['rug', '카펫'],
              ['mug', '컵'],
            ] as const
          ).map(([part, label]) => (
            <div key={part} className='mb-2'>
              <p className='mb-1 text-[13px] text-text-body'>{label}</p>
              <Options>
                <Toggle
                  pressed={propColors[part] === 'room'}
                  onClick={() =>
                    setPropColors((current) => ({ ...current, [part]: 'room' }))
                  }
                >
                  방 색 따라가기
                </Toggle>
                {ROOM_THEME_PRESETS.map(({ id, label: colorLabel }) => (
                  <Toggle
                    key={id}
                    pressed={propColors[part] === id}
                    onClick={() =>
                      setPropColors((current) => ({ ...current, [part]: id }))
                    }
                  >
                    {colorLabel}
                  </Toggle>
                ))}
              </Options>
            </div>
          ))}
        </Section>

        <Section title='테마 색(테스트)'>
          <Options>
            {ROOM_THEME_PRESETS.map(({ id, label }) => (
              <Toggle
                key={id}
                pressed={themeId === id}
                onClick={() => setThemeId(id)}
              >
                {label}
              </Toggle>
            ))}
          </Options>
          <label className='grid grid-cols-[1fr_auto] gap-1'>
            직접 고르기<output>{customHue}°</output>
            <input
              type='range'
              min={0}
              max={359}
              value={customHue}
              aria-label='테마 색상'
              className='col-span-2'
              onChange={(event) => {
                setCustomHue(Number(event.target.value));
                setThemeId('custom');
              }}
              style={{
                accentColor: `hsl(${customHue} 70% 50%)`,
                background:
                  'linear-gradient(to right, hsl(0 70% 55%), hsl(60 70% 55%), hsl(120 70% 55%), hsl(180 70% 55%), hsl(240 70% 55%), hsl(300 70% 55%), hsl(360 70% 55%))',
                height: 8,
                borderRadius: 4,
                appearance: 'none',
              }}
            />
          </label>
        </Section>

        <Section title='아바타'>
          <label className='mb-2 flex items-center gap-1.5 text-[13px]'>
            <input
              type='checkbox'
              data-testid='gemini-art'
              checked={geminiArt}
              onChange={(event) => setGeminiArt(event.target.checked)}
            />
            재미나이 그림 쓰기(테스트: 여성 아바타·해안 봄 창밖 시간대)
          </label>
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
        </Section>

        <Section title='책상과 소품'>
          <Options>
            {(
              [
                ['reading', '종이책'],
                ['ebook', '전자책'],
                ['computer', '오디오북·작업'],
              ] as const
            ).map(([value, label]) => (
              <Toggle
                key={value}
                pressed={deskSetup === value}
                onClick={() =>
                  setProps((current) => ({
                    ...current,
                    ...DESK_SETUPS[value as DeskSetup],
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
              onChange={(event) => setUnlockByRecord(event.target.checked)}
            />
            기록 따라 소품 열기(다 읽은 책 {recordCount}권)
          </label>
          <div className='mt-2 grid grid-cols-2 gap-x-2 sm:grid-cols-3'>
            {sceneAssets.props.map((part) => {
              const locked =
                unlockByRecord && !isUnlocked(part.id, recordCount);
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
    </div>
  );
};

/**
 * 9:16 창 — 확장 모드면 장면이 창보다 넓어지고 가로로 민다.
 *
 * 폰: 브라우저 기본 가로 스크롤(overflow-x)을 그대로 쓴다. 손가락으로 밀면 관성까지 브라우저가 처리한다.
 * PC: 마우스로는 가로 스크롤이 어려워 끌어서 옮기기(pointer capture)와 위치 버튼을 더했다.
 */
const Panorama = ({
  wide,
  label,
  children,
}: {
  wide: boolean;
  label: string;
  children: ReactNode;
}) => {
  const frameRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ id: number; start: number; left: number } | null>(
    null
  );
  const [position, setPosition] = useState(0.5);
  const [dragging, setDragging] = useState(false);
  const widthRatio = wide ? PANORAMA_WIDTH / SCENE_WIDTH : 1;

  const goTo = useCallback((next: number, smooth = false) => {
    const frame = frameRef.current;
    if (!frame) return;
    const left = next * (frame.scrollWidth - frame.clientWidth);
    const reduce = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    frame.scrollTo({ left, behavior: smooth && !reduce ? 'smooth' : 'auto' });
    setPosition(next);
  }, []);

  // 확장하면 창가(가운데)부터 보여 준다
  useEffect(() => {
    goTo(0.5);
  }, [wide, goTo]);

  const selected = position < 0.25 ? 0 : position > 0.75 ? 1 : 0.5;

  return (
    <>
      <div
        ref={frameRef}
        tabIndex={wide ? 0 : -1}
        role='region'
        aria-label={wide ? '가로로 이어진 서재 — 옆으로 밀어서 보세요' : label}
        data-testid='library-frame'
        data-expanded={wide}
        className='aspect-[9/16] w-full max-w-[390px] overflow-x-auto overflow-y-hidden rounded-[5px] bg-[#d7e7f6] [scrollbar-width:none] focus-visible:outline-2 focus-visible:outline-offset-2 [&::-webkit-scrollbar]:hidden'
        style={{
          overscrollBehaviorX: 'none',
          touchAction: 'pan-x pan-y',
          cursor: wide ? (dragging ? 'grabbing' : 'grab') : undefined,
        }}
        onScroll={(event) => {
          const frame = event.currentTarget;
          const travel = frame.scrollWidth - frame.clientWidth;
          if (wide && travel > 0)
            setPosition(Math.min(1, Math.max(0, frame.scrollLeft / travel)));
        }}
        onPointerDown={(event) => {
          if (!wide || event.pointerType !== 'mouse' || event.button !== 0)
            return;
          dragRef.current = {
            id: event.pointerId,
            start: event.clientX,
            left: event.currentTarget.scrollLeft,
          };
          event.currentTarget.setPointerCapture(event.pointerId);
          setDragging(true);
        }}
        onPointerMove={(event) => {
          const drag = dragRef.current;
          if (drag?.id === event.pointerId) {
            event.currentTarget.scrollLeft =
              drag.left + drag.start - event.clientX;
          }
        }}
        onLostPointerCapture={() => {
          dragRef.current = null;
          setDragging(false);
        }}
      >
        <div
          className='pointer-events-none h-full select-none'
          style={{ width: `${widthRatio * 100}%` }}
        >
          {children}
        </div>
      </div>
      {wide && (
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
