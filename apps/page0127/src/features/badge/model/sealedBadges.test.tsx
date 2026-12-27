import { renderToStaticMarkup } from 'react-dom/server';

import { describe, expect, it } from 'vitest';

import { createTestBook } from '@/entities/book/model/createTestBook';

import { recentRoomBadges } from '@/features/growing-library/model/roomBadge';

import { BadgeCollection } from '../ui/BadgeCollection';
import { BadgeEvidenceBooks } from '../ui/BadgeEvidenceBooks';
import { BadgeSummary } from '../ui/BadgeSummary';
import { getBadgeEvidence } from './badgeEvidence';
import { computeBadges } from './badges';
import { applySealedBadges, sealBadges } from './sealedBadges';

const base = { readingGoal: null, firstTasteAnalysisAt: null };

const comic = (index: number, isPublic: boolean) =>
  createTestBook({
    id: `${isPublic ? 'open' : 'SECRET'}-${index}`,
    isbn: `${isPublic ? 'open' : 'SECRET'}-isbn-${index}`,
    title: `${isPublic ? '공개' : 'SECRET'} 만화 ${index}`,
    author: isPublic ? '공개 작가' : 'SECRET 작가',
    category: '만화',
    completed_date: `2024-01-0${index}`,
    is_public: isPublic,
  });

const publicBooks = [comic(1, true), comic(2, true)];
const privateBooks = [comic(3, false)];

describe('비공개 책으로 받은 배지', () => {
  it('주인은 비공개 완독 책으로도 배지와 근거를 받는다', () => {
    const comics = computeBadges({
      ...base,
      books: [...publicBooks, ...privateBooks],
    }).find((badge) => badge.id === 'comics');
    expect(comics).toMatchObject({
      earned: true,
      level: 1,
      book: { id: 'SECRET-3' },
    });
  });

  it('주인의 근거 목록에서 비공개 책에만 비공개라고 적는다', () => {
    const html = renderToStaticMarkup(
      <BadgeEvidenceBooks
        evidence={
          getBadgeEvidence(
            computeBadges({
              ...base,
              books: [...publicBooks, ...privateBooks],
            }).find((badge) => badge.id === 'comics')!,
            { ...base, books: [...publicBooks, ...privateBooks] }
          )!
        }
      />
    );
    expect(html).toContain('공개 만화 1');
    expect(html.match(/>비공개</g)).toHaveLength(1);
  });

  it('방문자에게는 배지와 받은 날짜만 주고 책 정보는 하나도 담지 않는다', () => {
    const sealed = sealBadges({ ...base, publicBooks, privateBooks });
    const comics = sealed.find((badge) => badge.id === 'comics');
    expect(comics).toMatchObject({
      earned: true,
      level: 1,
      earnedAt: '2024-01-03',
      book: null,
      progress: null,
    });
    // 화면이 아니라 브라우저로 보내는 값 자체를 검사한다
    expect(JSON.stringify(sealed)).not.toContain('SECRET');
  });

  it('방문자 화면 두 곳과 자라는 서재에 배지는 보이고 책 제목은 안 보인다', () => {
    const sealedBadges = sealBadges({ ...base, publicBooks, privateBooks });
    const props = {
      ...base,
      books: publicBooks,
      sealedBadges,
      username: 'reader',
      isOwner: false,
    };
    for (const html of [
      renderToStaticMarkup(<BadgeCollection {...props} />),
      renderToStaticMarkup(<BadgeSummary {...props} />),
    ]) {
      expect(html).toContain('컷과 컷 사이');
      expect(html).not.toContain('SECRET');
    }
    const room = recentRoomBadges(props, sealedBadges);
    expect(room.some((badge) => badge.id === 'comics')).toBe(true);
    expect(JSON.stringify(room)).not.toContain('SECRET');
  });

  it('공개 책만으로 같은 단계를 받으면 봉인하지 않아 공개 책 목록이 그대로 남는다', () => {
    const open = [comic(1, true), comic(2, true), comic(3, true)];
    const sealed = sealBadges({
      ...base,
      publicBooks: open,
      privateBooks: [comic(4, false)],
    });
    expect(sealed.some((badge) => badge.id === 'comics')).toBe(false);
  });

  it('비공개 책이 없거나 아직 완독 전이면 봉인할 배지가 없다', () => {
    expect(sealBadges({ ...base, publicBooks, privateBooks: [] })).toEqual([]);
    expect(
      sealBadges({
        ...base,
        publicBooks: [],
        privateBooks: [{ ...comic(3, false), status: 'reading' }],
      })
    ).toEqual([]);
  });

  it('봉인한 배지는 같은 종류를 바꿔 넣을 뿐 개수를 늘리지 않는다', () => {
    const badges = computeBadges({ ...base, books: publicBooks });
    const merged = applySealedBadges(
      badges,
      sealBadges({ ...base, publicBooks, privateBooks })
    );
    expect(merged.map((badge) => badge.id)).toEqual(
      badges.map((badge) => badge.id)
    );
  });
});
