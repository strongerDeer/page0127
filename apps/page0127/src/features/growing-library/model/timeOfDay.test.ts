import { describe, expect, it } from 'vitest';

import {
  formatClock,
  normalizeMinutes,
  ROOM_LIGHT,
  seoulMinutes,
  timeOfDayAt,
} from './timeOfDay';

const at = (h: number, m = 0) => h * 60 + m;

describe('시간대', () => {
  it('경계: 새벽 4~7시, 낮 7~17시, 저녁 17~20시, 나머지 밤', () => {
    expect(timeOfDayAt(at(3, 59))).toBe('night');
    expect(timeOfDayAt(at(4))).toBe('dawn');
    expect(timeOfDayAt(at(6, 59))).toBe('dawn');
    expect(timeOfDayAt(at(7))).toBe('day');
    expect(timeOfDayAt(at(16, 59))).toBe('day');
    expect(timeOfDayAt(at(17))).toBe('dusk');
    expect(timeOfDayAt(at(20))).toBe('night');
    expect(timeOfDayAt(at(0))).toBe('night');
  });

  it('낮에는 막을 씌우지 않고 조명도 끈다', () => {
    expect(ROOM_LIGHT.day.shade).toBeNull();
    expect(ROOM_LIGHT.day.lampGlow).toBe(0);
    expect(ROOM_LIGHT.night.lampGlow).toBeGreaterThan(ROOM_LIGHT.dusk.lampGlow);
  });

  it('밤도 책이 보일 만큼만 어둡게(막 불투명도 0.7 미만)', () => {
    expect(ROOM_LIGHT.night.shade!.opacity).toBeLessThan(0.7);
  });
});

describe('서울 시각', () => {
  it('UTC 와 9시간 차이 — 기기 시간대와 상관없다', () => {
    expect(seoulMinutes(new Date('2026-12-07T15:30:00Z'))).toBe(at(0, 30));
    expect(seoulMinutes(new Date('2026-12-07T03:05:00Z'))).toBe(at(12, 5));
  });
});

describe('시계', () => {
  it('표시는 HH:MM, 범위를 넘으면 하루 안으로 접는다', () => {
    expect(formatClock(at(7, 5))).toBe('07:05');
    expect(normalizeMinutes(-15)).toBe(at(23, 45));
    expect(formatClock(at(24, 10))).toBe('00:10');
  });
});
