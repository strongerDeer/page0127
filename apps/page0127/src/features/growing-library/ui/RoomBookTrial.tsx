'use client';

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

import Link from 'next/link';
import { useRouter } from 'next/navigation';

import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@repo/ui';
import { BookOpen, Search } from 'lucide-react';

import {
  bookApi,
  fillMissingPageCountAction,
  fillMissingSpine,
} from '@/entities/book';

import { toBookInput } from '@/features/shelf-preview/model/claim';
import { ShelfSearch } from '@/features/shelf-preview/ui/ShelfSearch';

import { SEA_CLOUDS_BACKGROUND } from '../config/backgrounds';
import { animateShelfInsertion } from '../lib/animateShelfInsertion';
import { lockedProps } from '../model/milestones';
import { DEFAULT_PROPS } from '../model/props';
import { planUnexpandedRoom } from '../model/roomGrowthLayout';
import { roomTrialPath } from '../model/roomTrialPath';
import { DEFAULT_HEIGHT_MM, DEFAULT_THICKNESS_MM } from '../model/toShelfBook';
import { LibraryScene } from './LibraryScene';

import type { ShelfBook } from '../model/shelfLayout';
import type { ShelfPick } from '@/features/shelf-preview/model/types';

const DRAFT_KEY = 'page0127-growing-room-book';
const VIEW = { top: 270, height: 495 };
const DAYLIGHT = 12 * 60;

type Draft = {
  pick: ShelfPick;
  year: number;
  intent?: string;
};

const readDraft = (isbn: string | null): Draft | null => {
  if (!isbn) return null;
  try {
    const draft = JSON.parse(
      sessionStorage.getItem(DRAFT_KEY) ?? 'null'
    ) as Draft | null;
    return draft?.pick?.book?.isbn === isbn ? draft : null;
  } catch {
    return null;
  }
};

const writeDraft = (draft: Draft) => {
  try {
    sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // 도서 ISBN은 주소에도 남겨 저장소를 쓸 수 없어도 다시 보여 준다.
  }
};

const shelfBookOf = (pick: ShelfPick, year: number): ShelfBook => ({
  id: pick.book.isbn,
  title: pick.book.title,
  kind: 'spine',
  w: DEFAULT_THICKNESS_MM,
  h: DEFAULT_HEIGHT_MM,
  color: '#d7c7ac',
  art: pick.spineSrc,
  category: pick.book.category,
  completedOn: String(year),
  detail: {
    author: pick.book.author,
    cover: pick.coverSrc,
    coverFallback: pick.coverFallback,
    rating: null,
    lifeBook: false,
    review: null,
    completedOn: String(year),
  },
});

type Props = {
  initialPick: ShelfPick | null;
  isbn: string | null;
  animatePick: boolean;
  isReadyToSave: boolean;
  saveIntent: string | null;
  authFailed: boolean;
  year: number;
};

