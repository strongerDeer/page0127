'use client';

import { useCallback, useEffect, useRef, useState, useTransition } from 'react';

import Link from 'next/link';
import { useRouter } from 'next/navigation';

import { arrayMove } from '@dnd-kit/sortable';
import { BookCover, Button } from '@repo/ui';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  CircleHelp,
  ExternalLink,
  ImagePlus,
  Trash2,
  Video,
  X,
} from 'lucide-react';

import { AdminSelect } from '@/shared/ui/AdminSelect';

import { stripSubtitle } from '@/entities/book/model/bookMetaTitle';
import {
  DEFAULT_COVER_POSITION,
  defaultFirstHeading,
  FIRST_HEADING_MAX,
  MAP_MARKER,
  mapCardAlt,
  ownCardAlt,
  SPOILER_CLOSE,
  SPOILER_OPEN,
  STORY_KIND_LABEL,
  STORY_KINDS,
  StoryMarkdown,
  storyPath,
  storySection,
} from '@/entities/story';
import { withImageSize } from '@/entities/story/model/bodyImage';
import {
  getRankingIsbns,
  MAX_RANKING_ISBNS,
} from '@/entities/story/model/chartBlock';
import {
  parseStoryPoll,
  type StoryPollConfig,
} from '@/entities/story/model/poll';
import {
  READING_TRENDS_MARKER,
  READING_TRENDS_SLUG,
  readReadingTrendsDraft,
  updateReadingTrendsParagraph,
} from '@/entities/story/ui/readingTrends2026/readingTrendsDraft';

import { BookPicker } from '@/features/admin-sentences/ui/BookPicker';
import { getStoryPoll } from '@/features/story-poll/model';

import { changeStoryKind, deleteStory, saveStory } from '../api/storyClient';
import { focusMarkdownOffset } from '../model/focusMarkdownOffset';
import {
  DESCRIPTION_MAX,
  formatCharactersText,
  parseCharactersText,
  TITLE_MAX,
  validateSlug,
} from '../model/storyForm';
import { CoverImageField } from './CoverImageField';
import { ReadingTrendsEditor } from './ReadingTrendsEditor';
import { StoryPollEditor } from './StoryPollEditor';
import { StoryPreviewButton } from './StoryPreviewButton';
import { uploadStoryImageFile } from './uploadStoryImageFile';
import { uploadStoryVideoFile } from './uploadStoryVideoFile';

import type { AdminStory } from '../api/getAdminStories';
import type { StoryInput } from '../model/storyForm';
import type {
  StoryPreviewBook,
  StoryPreviewDraft,
} from '../model/storyPreview';
import type { StoryImage, StoryKind } from '@/entities/story';
import type { RankingBook } from '@/entities/story/model/chartBlock';
import type { PickedBook } from '@/features/admin-sentences/ui/BookPicker';

const INPUT =
  'w-full rounded-md border border-line bg-transparent px-3 py-2 text-sm';
const LABEL = 'flex flex-col gap-1 text-sm';
const HINT = 'text-xs text-text-subtle';
const MOVE_BUTTON =
  'max-sm:h-11 aria-disabled:cursor-default aria-disabled:opacity-50';
const BODY_TOOL =
  'inline-flex min-h-9 w-fit cursor-pointer items-center gap-1.5 rounded-md border border-line px-3 text-sm font-medium text-text-strong hover:bg-accent focus-within:outline-2 focus-within:outline-primary';

/** 본문 차트 블록 예시 — "예시 넣기" 버튼이 본문 끝에 붙인다 (문법: entities/story/model/chartBlock.ts) */
const CHART_EXAMPLE = `\`\`\`chart
type: people
value: 38.5
unit: %
label: 1년에 책을 1권 이상 읽은 성인
note: 종합독서율 — 1년 동안 일반 도서를 1권 이상 읽거나 들은 사람의 비율
source: 문화체육관광부 「2025 국민 독서실태 조사」 · 2026.3.6
\`\`\``;

const RANKING_EXAMPLE = `\`\`\`chart
type: ranking
title: 출처별로 많이 읽은 책
source: 조사 이름 · 집계 기간
- 책 제목: 1
isbn-1:
\`\`\``;

/** 어드민 미리보기의 내 기록 자리 — 로그인한 HJ 의 숫자 대신 자리만 보여 준다 */
const MyRecordPreview = () => (
  <div className='mt-2 rounded-2xl border border-dashed border-line p-5 text-sm text-text-subtle'>
    내 기록 칸 — 공개 페이지에서는 로그인한 사람의 올해 완독 수가, 로그인 안 한
    사람에게는 &quot;내 서재 만들기&quot; 버튼이 보여요.
  </div>
);

/**
 * 어드민 미리보기의 인물관계도 자리 — 본문 [[인물관계도]] 줄이 여기로 바뀐다.
 * 크게 보기까지 그릴 필요는 없어 작은 그림만 보여 준다. 그림이 없으면 공개 페이지에서는 아무것도 안 나온다.
 */
const CharacterMapPreview = ({ image }: { image: StoryImage | null }) => (
  <div className='rounded-2xl border border-dashed border-line p-4 text-sm text-text-subtle'>
    {image ? (
      <>
        <p>
          인물관계도 자리 — 공개 페이지에서는 여기에 관계도(전체 그림 또는 카드
          슬라이드)가 나와요.
        </p>
        {/* eslint-disable-next-line @next/next/no-img-element -- 어드민 미리보기, 원본 주소 그대로 */}
        <img
          src={image.src}
          alt=''
          className='mt-3 w-40 rounded-md border border-line'
        />
      </>
    ) : (
      <p className='text-destructive'>
        인물관계도 자리 — 아래 &quot;인물관계도&quot;에 전체 그림이나 카드를
        올려야 공개 페이지에 나와요.
      </p>
    )}
  </div>
);

