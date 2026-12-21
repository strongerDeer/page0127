import { renderToStaticMarkup } from 'react-dom/server';

import { describe, expect, it } from 'vitest';

import { AboutHero } from './AboutHero';

import type { HeroSlide } from '@/entities/banner/types';

const base: HeroSlide = {
  id: 's1',
  eyebrow: '크리스마스',
  lines: ['올해 마지막 선물은', '한 권의 책'],
  sub: '연말 독서 기록 보기',
  href: '/events/xmas',
  cta: '보기',
  bg: '#fff8ec',
  fg: '#8a1c1c',
  beltStyle: 'custom',
  beltArt: null,
};

describe('기념일 표지 — 어드민 배너로 홈 표지를 갈아입힌다', () => {
  it('기본 표지 + 직접 띠지: 띠지만 링크로 바뀐다', () => {
    const html = renderToStaticMarkup(<AboutHero belts={[base]} />);
    expect(html).toContain('href="/events/xmas"');
    expect(html).toContain('--belt:#fff8ec');
    expect(html).toContain('>0127</span>');
    expect(html).not.toContain('--cover:');
    expect(html).not.toContain('bigNumOverArt');
    expect(html).not.toMatch(/fetchPriority="high"/i);
  });

  it('띠지 배경 그림: 직접 띠지에서만 그린다(기본 띠지면 무시)', () => {
    const art = 'https://x/belt.webp';
    expect(
      renderToStaticMarkup(<AboutHero belts={[{ ...base, beltArt: art }]} />)
    ).toContain(`src="${art}"`);
    expect(renderToStaticMarkup(<AboutHero belts={[]} />)).not.toContain(
      `src="${art}"`
    );
  });

  it('기본 띠지를 고르면 기본 문구, 링크 없음', () => {
    const html = renderToStaticMarkup(<AboutHero belts={[]} />);
    expect(html).toContain('책장이 나를 소개한다');
    expect(html).not.toContain('href="/events/xmas"');
  });

  it('갈아입힌 표지: 색·그림·제목, 숫자 숨김, 소개 문장은 스크린리더용으로 남는다', () => {
    const html = renderToStaticMarkup(
      <AboutHero
        cover={{
          style: 'custom',
          bg: '#b3261e',
          fg: '#fff8ec',
          title: '메리 크리스마스,\n책 읽는 밤',
          showNumber: false,
          number: null,
          art: { url: 'https://x/tree.webp', x: 30, y: 55, w: 45 },
        }}
      />
    );
    expect(html).toContain('--cover:#b3261e');
    expect(html).toContain('src="https://x/tree.webp"');
    expect(html).toContain('left:30%;top:55%;width:45%');
    expect(html).toContain('책 읽는 밤');
    expect(html).toContain('읽은 책을 꽂아 두면, 책장이 취향을 말해 줍니다');
    expect(html).not.toContain('>0127</span>');
  });

  it.each([
    'https://x/banner-art/3df1f0f6-d060-4602-8774-a49033a75c8c.webp',
    'https://x/banner-art/spring.webp?v=2',
    'https://x/new-cover.png',
  ])('교체한 앞표지 그림만 높은 우선순위로 요청한다 (%s)', (coverArt) => {
    const beltArt = 'https://x/banner-art/belt.webp';
    const html = renderToStaticMarkup(
      <AboutHero
        cover={{
          style: 'custom',
          bg: '#b3261e',
          fg: '#fff8ec',
          title: null,
          showNumber: false,
          number: null,
          art: { url: coverArt, x: 90, y: 61.5, w: 92 },
        }}
        belts={[{ ...base, beltArt }]}
      />
    );
    const preloads = html.match(/<link[^>]+>/g) ?? [];
    expect(
      preloads.filter((link) => /fetchPriority="high"/i.test(link))
    ).toEqual([expect.stringContaining(`href="${coverArt}"`)]);
    const images = html.match(/<img[^>]+>/g) ?? [];
    expect(
      images.filter((image) => /fetchPriority="high"/i.test(image))
    ).toEqual([expect.stringContaining(`src="${coverArt}"`)]);
    const beltImage = images.find((image) =>
      image.includes(`src="${beltArt}"`)
    );
    expect(beltImage).toBeDefined();
    expect(beltImage).not.toMatch(/fetchPriority/i);
  });

  it('띠지 여러 개: 모두 그리되 처음 장만 보이고 나머지는 inert, 책 아래에 넘기기 버튼 자리', () => {
    const second = { ...base, id: 's2', href: '/typing/little-prince' };
    const html = renderToStaticMarkup(
      <AboutHero belts={[base, second]} beltStart={1} />
    );
    expect(html).toContain('href="/events/xmas"');
    expect(html).toContain('href="/typing/little-prince"');
    // 서버가 고른 1번(두 번째)이 보이는 장 — 첫 번째가 inert
    expect(html).toMatch(/href="\/events\/xmas"[^>]*inert/);
    expect(html).not.toMatch(/href="\/typing\/little-prince"[^>]*inert/);
    // 넘기기 버튼은 책 아래 자리에 마운트 뒤 포털로 들어간다 — 서버 HTML 엔 높이를 잡은 빈 자리만 있다
    expect(html).toContain('data-belt-controls=""');
    expect(html).not.toContain('띠지 넘기기 멈추기');
  });

  it('큰 숫자를 바꾸면 그 숫자, 그림이 있으면 곱하기 섞기(음각으로 비침)', () => {
    const html = renderToStaticMarkup(
      <AboutHero
        cover={{
          style: 'custom',
          bg: '#7a1f2b',
          fg: '#fff8ec',
          title: null,
          showNumber: true,
          number: '1225',
          art: { url: 'https://x/wreath.webp', x: 70, y: 45, w: 100 },
        }}
      />
    );
    expect(html).toContain('>1225</span><i>.</i>');
    expect(html).not.toContain('>0127</span>');
    expect(html).toContain('bigNumOverArt');
    expect(html).toContain('width:100%');
  });
});
