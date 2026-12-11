import { describe, expect, it } from 'vitest';

import { READING_PERSONALITY_TYPES } from '@/entities/taste-analysis/model/personalityTypes';

import {
  analysisRoomPersonality,
  pendingRoomResults,
  readAppliedRoomPersonality,
  type RoomPersonalityResult,
  roomPersonalityType,
} from './roomPersonalityResult';

describe('서재 성향 연결', () => {
  it('모든 AI 분석 타입을 같은 성향 테스트 주소와 연결한다', () => {
    expect(READING_PERSONALITY_TYPES).toHaveLength(16);
    for (const type of READING_PERSONALITY_TYPES) {
      const matching = analysisRoomPersonality(type.name);
      expect(matching).toBeDefined();
      expect(roomPersonalityType(matching?.id)?.name).toBe(type.name);
    }
  });

  it('계열 단위 옛 분석은 대표 타입으로 연결하고 알 수 없는 값은 건너뛴다', () => {
    expect(
      analysisRoomPersonality('좋은 문장을 오래 곱씹는 사람')
    ).toMatchObject({
      id: 'underline',
      family: '좋은 문장을 오래 곱씹는 사람',
    });
    expect(analysisRoomPersonality('미분류')).toBeUndefined();
    expect(roomPersonalityType('toString')).toBeUndefined();
    expect(
      readAppliedRoomPersonality({ slug: 'pause', appliedAt: 'invalid' })
    ).toBeNull();
  });

  it('적용한 성향과 다른 결과만 최신순으로 보여 준다', () => {
    const test: RoomPersonalityResult = {
      id: '1',
      source: 'test',
      name: '밑줄을 모으는 사람',
      slug: 'underline',
      createdAt: '2026-12-01T00:00:00Z',
    };
    const analysis: RoomPersonalityResult = {
      id: '2',
      source: 'analysis',
      name: '쉼표를 찾는 사람',
      slug: 'pause',
      createdAt: '2026-12-07T00:00:00Z',
    };
    expect(pendingRoomResults([test, analysis], null)).toEqual([
      analysis,
      test,
    ]);
    const applied = {
      slug: 'underline',
      appliedAt: '2026-12-02T00:00:00Z',
    } as const;
    expect(pendingRoomResults([test, analysis], applied)).toEqual([analysis]);
    const later = { ...applied, appliedAt: '2026-12-08T00:00:00Z' };
    expect(pendingRoomResults([test, analysis], later)).toEqual([]);
    expect(pendingRoomResults([test, analysis], later, 'analysis')).toEqual([
      analysis,
    ]);
    expect(
      pendingRoomResults([analysis], { ...applied, slug: 'pause' })
    ).toEqual([]);
  });
});