const CHARACTERS_PLACEHOLDER = `# 현재 · 2023
강영두: 대온실 수리 보고서를 쓰는 사람
은혜: 영두의 소꿉친구

# 낙원하숙 · 2003
안문자: 낙원하숙 주인`;

type EditableMapCard = { id: number; image: StoryImage };

type BookState =
  | { kind: 'linked'; id: string; title: string; author: string }
  | { kind: 'picked'; book: PickedBook }
  | null;

/**
 * 책 이야기 글쓰기 — 새 글과 고치기를 함께 쓴다.
 *
 * 본문은 마크다운 + 옆 미리보기(HJ 2026-11-23 A안). 미리보기는 공개 페이지와 같은
 * StoryMarkdown 으로 그려서, 보이는 그대로 올라간다.
 * 공개 화면 미리보기는 저장 전 편집 중인 내용을 받는다.
 */
export const StoryEditor = ({
  story,
  previewBook,
}: {
  story: AdminStory | null;
  previewBook?: Omit<StoryPreviewBook, 'id'> | null;
}) => {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(
    null
  );
  const [uploading, setUploading] = useState(false);
  const [tab, setTab] = useState<'write' | 'split'>('write');
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const lastHeading = useRef<HTMLElement | null>(null);

  const [book, setBook] = useState<BookState>(
    story?.bookId
      ? {
          kind: 'linked',
          id: story.bookId,
          title: story.bookTitle,
          author: story.author,
        }
      : null
  );
  const [poll, setPoll] = useState<StoryPollConfig | null>(story?.poll ?? null);
  const locked =
    !!story &&
    !!getStoryPoll(story.slug, story.poll) &&
    (story.pollCounts == null ||
      Object.values(story.pollCounts).some((count) => count > 0));
  const [slug, setSlug] = useState(story?.slug ?? '');
  const [title, setTitle] = useState(story?.title ?? '');
  const [description, setDescription] = useState(story?.description ?? '');
  const [body, setBody] = useState(story?.body ?? '');
  const rankingIsbns = getRankingIsbns(body)
    .slice(0, MAX_RANKING_ISBNS)
    .join(',');
  const [rankingResult, setRankingResult] = useState<{
    query: string;
    books: RankingBook[];
    error?: boolean;
  }>();
  const rankingBooks =
    rankingResult?.query === rankingIsbns ? rankingResult.books : undefined;

  useEffect(() => {
    if (!rankingIsbns) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      const query = new URLSearchParams({ 'rank-isbn': rankingIsbns });
      try {
        const response = await fetch(`/api/admin/stories?${query}`, {
          headers: { 'x-story-editor': '1' },
          signal: controller.signal,
        });
        if (!response.ok) throw new Error('catalog lookup failed');
        const books: RankingBook[] = await response.json();
        if (!controller.signal.aborted)
          setRankingResult({ query: rankingIsbns, books });
      } catch {
        if (!controller.signal.aborted)
          setRankingResult({ query: rankingIsbns, books: [], error: true });
      }
    }, 500);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [rankingIsbns]);
  const [rating, setRating] = useState(story?.rating ?? 0);
  const [mapImage, setMapImage] = useState<StoryImage | null>(
    story?.mapImage ?? null
  );
  const [mapCards, setMapCards] = useState<EditableMapCard[]>(() =>
    (story?.mapCards ?? []).map((image, id) => ({
      id,
      image: { ...image, alt: ownCardAlt(image.alt) },
    }))
  );
  const nextMapCardId = useRef(mapCards.length);
  const cardImages = mapCards.map(({ image }) => image);
  const [charactersText, setCharactersText] = useState(
    story ? formatCharactersText(story.characters) : ''
  );
  const [isPublished, setIsPublished] = useState(story?.isPublished ?? false);
  const [coverImage, setCoverImage] = useState<StoryImage | null>(
    story?.coverImage ?? null
  );
  const [shareImage, setShareImage] = useState<StoryImage | null>(
    story?.shareImage ?? null
  );
  const [coverPosition, setCoverPosition] = useState(
    story?.coverPosition ?? DEFAULT_COVER_POSITION
  );
  // 새 글은 책 후기부터 — 책 없는 글은 다른 분류를 고른다.
  const [kind, setKind] = useState<StoryKind>(story?.kind ?? 'review');

  // 공개 페이지(toStory)와 같은 이름 — 미리보기·그림 설명이 다르게 보이지 않게
  const bookTitle = stripSubtitle(
    book?.kind === 'linked' ? book.title : (book?.book.book_title ?? '')
  );
  const slugError = slug ? validateSlug(slug) : null;
  const busy = isPending || uploading;
  const [headingMode, setHeadingMode] = useState<
    'default' | 'custom' | 'hidden'
  >(
    story?.firstHeading == null
      ? 'default'
      : story.firstHeading === ''
        ? 'hidden'
        : 'custom'
  );
  const [headingText, setHeadingText] = useState(story?.firstHeading ?? '');
  const defaultHeading = defaultFirstHeading(
    slug.trim(),
    Boolean(book) && kind === 'review'
  );
  const firstHeading =
    headingMode === 'default'
      ? null
      : headingMode === 'hidden'
        ? ''
        : headingText.trim();
  const headingMissing = headingMode === 'custom' && !firstHeading;
  const previewSection = storySection(body, firstHeading ?? defaultHeading);
  const reportPreview = readReadingTrendsDraft(slug, body);

  const getPreviewDraft = (): StoryPreviewDraft => ({
    slug: slug.trim(),
    firstHeading,
    poll: parseStoryPoll(poll),
    title: title.trim() || '제목 없는 글',
    bookTitle,
    author: book?.kind === 'linked' ? book.author : (book?.book.author ?? ''),
    rating,
    kind,
    publishedAt: story?.publishedAt || new Date().toISOString(),
    body,
    rankingBooks,
    mapImage,
    mapCards: cardImages,
    characters: parseCharactersText(charactersText),
    book:
      book?.kind === 'linked'
        ? {
            ...previewBook,
            id: book.id,
            cover_image: previewBook?.cover_image ?? null,
          }
        : book
          ? { id: null, cover_image: book.book.cover_image }
          : null,
  });

  const alignPreview = useCallback((offset: number) => {
    const pane = previewRef.current;
    if (!pane) return;
    let current: HTMLElement | null = null;
    for (const heading of pane.querySelectorAll<HTMLElement>(
      '[data-source-offset]'
    )) {
      if (Number(heading.dataset.sourceOffset) > offset) break;
      current = heading;
    }
    if (
      current === lastHeading.current ||
      (current && !current.getClientRects().length)
    )
      return;
    lastHeading.current = current;
    pane.scrollTop = current
      ? pane.scrollTop +
        current.getBoundingClientRect().top -
        pane.getBoundingClientRect().top -
        16
      : 0;
  }, []);

  useEffect(() => {
    if (tab === 'split' && bodyRef.current)
      alignPreview(bodyRef.current.selectionStart);
  }, [tab, alignPreview]);

  const moveMapCard = (id: number, direction: -1 | 1) => {
    if (busy) return;
    setMapCards((cards) => {
      const from = cards.findIndex((card) => card.id === id);
      const to = from + direction;
      if (from === -1 || to < 0 || to >= cards.length) return cards;
      return arrayMove(cards, from, to);
    });
  };

  const onUpload = async (
    files: FileList | null,
    target: 'map' | 'cards' | 'cover' | 'share'
  ) => {
    if (!files?.length) return;
    setUploading(true);
    setMessage(null);
    try {
      if (target === 'share') {
        setShareImage(
          await uploadStoryImageFile(files[0], title, { forShare: true })
        );
      } else if (target === 'cover') {
        const image = await uploadStoryImageFile(
          files[0],
          coverImage?.alt || title,
          { forShare: true }
        );
        setCoverImage(image);
        // 새 그림은 가운데부터 — 앞 그림의 위치가 새 그림에 맞을 리 없다
        setCoverPosition(DEFAULT_COVER_POSITION);
      } else if (target === 'map') {
        const image = await uploadStoryImageFile(
          files[0],
          mapImage?.alt || (bookTitle ? `${bookTitle} 인물관계도` : '')
        );
        setMapImage(image);
      } else {
        // alt 는 빈칸으로 올린다 — 비어 있으면 공개 페이지가 "전체 그림 설명 (n/N)"으로 채운다.
        // 예전엔 여기서 번호를 붙여 저장했는데, 카드를 빼고 다시 올리면 번호가 겹쳤다(4,4,3,4).
        const uploaded: EditableMapCard[] = [];
        for (const file of [...files]) {
          const image = await uploadStoryImageFile(file, '');
          uploaded.push({ id: nextMapCardId.current++, image });
        }
        setMapCards((cards) => [...cards, ...uploaded]);
      }
    } catch (error) {
      setMessage({
        ok: false,
        text:
          error instanceof Error ? error.message : '그림을 올리지 못했어요.',
      });
    } finally {
      setUploading(false);
    }
  };

  /**
   * 본문 "그림 넣기" — 올린 뒤 커서 자리에 마크다운 그림 한 줄을 넣는다.
   * 앞뒤에 빈 줄을 둬서 그림이 문단 사이에 따로 선다. 주소 끝 #가로x세로 는 자리 잡기용(CLS).
   */
  const onInsertBodyImage = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    // 업로드를 기다리는 사이 커서가 움직여도 누른 순간의 자리에 넣는다
    const at = bodyRef.current?.selectionStart ?? body.length;
    setUploading(true);
    setMessage(null);
    try {
      const image = await uploadStoryImageFile(file, '');
      const line = `![그림 설명](${withImageSize(image.src, image)} "캡션(없으면 지우기)")`;
      setBody((current) => {
        const before = current.slice(0, at).replace(/\s*$/, '');
        const after = current.slice(at).replace(/^\s*/, '');
        return [before, line, after].filter(Boolean).join('\n\n');
      });
      setMessage({
        ok: true,
        text: '그림을 넣었어요. "그림 설명"과 "캡션"을 수정해 주세요.',
      });
    } catch (error) {
      setMessage({
        ok: false,
        text:
          error instanceof Error ? error.message : '그림을 올리지 못했어요.',
      });
    } finally {
      setUploading(false);
    }
  };

  const onInsertBodyVideo = async (file: File) => {
    if (!story?.id || busy) return;
    const at = bodyRef.current?.selectionStart ?? body.length;
    setUploading(true);
    setMessage(null);
    try {
      const { marker, poster } = await uploadStoryVideoFile(story.id, file);
      setBody((current) => {
        const before = current.slice(0, at).trimEnd();
        const after = current.slice(at).trimStart();
        return [before, marker, after, poster].filter(Boolean).join('\n\n');
      });
      setMessage({
        ok: true,
        text: poster
          ? '영상과 썸네일을 넣었어요. 저장하면 글에 반영돼요.'
          : '영상을 넣었어요. 이 브라우저에서는 썸네일을 만들지 못했어요.',
      });
    } catch (error) {
      setMessage({
        ok: false,
        text:
          error instanceof Error ? error.message : '영상을 올리지 못했어요.',
      });
    } finally {
      setUploading(false);
    }
  };

  const onSave = () => {
    if (headingMissing) return;
    const input: StoryInput = {
      firstHeading,
      id: story?.id,
      poll,
      isbn: book?.kind === 'picked' ? book.book.isbn : undefined,
      bookId: book?.kind === 'linked' ? book.id : undefined,
      slug,
      title,
      description,
      body,
      rating,
      mapImage,
      mapCards: cardImages,
      coverImage,
      shareImage: coverImage ? shareImage : null,
      coverPosition,
      kind,
      charactersText,
      isPublished,
    };
    setMessage(null);
    startTransition(async () => {
      const result = await saveStory(input);
      if (!result.ok) {
        setMessage({ ok: false, text: result.message });
        return;
      }
      setMessage({
        ok: true,
        text: isPublished
          ? '저장했어요. 공개 페이지에 바로 반영돼요.'
          : '초안으로 저장했어요.',
      });
      // The editor document allows the local video used to capture a poster.
      if (!story) window.location.replace(`/admin/stories/${result.id}`);
      else router.refresh();
    });
  };

  const onSaveKind = () => {
    if (!story || kind === story.kind) return;
    setMessage(null);
    startTransition(async () => {
      const result = await changeStoryKind(story.id, story.kind, kind);
      if (!result.ok) {
        setMessage({ ok: false, text: result.message });
        return;
      }
      setMessage({ ok: true, text: '분류만 저장했어요.' });
      router.refresh();
    });
  };

  const onDelete = () => {
    if (!story) return;
    if (!window.confirm('이 글을 삭제할까요? 되돌릴 수 없어요.')) return;
    startTransition(async () => {
      const result = await deleteStory(story.id);
      if (!result.ok) {
        setMessage({ ok: false, text: result.message });
        return;
      }
      router.replace('/admin/stories');
    });
  };

  return (
    <div className='flex flex-col gap-6'>
      {/* 책 */}
      <section className='flex flex-col gap-2'>
        <h2 className='text-sm font-medium'>책</h2>
        {book && (
          <div className='flex items-center gap-3 rounded-md border border-line p-3'>
            {book.kind === 'picked' && (
              <BookCover
                src={book.book.cover_image || null}
                title={book.book.book_title}
                size='xs'
                small
                decorative
              />
            )}
            <div className='min-w-0 flex-1'>
              <p className='truncate text-sm font-medium'>{bookTitle}</p>
              <p className='truncate text-xs text-text-subtle'>
                {book.kind === 'linked' ? book.author : book.book.author}
              </p>
            </div>
            {book.kind === 'linked' && (
              <Link
                href={`/books/info/${book.id}`}
                target='_blank'
                className='text-xs text-text-subtle underline'
              >
                책 정보
              </Link>
            )}
            <button
              type='button'
              onClick={() => {
                setBook(null);
                setRating(0);
              }}
              aria-label='책 연결 빼기'
              className='rounded p-1 text-text-subtle hover:bg-accent'
            >
              <X className='size-4' aria-hidden />
            </button>
          </div>
        )}
        <BookPicker
          onPick={(picked) => setBook({ kind: 'picked', book: picked })}
        />
        <p className={HINT}>
          책을 연결하면 책 정보 페이지에도 이 글이 표시돼요.
        </p>
        <fieldset className='flex flex-col gap-1.5'>
          <legend className='text-sm'>글 종류</legend>
          <div className='flex flex-wrap gap-4 text-sm'>
            {STORY_KINDS.map((value) => (
              <label key={value} className='flex items-center gap-2'>
                <input
                  type='radio'
                  name='story-kind'
                  checked={kind === value}
                  onChange={() => setKind(value)}
                />
                {STORY_KIND_LABEL[value]}
              </label>
            ))}
          </div>
          {kind === 'review' && !book && (
            <p className='text-xs text-destructive'>
              책 후기는 책을 골라야 저장돼요.
            </p>
          )}
        </fieldset>
      </section>

      {/* 기본 정보 */}
      <section className='grid gap-4 sm:grid-cols-2'>
        <label className={reportPreview ? 'hidden' : `${LABEL} sm:col-span-2`}>
          제목
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={TITLE_MAX}
            placeholder='대온실 수리 보고서 독후감과 인물관계도'
            className={INPUT}
          />
        </label>
        <label className={LABEL}>
          주소(영문)
          <div className='flex items-center gap-1'>
            <span className='shrink-0 text-xs text-text-subtle'>/blog/</span>
            <input
              value={slug}
              readOnly={
                !!reportPreview ||
                locked ||
                !!(story && getStoryPoll(story.slug))
              }
              onChange={(e) => setSlug(e.target.value.toLowerCase())}
              placeholder='daeonsil-repair-report'
              className={INPUT}
            />
          </div>
          {slugError ? (
            <span className='text-xs text-destructive'>{slugError}</span>
          ) : (
            <span className={HINT}>
              {reportPreview
                ? '이 리포트의 공개 주소예요.'
                : '공개 후 주소를 바꾸면 기존 링크가 끊겨요.'}
            </span>
          )}
        </label>
        <label className={LABEL}>
          내 별점
          <AdminSelect
            label='내 별점'
            value={rating}
            onValueChange={setRating}
            disabled={!book}
            className='w-full'
            options={[
              { value: 0, label: '안 보이기' },
              ...[1, 2, 3, 4, 5].map((value) => ({
                value,
                label: `${'★'.repeat(value)} (${value})`,
              })),
            ]}
          />
        </label>
        <label className={`${LABEL} sm:col-span-2`}>
          소개 ({description.length}/{DESCRIPTION_MAX})
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={DESCRIPTION_MAX}
            rows={2}
            placeholder='검색 결과·공유 미리보기에 나오는 한두 문장'
            className={INPUT}
          />
        </label>
        <fieldset
          disabled={!!reportPreview}
          className={
            reportPreview
              ? 'hidden'
              : 'flex min-w-0 flex-col gap-2 sm:col-span-2'
          }
        >
          <legend className='mb-2 text-sm font-semibold'>본문 첫 제목</legend>
          <div className='flex flex-wrap items-center gap-x-5 gap-y-2 text-sm'>
            {(['default', 'custom', 'hidden'] as const).map((mode) => (
              <label
                key={mode}
                className='inline-flex cursor-pointer items-center gap-2 py-1'
              >
                <input
                  type='radio'
                  name='first-heading'
                  value={mode}
                  checked={headingMode === mode}
                  onChange={() => setHeadingMode(mode)}
                />
                {mode === 'default'
                  ? '기본값 (' + (defaultHeading || '제목 없음') + ')'
                  : mode === 'custom'
                    ? '직접 입력'
                    : '숨김'}
              </label>
            ))}
          </div>
          {headingMode === 'custom' && (
            <label className={LABEL}>
              첫 제목 문구 ({headingText.length}/{FIRST_HEADING_MAX})
              <input
                className={INPUT}
                maxLength={FIRST_HEADING_MAX}
                value={headingText}
                onChange={(event) => setHeadingText(event.target.value)}
                placeholder='예) 줄거리와 인물관계도'
                required
              />
            </label>
          )}
          {headingMissing ? (
            <p className='text-xs text-destructive' role='alert'>
              첫 제목을 입력하거나 기본값 또는 숨김을 선택해 주세요.
            </p>
          ) : (
            <p className={HINT}>
              {previewSection.duplicate
                ? '원고 첫 소제목과 같아 화면에는 한 번만 표시해요. 원문은 그대로 유지돼요.'
                : previewSection.heading
                  ? '본문 맨 앞에 표시해요. 목차가 있으면 같은 제목을 사용해요.'
                  : '자동 제목 없이 원고에 쓴 소제목만 표시해요.'}
            </p>
          )}
        </fieldset>
      </section>

      {/* 대표 이미지 */}
      <CoverImageField
        image={coverImage}
        shareImage={shareImage}
        onShareUpload={(files) => void onUpload(files, 'share')}
        onShareRemove={() => setShareImage(null)}
        position={coverPosition}
        busy={busy}
        uploading={uploading}
        onUpload={(files) => void onUpload(files, 'cover')}
        onRemove={() => {
          setCoverImage(null);
          setShareImage(null);
          setCoverPosition(DEFAULT_COVER_POSITION);
        }}
        onAltChange={(alt) =>
          setCoverImage((current) => (current ? { ...current, alt } : current))
        }
        onPositionChange={setCoverPosition}
      />

      {/* 본문 */}
      <section className='flex flex-col gap-3'>
        <div className='flex flex-wrap items-center justify-between gap-2'>
          <h2 className='text-lg font-semibold tracking-tight'>본문</h2>
          <div className='flex flex-wrap items-center gap-2'>
            <div
              className={
                reportPreview
                  ? 'hidden'
                  : 'hidden gap-0.5 rounded-md border border-line p-0.5 lg:flex'
              }
              role='group'
              aria-label='본문 편집 방식'
            >
              {(
                [
                  ['write', '편집'],
                  ['split', '나란히'],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type='button'
                  aria-pressed={tab === value}
                  onClick={() => {
                    lastHeading.current = null;
                    setTab(value);
                  }}
                  className='rounded px-2.5 py-1.5 text-xs aria-pressed:bg-accent aria-pressed:font-semibold'
                >
                  {label}
                </button>
              ))}
            </div>
            <StoryPreviewButton
              getDraft={getPreviewDraft}
              rankingBooks={rankingBooks}
              alternate={
                story?.slug === READING_TRENDS_SLUG &&
                slug.trim() === READING_TRENDS_SLUG &&
                !reportPreview
                  ? {
                      label: '최종 시안 미리보기',
                      getDraft: () => ({
                        ...getPreviewDraft(),
                        body: READING_TRENDS_MARKER,
                      }),
                    }
                  : undefined
              }
            />
          </div>
        </div>
        {reportPreview && (
          <>
            <p className={HINT}>제목이나 문단을 눌러 수정하세요.</p>
            <ReadingTrendsEditor
              title={title}
              prose={reportPreview}
              onTitleChange={setTitle}
              onParagraphChange={(paragraph, value) =>
                setBody((current) =>
                  updateReadingTrendsParagraph(current, paragraph, value)
                )
              }
            />
          </>
        )}
        <div
          className={
            reportPreview ? 'hidden' : 'flex flex-wrap items-start gap-2'
          }
        >
          <label className={BODY_TOOL}>
            <ImagePlus className='size-4' aria-hidden />
            그림 넣기
            <input
              type='file'
              accept='image/png,image/webp,image/jpeg'
              className='sr-only'
              disabled={busy}
              onChange={(e) => {
                void onInsertBodyImage(e.target.files);
                e.target.value = '';
              }}
            />
          </label>
          {story?.id ? (
            <label className={BODY_TOOL}>
              <Video className='size-4' aria-hidden />
              영상 넣기
              <input
                type='file'
                accept='video/mp4,.mp4'
                className='sr-only'
                disabled={busy}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void onInsertBodyVideo(file);
                  event.target.value = '';
                }}
              />
            </label>
          ) : (
            <span className='self-center text-xs text-text-subtle'>
              글을 저장하면 MP4 영상을 넣을 수 있어요.
            </span>
          )}
          <details className='group min-w-0 flex-1 basis-36'>
            <summary
              className={`${BODY_TOOL} list-none [&::-webkit-details-marker]:hidden`}
            >
              <CircleHelp className='size-4 text-text-subtle' aria-hidden />
              작성 도움말
              <ChevronDown
                className='size-3.5 text-text-subtle group-open:rotate-180'
                aria-hidden
              />
            </summary>
            <dl className='mt-2 grid gap-3 rounded-lg border border-line bg-muted p-3 text-sm text-text-body sm:p-4'>
              <div>
                <dt className='font-semibold text-text-strong'>문단과 서식</dt>
                <dd>
                  빈 줄로 문단을 나눠요. <code>## 소제목</code>,{' '}
                  <code>&gt; 인용</code>, <code>**굵게**</code>,{' '}
                  <code>- 목록</code>
                </dd>
              </div>
              <div>
                <dt className='font-semibold text-text-strong'>표</dt>
                <dd>제목 줄과 구분선, 내용의 각 칸을 |로 나눠요.</dd>
                <dd>
                  <pre className='mt-1 whitespace-pre-wrap rounded border border-line px-2 py-1 text-xs'>
                    {
                      '| 월 | 책 | 고른 이유 |\n| --- | --- | --- |\n| 1월 | 행복 강박 | 새해 계획을 돌아보고 싶다. |'
                    }
                  </pre>
                </dd>
              </div>
              <div>
                <dt className='font-semibold text-text-strong'>본문 박스</dt>
                <dd>
                  첫 줄에 <code>&gt; [!BOX]</code>를 쓰고 다음 줄에{' '}
                  <code>&gt;</code>만 쓰면, 이어지는 인용문을 한 박스로 묶어요.
                </dd>
                <dd>
                  <pre className='mt-1 whitespace-pre-wrap rounded border border-line px-2 py-1 text-xs'>
                    {
                      '> [!BOX]\n>\n> 여기에 내용을 적어요.\n>\n> *출처를 적어도 돼요.*'
                    }
                  </pre>
                </dd>
              </div>
              <div>
                <dt className='font-semibold text-text-strong'>
                  그림과 관계도
                </dt>
                <dd>
                  그림은 커서 위치에 들어가요. 대체 텍스트는 그림을 설명하고,
                  캡션은 그림 아래 표시돼요.
                </dd>
                <dd>
                  <code>{MAP_MARKER}</code>를 한 줄에 적으면 관계도가 그 위치에
                  표시돼요. 기본 위치는 글 끝이에요.
                </dd>
              </div>
              <div>
                <dt className='font-semibold text-text-strong'>
                  스포일러 접기
                </dt>
                <dd>
                  접을 내용을 <code>{SPOILER_OPEN}</code>와{' '}
                  <code>{SPOILER_CLOSE}</code> 사이에 적어요.
                </dd>
              </div>
              <div>
                <dt className='font-semibold text-text-strong'>차트</dt>
                <dd>
                  <code>chart</code> 블록에 차트 유형, 값, 출처(
                  <code>source</code>)를 적어요.
                </dd>
                <dd>
                  <button
                    type='button'
                    onClick={() =>
                      setBody((current) =>
                        current.trim()
                          ? `${current.trimEnd()}\n\n${CHART_EXAMPLE}\n`
                          : `${CHART_EXAMPLE}\n`
                      )
                    }
                    className='mt-1 font-medium text-primary underline underline-offset-2'
                  >
                    본문 끝에 차트 예시 넣기
                  </button>
                </dd>
                <dd className='mt-2'>
                  순위와 표지를 함께 보이려면 <code>ranking</code>을 쓰세요.
                  확인된 순위를 최대 5위까지 적고, <code>isbn-1</code>처럼
                  순위별로 기존 공개 도서의 ISBN 13자리를 연결해요. 숫자를
                  비교하려면 <code>value-1: 35.1</code>처럼 각 순위에 값을 적고,{' '}
                  <code>unit: %</code>와 <code>max: 40</code>으로 단위와 막대
                  끝을 설정해요. 책등으로 권수를 보여 주는 차트는{' '}
                  <code>shelf</code>를 써요.
                  <button
                    type='button'
                    onClick={() =>
                      setBody((current) =>
                        current.trim()
                          ? `${current.trimEnd()}\n\n${RANKING_EXAMPLE}\n`
                          : `${RANKING_EXAMPLE}\n`
                      )
                    }
                    className='block mt-1 font-medium text-primary underline underline-offset-2'
                  >
                    본문 끝에 표지 순위 예시 넣기
                  </button>
                </dd>
              </div>
            </dl>
          </details>
        </div>
        <div
          className={
            reportPreview
              ? 'hidden'
              : `grid min-w-0 gap-3 ${tab === 'split' ? 'lg:grid-cols-2' : ''}`
          }
        >
          {!reportPreview && (
            <textarea
              ref={bodyRef}
              aria-label='마크다운 원문'
              value={body}
              onChange={(event) => setBody(event.target.value)}
              onSelect={(event) =>
                alignPreview(event.currentTarget.selectionStart)
              }
              rows={20}
              placeholder='여기에 글을 써 주세요.'
              className={`${INPUT} min-w-0 font-mono leading-relaxed ${tab === 'split' ? 'lg:h-[min(65dvh,38rem)] lg:resize-none' : ''}`}
            />
          )}
          {!reportPreview && tab === 'split' && (
            <div
              ref={previewRef}
              aria-label='본문 미리보기'
              tabIndex={0}
              className='hidden min-w-0 rounded-md border border-line p-4 lg:block lg:h-[min(65dvh,38rem)] lg:overflow-y-auto'
            >
              {body.trim() ? (
                <>
                  {previewSection.heading && (
                    <h2 className='heading-2 mb-5 [overflow-wrap:anywhere]'>
                      {previewSection.heading}
                    </h2>
                  )}
                  {rankingIsbns && rankingBooks === undefined && (
                    <p role='status' className={HINT}>
                      표지를 찾고 있어요.
                    </p>
                  )}
                  {rankingResult?.query === rankingIsbns &&
                    rankingResult?.error && (
                      <p role='status' className={HINT}>
                        표지를 조회하지 못했어요. 실제 공개 목록에서 다시 확인해
                        주세요.
                      </p>
                    )}
                  <StoryMarkdown
                    rankingBooks={rankingBooks}
                    body={previewSection.body}
                    preview
                    headingLevel={previewSection.heading ? 3 : 2}
                    onHeadingNavigate={(offset) => {
                      if (bodyRef.current)
                        focusMarkdownOffset(bodyRef.current, offset);
                    }}
                    renderMyRecord={() => <MyRecordPreview />}
                    renderCharacterMap={() => (
                      <CharacterMapPreview
                        image={mapImage ?? cardImages[0] ?? null}
                      />
                    )}
                  />
                </>
              ) : (
                <p className={HINT}>미리보기가 여기에 보여요.</p>
              )}
            </div>
          )}
        </div>
      </section>

      <StoryPollEditor
        slug={slug.trim()}
        poll={poll}
        onChange={setPoll}
        hasMap={!!mapImage || cardImages.length > 0}
        locked={locked}
        counts={story?.pollCounts}
      />
      {/* 인물관계도 */}
      <section className='flex flex-col gap-3'>
        <h2 className='text-sm font-medium'>인물관계도</h2>
        <div className='flex flex-wrap items-start gap-4'>
          {mapImage && (
            // 어드민 미리보기 — 원본 주소를 그대로 그린다
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={mapImage.src}
              alt=''
              className='w-40 rounded-md border border-line'
            />
          )}
          <div className='flex min-w-60 flex-1 flex-col gap-2'>
            <div className='flex flex-wrap gap-2'>
              <label className='inline-flex cursor-pointer items-center gap-1 rounded-md border border-line px-3 py-2 text-sm hover:bg-accent'>
                <ImagePlus className='size-4' aria-hidden />
                {mapImage ? '전체 그림 바꾸기' : '전체 그림 올리기'}
                <input
                  type='file'
                  accept='image/png,image/webp,image/jpeg'
                  className='sr-only'
                  disabled={busy}
                  onChange={(e) => {
                    void onUpload(e.target.files, 'map');
                    e.target.value = '';
                  }}
                />
              </label>
              {mapImage && (
                <button
                  type='button'
                  onClick={() => {
                    setMapImage(null);
                    setMapCards([]);
                  }}
                  className='rounded-md border border-line px-3 py-2 text-sm text-destructive hover:bg-accent'
                >
                  그림 빼기
                </button>
              )}
            </div>
            {mapImage && (
              <label className={LABEL}>
                그림 설명(alt)
                <input
                  value={mapImage.alt}
                  onChange={(e) =>
                    setMapImage({ ...mapImage, alt: e.target.value })
                  }
                  className={INPUT}
                />
                <span className={HINT}>
                  그림에 등장하는 인물이나 관계를 짧게 설명해 주세요.
                </span>
              </label>
            )}
            <p className={HINT}>PNG·WEBP·JPG {uploading && '올리는 중…'}</p>
          </div>
        </div>

        {/* 카드는 전체 그림 없이도 올릴 수 있다(2026-12-01) — 카드만 있으면 PC·폰 모두 슬라이드 */}
        <div className='flex flex-col gap-2 rounded-md border border-dashed border-line p-3'>
          <div className='flex flex-wrap items-center gap-2'>
            <span className='text-sm'>관계도 카드(선택)</span>
            <label className='inline-flex cursor-pointer items-center gap-1 rounded-md border border-line px-3 py-1.5 text-xs hover:bg-accent'>
              <ImagePlus className='size-3.5' aria-hidden />
              카드 추가
              <input
                type='file'
                accept='image/png,image/webp,image/jpeg'
                multiple
                className='sr-only'
                disabled={busy}
                onChange={(e) => {
                  void onUpload(e.target.files, 'cards');
                  e.target.value = '';
                }}
              />
            </label>
          </div>
          <p className={HINT}>
            전체 그림과 카드를 함께 올리면 모바일에서 카드가 먼저 보여요.
          </p>
          {mapCards.length > 0 && (
            <ul className='flex flex-col gap-3'>
              {mapCards.map(({ id, image: card }, index) => (
                <li key={id} className='flex items-start gap-3'>
                  <div className='relative shrink-0'>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={card.src}
                      alt=''
                      className='h-28 max-w-28 rounded border border-line object-contain'
                    />
                    <span className='absolute top-1 left-1 rounded bg-background/90 px-1 text-xs'>
                      {index + 1}
                    </span>
                    <button
                      type='button'
                      aria-label={`${index + 1}번 카드 빼기`}
                      onClick={() =>
                        setMapCards((cards) =>
                          cards.filter((entry) => entry.id !== id)
                        )
                      }
                      className='absolute top-1 right-1 grid size-6 place-items-center rounded bg-background/90'
                    >
                      <X className='size-3.5' aria-hidden />
                    </button>
                  </div>
                  <div className='min-w-0 flex-1 space-y-2'>
                    <label className={LABEL}>
                      {index + 1}번 카드 그림 설명(선택)
                      <input
                        value={card.alt}
                        onChange={(e) =>
                          setMapCards((cards) =>
                            cards.map((entry) =>
                              entry.id === id
                                ? {
                                    ...entry,
                                    image: {
                                      ...entry.image,
                                      alt: e.target.value,
                                    },
                                  }
                                : entry
                            )
                          )
                        }
                        // 비워 두면 공개 페이지에 이렇게 나간다
                        placeholder={mapCardAlt({
                          card: { ...card, alt: '' },
                          index,
                          total: mapCards.length,
                          fullAlt:
                            mapImage?.alt ||
                            (bookTitle ? `${bookTitle} 인물관계도` : ''),
                        })}
                        className={INPUT}
                      />
                    </label>
                    {mapCards.length > 1 && (
                      <div className='flex flex-wrap gap-1'>
                        <Button
                          type='button'
                          variant='outline'
                          size='sm'
                          className={MOVE_BUTTON}
                          aria-label={`${index + 1}번 카드 위로 이동`}
                          aria-disabled={busy || index === 0}
                          onClick={() => moveMapCard(id, -1)}
                        >
                          <ArrowUp className='size-3.5' aria-hidden />
                          위로
                        </Button>
                        <Button
                          type='button'
                          variant='outline'
                          size='sm'
                          className={MOVE_BUTTON}
                          aria-label={`${index + 1}번 카드 아래로 이동`}
                          aria-disabled={busy || index === mapCards.length - 1}
                          onClick={() => moveMapCard(id, 1)}
                        >
                          <ArrowDown className='size-3.5' aria-hidden />
                          아래로
                        </Button>
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* 등장인물 */}
      <section className='flex flex-col gap-2'>
        <h2 className='text-sm font-medium'>등장인물(선택)</h2>
        <p className={HINT}>
          <code># 묶음 이름</code> 아래에 <code>이름: 설명</code>을 한 줄씩
          적어요.
        </p>
        <textarea
          value={charactersText}
          onChange={(e) => setCharactersText(e.target.value)}
          rows={10}
          placeholder={CHARACTERS_PLACEHOLDER}
          className={`${INPUT} font-mono`}
        />
      </section>

      {/* 저장 */}
      <section className='sticky bottom-0 flex flex-wrap items-center gap-3 border-t border-line bg-background py-3'>
        <label className='flex items-center gap-2 text-sm'>
          <input
            type='checkbox'
            checked={isPublished}
            onChange={(e) => setIsPublished(e.target.checked)}
          />
          공개
        </label>
        <button
          type='button'
          onClick={onSave}
          disabled={busy || Boolean(slugError) || headingMissing}
          className='rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50'
        >
          {isPending ? '저장 중…' : '저장'}
        </button>
        {story && story.kind !== kind && (
          <Button
            type='button'
            variant='outline'
            size='sm'
            onClick={onSaveKind}
            disabled={busy || (kind === 'review' && !story.bookId)}
          >
            분류만 저장
          </Button>
        )}
        {story?.isPublished && (
          <Link
            href={storyPath(story.slug)}
            target='_blank'
            className='inline-flex items-center gap-1 text-sm text-text-subtle underline'
          >
            공개 페이지 보기
            <ExternalLink className='size-3.5' aria-hidden />
          </Link>
        )}
        {story && (
          <button
            type='button'
            onClick={onDelete}
            disabled={busy || locked}
            className='ml-auto inline-flex items-center gap-1 rounded-md border border-line px-3 py-2 text-sm text-destructive hover:bg-accent disabled:opacity-50'
          >
            <Trash2 className='size-4' aria-hidden />
            삭제
          </button>
        )}
        {message && (
          <p
            role='status'
            className={`w-full text-sm ${message.ok ? 'text-text-subtle' : 'text-destructive'}`}
          >
            {message.text}
          </p>
        )}
      </section>
    </div>
  );
};
