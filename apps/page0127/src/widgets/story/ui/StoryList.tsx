'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

import { cn, Input } from '@repo/ui';
import { ChevronDown, ListChecks, Network, Search, X } from 'lucide-react';

import { mapThumb } from '@/entities/story/model/mapThumb';
import { useCurrentUserContext } from '@/entities/user';

import { matchingCharacter, searchStories } from '../model/searchStories';
import { MapRequest } from './MapRequest';
import { MyMapRequests } from './MyMapRequests';
import { StoryListItem, StoryMapCard } from './StoryListItem';

import type { StorySummary } from '@/entities/story';

// 정적 HTML에는 전체 목록을 남기고, 공유 링크·뒤로 가기에서는 주소의 조건을 복원한다.
// replaceState 자체는 popstate를 보내지 않는다.
const changes = new EventTarget();
const subscribe = (notify: () => void) => {
  window.addEventListener('popstate', notify);
  changes.addEventListener('change', notify);
  return () => {
    window.removeEventListener('popstate', notify);
    changes.removeEventListener('change', notify);
  };
};

const replaceSearch = (url: URL) => {
  if (url.href === window.location.href) return;
  window.history.replaceState(null, '', url);
  changes.dispatchEvent(new Event('change'));
};

const clearRequest = () => {
  const url = new URL(window.location.href);
  url.searchParams.delete('request');
  if (url.hash === '#map-request') url.hash = '';
  replaceSearch(url);
};

const updateFilters = (query: string, mapsOnly: boolean) => {
  const url = new URL(window.location.href);
  if (query) url.searchParams.set('q', query);
  else url.searchParams.delete('q');
  if (mapsOnly) url.searchParams.set('view', 'maps');
  else url.searchParams.delete('view');
  if (url.hash === '#map-request') url.hash = '';
  if (!mapsOnly) url.searchParams.delete('request');
  replaceSearch(url);
};

const FILTER_CLASS =
  'inline-flex min-h-9 items-center gap-1 rounded-full border border-line bg-card px-3 text-[13px] font-semibold text-text-body max-[355px]:px-2 hover:bg-sunken aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground';

