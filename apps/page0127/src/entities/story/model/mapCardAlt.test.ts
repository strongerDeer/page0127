import { describe, expect, it } from 'vitest';

import { mapCardAlt, ownCardAlt } from './mapCardAlt';

const card = (alt: string) => ({
  src: 'a.webp',
  width: 1080,
  height: 1350,
  alt,
});

describe('ownCardAlt', () => {
  it('직접 쓴 설명은 그대로 둔다', () => {
    expect(ownCardAlt('  강영두와 산하의 관계 ')).toBe('강영두와 산하의 관계');
  });

  it('예전 자동 번호 alt 는 빈칸으로 본다', () => {
    expect(ownCardAlt('대온실 수리 보고서 인물관계도 4')).toBe('');
  });
});

describe('mapCardAlt', () => {
  const fullAlt = '대온실 수리 보고서 인물관계도 — 강영두를 중심으로';

  it('직접 쓴 설명이 있으면 그것을 쓴다', () => {
    expect(
      mapCardAlt({ card: card('창경궁 사람들'), index: 0, total: 4, fullAlt })
    ).toBe('창경궁 사람들');
  });

  it('빈칸·옛 자동 번호면 전체 그림 설명 + 순서/전체', () => {
    const alts = [
      '대온실 수리 보고서 인물관계도 4',
      '',
      '대온실 수리 보고서 인물관계도 3',
    ].map((alt, index) =>
      mapCardAlt({ card: card(alt), index, total: 3, fullAlt })
    );
    expect(alts).toEqual([
      `${fullAlt} (1/3)`,
      `${fullAlt} (2/3)`,
      `${fullAlt} (3/3)`,
    ]);
  });

  it('전체 그림 설명도 비면 "인물관계도"로', () => {
    expect(
      mapCardAlt({ card: card(''), index: 1, total: 2, fullAlt: ' ' })
    ).toBe('인물관계도 (2/2)');
  });
});
