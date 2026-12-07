import { describe, expect, it } from 'vitest';

import { readImageGroup } from './imageGroup';

const SUPABASE = 'https://abc.supabase.co';
const BUCKET = `${SUPABASE}/storage/v1/object/public/story-images`;

const img = (src: string, alt = '', title?: string) => ({
  type: 'element' as const,
  tagName: 'img',
  properties: { src, alt, ...(title ? { title } : {}) },
});
const nl = { type: 'text' as const, value: '\n' };

describe('본문 그림 묶음 → 카드 슬라이드', () => {
  it('그림 2장 이상 + 줄바꿈뿐인 문단이면 카드 목록을 돌려준다', () => {
    const cards = readImageGroup(
      {
        children: [
          img(`${BUCKET}/a.webp#1080x1350`, '카드 1'),
          nl,
          img(`${BUCKET}/b.png#1080x1350`, '', '캡션 2'),
        ],
      },
      SUPABASE
    );
    expect(cards).toEqual([
      { src: `${BUCKET}/a.webp`, width: 1080, height: 1350, alt: '카드 1' },
      // alt 가 비었으면 캡션을 설명으로
      { src: `${BUCKET}/b.png`, width: 1080, height: 1350, alt: '캡션 2' },
    ]);
  });

  it('줄 끝 공백 두 칸의 <br> 도 그림 사이 줄바꿈으로 본다', () => {
    const br = { type: 'element', tagName: 'br', properties: {} };
    expect(
      readImageGroup(
        {
          children: [
            img(`${BUCKET}/a.webp#10x10`),
            br,
            nl,
            img(`${BUCKET}/b.webp#10x10`),
          ],
        },
        SUPABASE
      )
    ).toHaveLength(2);
  });

  it('그림 한 장이면 슬라이드가 아니다', () => {
    expect(
      readImageGroup({ children: [img(`${BUCKET}/a.webp#10x10`)] }, SUPABASE)
    ).toBeNull();
  });

  it('글자가 섞이면 보통 문단이다', () => {
    expect(
      readImageGroup(
        {
          children: [
            img(`${BUCKET}/a.webp#10x10`),
            { type: 'text', value: ' 설명 ' },
            img(`${BUCKET}/b.webp#10x10`),
          ],
        },
        SUPABASE
      )
    ).toBeNull();
  });

  it('허용 안 된 주소나 크기 없는 그림이 하나라도 있으면 예전처럼 한 장씩', () => {
    expect(
      readImageGroup(
        {
          children: [
            img(`${BUCKET}/a.webp#10x10`),
            nl,
            img('https://evil.example/b.webp#10x10'),
          ],
        },
        SUPABASE
      )
    ).toBeNull();
    expect(
      readImageGroup(
        {
          children: [img(`${BUCKET}/a.webp#10x10`), nl, img(`${BUCKET}/b.webp`)],
        },
        SUPABASE
      )
    ).toBeNull();
  });

  it('노드가 없으면 null', () => {
    expect(readImageGroup(undefined, SUPABASE)).toBeNull();
  });
});