export const RoomBookTrial = ({
  initialPick,
  isbn,
  animatePick,
  isReadyToSave,
  saveIntent,
  authFailed,
  year,
}: Props) => {
  const router = useRouter();
  const frameRef = useRef<HTMLDivElement>(null);
  const saving = useRef(false);
  const [draft, setDraft] = useState<Draft | null>(
    initialPick ? { pick: initialPick, year } : null
  );
  const [searchOpen, setSearchOpen] = useState(false);
  const [inserting, setInserting] = useState(
    animatePick && Boolean(initialPick)
  );
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'error'>(
    'idle'
  );

  const saveBook = useCallback(
    async ({ pick, year: completedYear }: Draft) => {
      if (saving.current) return;
      saving.current = true;
      setSaveState('saving');
      try {
        const { book, changed } = await bookApi.savePreviewBook({
          ...toBookInput(pick.book),
          status: 'completed',
          completed_year: completedYear,
        });
        if (changed) {
          void fillMissingSpine(book);
          void fillMissingPageCountAction(book.id).catch(() => null);
        }
        try {
          sessionStorage.removeItem(DRAFT_KEY);
        } catch {
          // 저장 성공 뒤 보관분을 지울 수 없어도 서재로 이동한다.
        }
        router.replace(
          changed
            ? `/library/room?placedBook=${encodeURIComponent(book.id)}`
            : '/library/room'
        );
      } catch {
        saving.current = false;
        setSaveState('error');
      }
    },
    [router]
  );

  useEffect(() => {
    const stored = readDraft(isbn);
    if (stored) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- 로그인 전 고른 책은 탭에서 복원한다.
      setDraft(stored);
      if (saveIntent && isReadyToSave && stored.intent === saveIntent) {
        void saveBook(stored);
      }
    }
    if (animatePick && initialPick) {
      window.history.replaceState(
        window.history.state,
        '',
        roomTrialPath({ book: initialPick.book.isbn })
      );
    }
  }, [isbn, saveIntent, isReadyToSave, saveBook, animatePick, initialPick]);

  useLayoutEffect(() => {
    if (!inserting || !draft) return;
    const frame = frameRef.current;
    const target = frame?.querySelector<SVGGElement>('[data-book-inserting]');
    if (
      !frame ||
      !target ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      setInserting(false);
      return;
    }
    const animation = requestAnimationFrame(() => {
      stop = animateShelfInsertion(
        frame,
        target,
        shelfBookOf(draft.pick, draft.year),
        () => setInserting(false)
      );
    });
    let stop: (() => void) | undefined;
    return () => {
      cancelAnimationFrame(animation);
      stop?.();
    };
  }, [draft, inserting]);

  const select = (pick: ShelfPick) => {
    const choice = { pick, year };
    writeDraft(choice);
    window.history.replaceState(
      window.history.state,
      '',
      roomTrialPath({ book: pick.book.isbn })
    );
    setSaveState('idle');
    setDraft(choice);
    setInserting(true);
    setSearchOpen(false);
  };
  const save = () => {
    if (!draft || saveState === 'saving') return;
    if (isReadyToSave) {
      void saveBook(draft);
      return;
    }
    const intent = Array.from(
      crypto.getRandomValues(new Uint8Array(16)),
      (byte) => byte.toString(16).padStart(2, '0')
    ).join('');
    writeDraft({ ...draft, intent });
    const next = roomTrialPath({ book: draft.pick.book.isbn, save: intent });
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- 인증 화면으로 나가기 전에 선택과 저장 의도를 이 탭에 남긴다.
    window.location.assign(`/login?redirect=${encodeURIComponent(next)}`);
  };

  const book = draft ? shelfBookOf(draft.pick, draft.year) : null;
  const plan = planUnexpandedRoom(book ? [book] : [], {});
  return (
    <main className='mx-auto flex min-h-svh w-full max-w-[540px] flex-col gap-4 px-4 py-5'>
      <Link href='/' className='self-start text-lg font-bold text-primary'>
        page0127.
      </Link>
      <h1 className='text-center text-xl leading-snug font-semibold break-keep text-text-strong'>
        올해 읽은 책 한 권, 여기 꽂아볼래요?
      </h1>
      <div
        ref={frameRef}
        className='aspect-[540/495] overflow-hidden rounded-2xl bg-[#f6e5ca]'
        data-testid='room-trial-scene'
      >
        <LibraryScene
          plan={plan}
          avatar='none'
          roomStyle='blue'
          props={{ ...DEFAULT_PROPS, ...lockedProps(book ? 1 : 0) }}
          background={SEA_CLOUDS_BACKGROUND}
          backgroundTimed
          label={
            book
              ? `${book.title}이 꽂힌 서재`
              : '바다 창과 왼쪽 선반이 있는 서재'
          }
          minutes={DAYLIGHT}
          showClock={false}
          verticalFrame={VIEW}
          insertingBookId={inserting ? book?.id : undefined}
        />
      </div>

      {book && !inserting && (
        <p className='text-center text-sm font-medium break-keep text-text-strong'>
          {book.title}
        </p>
      )}
      {!inserting && (
        <div className='flex flex-wrap justify-center gap-2'>
          {book && (
            <Button
              type='button'
              size='lg'
              onClick={save}
              disabled={saveState === 'saving'}
            >
              {saveState === 'saving' ? '저장하는 중…' : '이 서재 저장하기'}
            </Button>
          )}
          <Button
            type='button'
            size='lg'
            variant={book ? 'outline' : 'default'}
            onClick={() => setSearchOpen(true)}
            disabled={saveState === 'saving'}
          >
            {book ? (
              <Search size={16} aria-hidden='true' />
            ) : (
              <BookOpen size={16} aria-hidden='true' />
            )}
            {book ? '다른 책 고르기' : '내가 읽은 책 한 권 꽂아보기'}
          </Button>
        </div>
      )}
      {(saveState === 'error' || authFailed) && (
        <p
          role='status'
          className='text-center text-sm break-keep text-text-subtle'
        >
          {saveState === 'error'
            ? '서재를 저장하지 못했어요. 선택한 책은 그대로 있어요.'
            : '로그인이 끝나지 않았어요. 골라둔 책으로 다시 저장할 수 있어요.'}
        </p>
      )}

      <Dialog open={searchOpen} onOpenChange={setSearchOpen}>
        <DialogContent className='max-h-[85dvh] overflow-auto'>
          <DialogHeader>
            <DialogTitle>내 책 한 권 고르기</DialogTitle>
            <DialogDescription className='sr-only'>
              책 제목이나 저자로 검색해 주세요.
            </DialogDescription>
          </DialogHeader>
          <ShelfSearch
            defaultOpen
            includeCatalog
            disabled={false}
            isSelected={(pick) => pick.book.isbn === book?.id}
            onPick={select}
          />
        </DialogContent>
      </Dialog>
    </main>
  );
};
