import { describe, expect, it } from 'vitest';

import { CHANGELOG } from '@/widgets/landing/model/siteInfo';

import {
  SERVICE_DEFINITION,
  SERVICE_FEATURES,
  SERVICE_TAGLINE,
} from './serviceIntro';

describe('serviceIntro', () => {
  it('정의 문장은 "page0127.은 + 한 줄 소개 + 이에요." 로 시작한다', () => {
    // 홈 JSON-LD(SERVICE_TAGLINE)와 /about 정의가 어긋나지 않는지 지킨다
    expect(
      SERVICE_DEFINITION.startsWith(`page0127.은 ${SERVICE_TAGLINE}이에요.`)
    ).toBe(true);
  });

  it('11/26 확정한 정의 문장(B안)을 해요체로(11/29 브랜드 점검)', () => {
    expect(SERVICE_DEFINITION).toBe(
      'page0127.은 읽은 책으로 내 책장을 만들어 앱 설치 없이 링크 하나로 보여 주는 무료 웹 독서 기록장이에요. 책장이 쌓이면 AI가 독서 취향을 분석하고 다음 책을 추천해요.'
    );
  });

  it('기능 목록에 자라는 서재·독서 빙고·성향 테스트가 있다 (12/27)', () => {
    const ids = SERVICE_FEATURES.map((f) => f.id);
    expect(ids).toEqual(
      expect.arrayContaining(['room', 'bingo', 'taste-test'])
    );
  });

  it('독서 균형은 9분야로 적는다 (12/11 만화 분리 뒤)', () => {
    const calendar = SERVICE_FEATURES.find((f) => f.id === 'calendar');
    expect(calendar?.description).toContain('아홉 분야');
    expect(calendar?.description).not.toContain('여덟 분야');
  });

  it('1월 1일 AI 처리 변경을 공지하고 12월 업데이트를 유지한다', () => {
    expect(CHANGELOG[0]).toMatchObject({
      date: '2027.01.01',
      href: '/privacy',
    });
    expect(CHANGELOG.slice(1, 4).map((e) => e.date)).toEqual([
      '2026.12.27',
      '2026.12.27',
      '2026.12.27',
    ]);
  });
});
