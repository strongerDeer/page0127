import { renderToStaticMarkup } from 'react-dom/server';

import { describe, expect, it, vi } from 'vitest';

import { LibraryRoomProfile } from './LibraryRoomProfile';

const profile = (visitor: boolean, embedded: boolean) =>
  renderToStaticMarkup(
    <LibraryRoomProfile
      embedded={embedded}
      visitor={visitor}
      name="독자"
      username="reader"
      bio={null}
      photo={null}
      identity={null}
      card={{ ownerName: '독자', year: 2026, yearCount: 1, totalCount: 1, yearBook: null }}
      reading={[]}
      readingData={null}
      yearBooks={[]}
      yearBook={null}
      candidates={[]}
      canAddBook={!visitor}
      onOpenBook={vi.fn()}
      onPickYearBook={vi.fn()}
      recap={<button>2026년 독서 결산</button>}
      onGuestbook={vi.fn()}
      canLeaveGuestbookNote={visitor}
    />
  );

describe.each([false, true])('독서 기록 패널 (embedded=%s)', (embedded) => {
  it('본인에게만 독서 결산을 제공하고 방문자의 공개 기록과 방명록은 유지한다', () => {
    expect(profile(false, embedded)).toContain('2026년 독서 결산');
    const visitor = profile(true, embedded);
    expect(visitor).not.toContain('독서 결산');
    expect(visitor).toContain('2026년의 책');
    expect(visitor).toContain('방명록 남기기');
    expect(visitor).toContain('내 서재');
  });
});