export const StoryList = ({ stories }: { stories: StorySummary[] }) => {
  const { currentUser } = useCurrentUserContext();
  const [requestsOpen, setRequestsOpen] = useState(false);
  const requestButton = useRef<HTMLButtonElement>(null);
  const showRequests = () => {
    setRequestsOpen(true);
    requestButton.current?.focus({ preventScroll: true });
    requestButton.current?.scrollIntoView({ block: 'start' });
  };
  const searchButton = useRef<HTMLButtonElement>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const search = useSyncExternalStore(
    subscribe,
    () => window.location.search,
    () => ''
  );
  const params = new URLSearchParams(search);
  const [draft, setDraft] = useState<string | null>(null);
  const query = draft ?? params.get('q') ?? '';
  const showMobileSearch = searchOpen || !!query;
  const mapsOnly = params.get('view') === 'maps';
  const matches = searchStories(stories, query);
  const maps = matches.filter((story) => mapThumb(story));
  const visible = mapsOnly ? maps : matches;
  const Item = mapsOnly ? StoryMapCard : StoryListItem;

  // 목록은 입력 즉시 바꾸고, 주소는 한글 조합 중 매 타마다 바꾸지 않는다.
  useEffect(() => {
    if (draft === null) return;
    const timer = setTimeout(() => updateFilters(draft, mapsOnly), 350);
    return () => clearTimeout(timer);
  }, [draft, mapsOnly]);

  // 공유 주소로 검색 결과를 열 때는 모바일 키보드를 띄우지 않는다.
  useEffect(() => {
    if (searchOpen) input.current?.focus();
  }, [searchOpen]);

  const closeSearch = () => {
    // Escape로 닫을 때 입력창의 blur 처리가 끝난 다음 주소에서 검색어를 지운다.
    searchButton.current?.focus();
    setSearchOpen(false);
    setDraft(null);
    updateFilters('', mapsOnly);
  };

  const clearQuery = () => {
    setDraft(null);
    updateFilters('', mapsOnly);
    input.current?.focus();
  };

  return (
    <div className='flex flex-col gap-4'>
      <div className='flex flex-wrap items-center gap-2 max-[355px]:gap-x-1'>
        <div
          role='group'
          aria-label='책 이야기 보기'
          className='mr-auto flex gap-1.5 max-[355px]:gap-1'
        >
          <button
            type='button'
            aria-pressed={!mapsOnly}
            className={FILTER_CLASS}
            onClick={() => updateFilters(query, false)}
          >
            전체 <span className='tabular-nums'>{matches.length}</span>
          </button>
          <button
            type='button'
            aria-pressed={mapsOnly}
            className={FILTER_CLASS}
            onClick={() => updateFilters(query, true)}
          >
            <Network aria-hidden className='size-3.5' />
            인물관계도 <span className='tabular-nums'>{maps.length}</span>
          </button>
        </div>
        {mapsOnly && (
          <a
            href='#map-request'
            aria-label='인물관계도 신청하기'
            className='inline-flex min-h-9 items-center text-[13px] font-semibold text-primary hover:underline max-[355px]:text-xs sm:mr-2'
          >
            신청하기 ↓
          </a>
        )}
        <button
          ref={searchButton}
          type='button'
          aria-expanded={showMobileSearch}
          aria-controls='story-search'
          aria-label={
            showMobileSearch ? '책 이야기 검색 닫기' : '책 이야기 검색 열기'
          }
          onClick={() =>
            showMobileSearch ? closeSearch() : setSearchOpen(true)
          }
          className='grid size-9 shrink-0 place-items-center rounded-full border border-line bg-card text-text-body hover:bg-sunken focus-visible:outline-2 focus-visible:outline-primary sm:hidden'
        >
          {showMobileSearch ? (
            <X aria-hidden className='size-[18px]' />
          ) : (
            <Search aria-hidden className='size-[18px]' />
          )}
        </button>
        <div
          id='story-search'
          className={cn(
            'relative w-full sm:w-64 lg:w-72',
            !showMobileSearch && 'max-sm:hidden'
          )}
        >
          <Search
            aria-hidden
            className='pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-text-subtle'
          />
          <Input
            ref={input}
            type='search'
            aria-label='책 이야기 검색'
            placeholder='책 제목, 저자, 등장인물 검색'
            value={query}
            onFocus={() => {
              if (query) setSearchOpen(true);
            }}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={() => {
              if (draft !== null) updateFilters(draft, mapsOnly);
              setDraft(null);
            }}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing) return;
              if (event.key === 'Enter') event.currentTarget.blur();
              if (event.key === 'Escape') {
                event.preventDefault();
                closeSearch();
              }
            }}
            className='h-10 rounded-full border-line bg-card pr-3 pl-9 text-base shadow-none sm:h-9 sm:pr-9 sm:text-sm [&::-webkit-search-cancel-button]:hidden'
          />
          {query && (
            <button
              type='button'
              aria-label='책 이야기 검색어 지우기'
              onClick={clearQuery}
              className='absolute inset-y-0 right-0 hidden w-9 place-items-center rounded-full text-text-subtle hover:text-text-strong sm:grid'
            >
              <X aria-hidden className='size-4' />
            </button>
          )}
        </div>
      </div>
      {currentUser && (mapsOnly || !visible.length) && (
        <section className='rounded-xl border border-line bg-card px-4'>
          <button
            ref={requestButton}
            type='button'
            aria-expanded={requestsOpen}
            aria-controls='my-map-requests'
            onClick={() => setRequestsOpen(!requestsOpen)}
            className='flex min-h-12 w-full scroll-mt-24 items-center gap-2 text-sm font-semibold text-text-strong'
          >
            <ListChecks aria-hidden className='size-4 text-primary' />내 신청
            목록
            <ChevronDown
              aria-hidden
              className={`ml-auto size-4 text-text-subtle ${requestsOpen ? 'rotate-180' : ''}`}
            />
          </button>
          <div id='my-map-requests' hidden={!requestsOpen}>
            {requestsOpen && <MyMapRequests userId={currentUser.id} />}
          </div>
        </section>
      )}
      <p role='status' className='sr-only'>
        {mapsOnly ? '인물관계도' : '책 이야기'} {visible.length}편
      </p>
      {visible.length > 0 ? (
        <ul
          className={
            mapsOnly
              ? 'grid grid-cols-2 gap-x-4 gap-y-7 pb-3 sm:grid-cols-3 sm:gap-x-5'
              : 'divide-y divide-line-soft border-y border-line-soft'
          }
        >
          {visible.map((story) => (
            <li key={story.id}>
              <Item
                story={story}
                matchedName={matchingCharacter(story, query)}
              />
            </li>
          ))}
        </ul>
      ) : (
        <div className='border-t border-line-soft py-12 text-center text-sm text-text-subtle'>
          <p>
            {mapsOnly
              ? '찾으시는 인물관계도가 없어요.'
              : !stories.length && !query
                ? '첫 이야기를 준비하고 있어요.'
                : '검색 결과가 없어요.'}
          </p>
          {matches.length > 0 ? (
            <button
              type='button'
              onClick={() => updateFilters(query, false)}
              className='mt-2 p-2 font-semibold text-primary'
            >
              전체 이야기에서 보기
            </button>
          ) : query ? (
            <button
              type='button'
              onClick={clearQuery}
              className='mt-2 p-2 font-semibold text-primary'
            >
              검색어 지우기
            </button>
          ) : null}
        </div>
      )}
      {(mapsOnly || !visible.length) && (
        <MapRequest
          onShowRequests={showRequests}
          stories={stories}
          returnIsbn={params.get('request')}
          onClearRequest={clearRequest}
        />
      )}
    </div>
  );
};
