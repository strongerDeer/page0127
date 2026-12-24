import { describe, expect, it } from 'vitest';

import { MY_ROOM_PATH, publicRoomPath } from './roomPath';

describe('자라는 서재 주소', () => {
  it('남의 방은 /아이디/room 공개 주소다', () => {
    expect(publicRoomPath('stronger_khj')).toBe('/stronger_khj/room');
  });

  it('아이디에 주소 예약 문자가 있어도 경로 한 칸을 넘지 않는다', () => {
    expect(publicRoomPath('a/b?c')).toBe('/a%2Fb%3Fc/room');
  });

  it('내 방은 로그인 전용 주소 하나다', () => {
    expect(MY_ROOM_PATH).toBe('/library/room');
  });
});
