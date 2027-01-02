import { renderToStaticMarkup } from 'react-dom/server';

import { describe, expect, it, vi } from 'vitest';

import { RoomActions, RoomZoomControls, showAnnualRecap } from './RoomToolbar';

describe('방 상단 메뉴', () => {
  it.each([
    [false, 11, 2027, false],
    [false, 12, 2027, true],
    [true, 12, 2027, false],
    [false, 1, 2028, false],
    [false, 12, 2028, false],
  ] as const)(
    '방문자 %s, %i월, %i년의 결산 표시',
    (visitor, month, year, visible) => {
      const actions = renderToStaticMarkup(
        <RoomActions
          guestbookLabel={visitor ? '방명록 남기기' : '방명록'}
          unread={visitor ? 0 : 2}
          onGuestbook={vi.fn()}
          recapYear={
            showAnnualRecap(visitor, month, year, 2027) ? 2027 : undefined
          }
          onRecap={vi.fn()}
          onCustomize={visitor ? undefined : vi.fn()}
          preview={false}
        />
      );
      expect(actions.includes('2027년 독서 결산')).toBe(visible);
      expect(actions.includes('서재 꾸미기')).toBe(!visitor);
      expect(actions).toContain(
        visitor ? '방명록 남기기' : '방명록 · 새 글 2개'
      );
    }
  );

  it('제스처로 바뀐 중간 배율도 반올림해 기본 구도 버튼에 표시한다', () => {
    const controls = renderToStaticMarkup(
      <RoomZoomControls
        zoom={1.679}
        fit={false}
        max={4}
        onStep={vi.fn()}
        onReset={vi.fn()}
        previewRef={null}
      />
    );
    expect(controls).toContain('168% · 기본 구도로 돌아가기');
    expect(controls).toContain('서재 확대');
    expect(controls).toContain('서재 축소');
  });
});
