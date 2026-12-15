import { describe, expect, it } from 'vitest';

import { collectLinkCardPaths, parseLinkCardMarker } from './linkCardMarker';

describe('링크 카드 표시', () => {
  it('[[링크카드 /경로]] 한 줄이면 경로를 돌려준다', () => {
    expect(parseLinkCardMarker('[[링크카드 /blog/small-things]]')).toBe(
      '/blog/small-things'
    );
    expect(
      parseLinkCardMarker('  [[링크카드   /typing/christmas-carol]] ')
    ).toBe('/typing/christmas-carol');
  });

  it('문장에 섞였거나 모양이 다르면 표시가 아니다', () => {
    expect(parseLinkCardMarker('여기 [[링크카드 /blog/a]] 있어요')).toBeNull();
    expect(parseLinkCardMarker('[[링크카드]]')).toBeNull();
    expect(parseLinkCardMarker('[[링크카드 /blog/a]].')).toBeNull();
  });

  it('우리 사이트 안 경로만 허용한다(외부·프로토콜 생략 주소·쿼리 X)', () => {
    expect(parseLinkCardMarker('[[링크카드 https://example.com]]')).toBeNull();
    expect(parseLinkCardMarker('[[링크카드 //example.com/a]]')).toBeNull();
    expect(parseLinkCardMarker('[[링크카드 /blog/a?x=1]]')).toBeNull();
    expect(parseLinkCardMarker('[[링크카드 /blog/../admin]]')).toBeNull();
  });

  it('본문에서 표시 경로를 순서대로, 중복 없이 모은다(코드 블록 안은 건너뜀)', () => {
    const body = [
      '첫 문단',
      '',
      '[[링크카드 /blog/a]]',
      '',
      '```',
      '[[링크카드 /blog/code]]',
      '```',
      '',
      '[[링크카드 /typing/christmas-carol]]',
      '[[링크카드 /blog/a]]',
    ].join('\n');
    expect(collectLinkCardPaths(body)).toEqual([
      '/blog/a',
      '/typing/christmas-carol',
    ]);
  });
});
