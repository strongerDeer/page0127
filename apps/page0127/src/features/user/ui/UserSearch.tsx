'use client';

import { useState } from 'react';

import { Button, StatePanel } from '@repo/ui';
import { Input } from '@repo/ui';
import { useQuery } from '@tanstack/react-query';
import { Search, X } from 'lucide-react';

import { trackEvent } from '@/shared/lib/analytics/trackEvent';
import { BookLoading } from '@/shared/ui/BookLoading';

import { userApi, userKeys } from '@/entities/user';

import { UserCard } from '@/features/follow/ui/UserCard';

/**
 * 사용자 검색 컴포넌트
 *
 * 학습 포인트:
 * - debounce 없이 검색 버튼 클릭 방식
 * - React Query enabled 옵션으로 조건부 쿼리 실행
 * - 검색어 초기화 기능
 */
type UserSearchProps = {
  currentUserId?: string; // 현재 로그인한 사용자 ID
  /** 검색어가 없을 때 빈 안내 대신 보여 줄 내용 (서버에서 그린 추천 리더) */
  emptyState?: React.ReactNode;
};

export const UserSearch = ({ currentUserId, emptyState }: UserSearchProps) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeQuery, setActiveQuery] = useState('');

  const { data: users = [], isLoading } = useQuery({
    queryKey: userKeys.search(activeQuery),
    queryFn: () => userApi.searchUsers(activeQuery),
    enabled: activeQuery.trim().length > 0,
  });

  const handleSearch = () => {
    if (searchQuery.trim().length > 0) {
      setActiveQuery(searchQuery.trim());
      // 리더 이름은 보내지 않는다
      trackEvent('reader_search');
    }
  };

  const handleClear = () => {
    setSearchQuery('');
    setActiveQuery('');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      handleSearch();
    }
  };

  return (
    <div className='space-y-4'>
      {/* 검색 입력 */}
      <div className='flex gap-2'>
        <div className='relative flex-1'>
          <Search className='absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground' />
          <Input
            type='text'
            aria-label='사용자 검색'
            placeholder='사용자 검색 (닉네임 또는 사용자명)'
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            className='pl-10 pr-10'
          />
          {searchQuery && (
            <button
              type='button'
              aria-label='검색어 지우기'
              onClick={handleClear}
              className='absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground'
            >
              <X className='h-4 w-4' />
            </button>
          )}
        </div>
        <Button
          onClick={handleSearch}
          disabled={searchQuery.trim().length === 0 || isLoading}
        >
          검색
        </Button>
      </div>

      {/* 로딩 상태 */}
      {isLoading && (
        <BookLoading label='리더를 찾는 중…' className='py-8' delayed />
      )}

      {/* 검색 결과 */}
      {!isLoading && activeQuery && (
        <div className='space-y-2'>
          <p className='text-sm text-muted-foreground'>
            &quot;{activeQuery}&quot; 검색 결과 ({users.length}명)
          </p>

          {users.length === 0 ? (
            <StatePanel message='검색 결과가 없어요.' />
          ) : (
            <div className='space-y-2'>
              {users.map((user) => (
                <UserCard
                  key={user.id}
                  user={user}
                  currentUserId={currentUserId}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* 초기 상태 — 추천 리더가 있으면 그것을, 없으면 안내를 */}
      {!activeQuery && !isLoading && emptyState}
      {!activeQuery && !isLoading && !emptyState && (
        <StatePanel
          message='닉네임 또는 사용자명으로 검색해보세요'
          icon={<Search className='size-10' />}
        />
      )}
    </div>
  );
};
