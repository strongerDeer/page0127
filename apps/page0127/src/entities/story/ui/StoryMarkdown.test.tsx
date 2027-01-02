import { renderToStaticMarkup } from 'react-dom/server';

import { describe, expect, it } from 'vitest';

import { storyVideoPosterReference } from '../model/bodyVideo';
import { StoryMarkdown } from './StoryMarkdown';

const SOURCE = 'source: 문화체육관광부 「2025 국민 독서실태 조사」';

const render = (
  body: string,
  props: Partial<Parameters<typeof StoryMarkdown>[0]> = {}
) => renderToStaticMarkup(<StoryMarkdown body={body} {...props} />);

it('BOX 표시를 숨기고 문단을 하나의 박스로 그린다', () => {
  const html = render('> [!BOX]\n>\n> 첫 문단\n>\n> **두 번째 문단**');
  expect(html.match(/<blockquote\b/g)).toHaveLength(1);
  expect(html).toContain('rounded-xl border border-line bg-muted');
  expect(html).toContain('첫 문단');
  expect(html).toMatch(/<strong[^>]*>두 번째 문단<\/strong>/);
  expect(html).not.toContain('[!BOX]');
});

it('출처 문구와 본문 속 BOX 글자는 일반 인용으로 유지한다', () => {
  for (const markdown of [
    '> 일반 인용\n>\n> *브로슈어 발췌*',
    '> 일반 인용\n>\n> [!BOX]',
    '> **[!BOX]**',
  ]) {
    expect(render(markdown)).toContain('border-l-2');
  }
});

it('상위 항목 아래에 들여쓴 하위 목록을 렌더링한다', () => {
  const html = render('- **주차**\n  - 기본 요금\n  - 할인 안내');
  expect(html.match(/<ul\b/g)).toHaveLength(2);
  expect(html.match(/<li\b/g)).toHaveLength(3);
  expect(html).toContain('기본 요금');
});

describe('StoryMarkdown 본문 표', () => {
  const readingTable = [
    '| 월 | 책 | 고른 이유 |',
    '| --- | --- | --- |',
    '| 1월 | **행복 강박** | 새해 계획을 돌아보고 싶다. |',
    '| 4월 | [읽는 기쁨](/books/info/123) | 세계 책의 날에 읽고 싶은 책. |',
  ].join('\n');

  it('공개 글과 미리보기에서 제목 셀을 가진 표와 본문 링크를 그린다', () => {
    for (const preview of [false, true]) {
      const html = render(readingTable, { preview });
      expect(html.match(/<table\b/g)).toHaveLength(1);
      expect(html.match(/<th scope="col"/g)).toHaveLength(3);
      expect(html.match(/<td\b/g)).toHaveLength(6);
      expect(html).toContain('<colgroup>');
      expect(html).toMatch(/<strong[^>]*>행복 강박<\/strong>/);
      expect(html).toContain('href="/books/info/123"');
      expect(html).not.toContain('tabindex="0"');
    }
  });

  it('이스케이프한 파이프를 한 칸 안에 두고 표 밖 문법은 유지한다', () => {
    const html = render(
      [
        'https://example.com ~원문~',
        '',
        '| 책 | 메모 |',
        '| --- | --- |',
        '| 소설 \\| 에세이 | 한 칸에 표시 |',
        '',
        '```',
        readingTable,
        '```',
      ].join('\n')
    );
    expect(html.match(/<table\b/g)).toHaveLength(1);
    expect(html).toContain('소설 | 에세이');
    expect(html).not.toContain('href="https://example.com"');
    expect(html).toContain('~원문~');
    expect(html).toContain('<pre');
  });

  it('열이 많은 표는 키보드로 가로 이동할 수 있는 영역에 둔다', () => {
    const html = render(
      '| 첫째 | 둘째 | 셋째 | 넷째 |\n| --- | --- | --- | --- |\n| 1 | 2 | 3 | 4 |'
    );
    expect(html).toContain('role="region"');
    expect(html).toContain('aria-label="가로로 볼 수 있는 표"');
    expect(html).toContain('tabindex="0"');
  });
});

describe('StoryMarkdown 차트 블록', () => {
  it('```chart 는 그림으로, 다른 코드 블록은 코드로 그린다', () => {
    const html = render(
      [
        '```chart',
        'type: bar',
        'unit: %',
        SOURCE,
        '- 학생: 94.6',
        '```',
        '',
        '```ts',
        'const a = 1;',
        '```',
      ].join('\n')
    );
    expect(html).toContain('<figure');
    expect(html).toContain('94.6%');
    expect(html).toContain('국민 독서실태 조사');
    expect(html).toContain('const a = 1;');
    expect(html).not.toContain('type: bar');
  });

  it('사람 그림은 10명을 그리고 채운 수를 글로도 알려 준다', () => {
    const html = render(
      [
        '```chart',
        'type: people',
        'value: 38.5',
        'unit: %',
        SOURCE,
        '```',
      ].join('\n')
    );
    expect(html).toContain('aria-label="10명 중 3.9명"');
  });

  it('틀린 블록: 공개 페이지는 빼고, 미리보기는 이유를 보여 준다', () => {
    const broken = '```chart\ntype: number\nvalue: 1\n```';
    expect(render(broken)).toBe('');
    expect(render(broken, { preview: true })).toContain('출처');
  });

  it('내 기록은 넘겨받은 컴포넌트로 그리고, 없으면 빼 둔다', () => {
    const body = '```chart\ntype: my-record\nrate: 38.5\n```';
    expect(render(body)).toBe('');
    expect(
      render(body, {
        renderMyRecord: (spec) => <p>내 기록 {spec.rate}</p>,
      })
    ).toContain('내 기록 38.5');
  });
});

describe('StoryMarkdown 제목 단계', () => {
  it('기본은 ## 을 h3 로(책 글: 페이지에 "독후감" h2 가 먼저 있다)', () => {
    const html = render('## 소제목\n\n### 작은 제목');
    expect(html).toContain('<h3');
    expect(html).toContain('<h4');
    expect(html).not.toContain('<h2');
  });

  it('headingLevel 2 면 ## 은 h2, ### 은 h3(책 없는 글)', () => {
    const html = render('## 소제목\n\n### 작은 제목', { headingLevel: 2 });
    expect(html).toContain('<h2 class="heading-2');
    expect(html).toContain('<h3 class="mt-8');
  });
});

describe('StoryMarkdown 책장 차트', () => {
  const shelf = [
    '```chart',
    'type: shelf',
    SOURCE,
    '- 성인: 38.5 / 2.4 / 6',
    '```',
  ].join('\n');

  it('읽은 사람만 볼 때 더해지는 책등은 점선이 아니라 민트로 채운다', () => {
    const html = render(shelf);
    expect(html).toContain('fill-mint');
    expect(html).not.toContain('stroke-dasharray');
    expect(html).toContain('민트 책등');
  });
});

describe('StoryMarkdown 본문 그림', () => {
  it('허용 주소 그림은 크기·캡션과 함께, <p> 안에서도 올바른 태그로 그린다', () => {
    const html = render(
      '글\n\n![키보드 위의 책](/images/stories/typing/desk.webp#1200x630 "타자 연습 그때 그 화면")'
    );
    expect(html).toContain(
      '<img src="/images/stories/typing/desk.webp#1200x630"'
    );
    expect(html).toContain('alt="키보드 위의 책"');
    expect(html).toContain('width="1200"');
    expect(html).toContain('height="630"');
    expect(html).toContain('타자 연습 그때 그 화면');
    expect(html).not.toMatch(/<p>[^]*<(figure|div)/);
  });

  it('다른 주소 그림은 공개 페이지에서 그리지 않고, 미리보기에서는 이유를 보여 준다', () => {
    const body = '![x](https://evil.com/track.png)';
    expect(render(body)).not.toContain('<img');
    const preview = render(body, { preview: true });
    expect(preview).not.toContain('<img');
    expect(preview).toContain('공개 페이지에 나오지 않아요');
  });
});

describe('StoryMarkdown 인물관계도 자리', () => {
  const body = '앞 문단\n\n[[인물관계도]]\n\n뒤 문단';

  it('표시 줄을 넘겨받은 관계도로 바꿔 그 자리에 그린다', () => {
    const html = render(body, {
      renderCharacterMap: () => <section id='character-map'>관계도</section>,
    });
    expect(html).not.toContain('[[인물관계도]]');
    const map = html.indexOf('character-map');
    expect(html.indexOf('앞 문단')).toBeLessThan(map);
    expect(map).toBeLessThan(html.indexOf('뒤 문단'));
    // <p> 안에 <section> 이 들어가면 하이드레이션 경고 — 문단을 통째로 바꿔야 한다
    expect(html).not.toMatch(/<p[^>]*><div/);
  });

  it('관계도를 안 넘기면 표시 줄은 글자로도 남지 않는다', () => {
    expect(render(body)).not.toContain('[[인물관계도]]');
  });

  it('문장 속이나 코드 블록 안의 표시는 그대로 둔다', () => {
    const html = render(
      '여기 [[인물관계도]] 있어요\n\n```\n[[인물관계도]]\n```',
      {
        renderCharacterMap: () => <section id='character-map' />,
      }
    );
    expect(html).not.toContain('character-map');
    expect(html.match(/\[\[인물관계도\]\]/g)).toHaveLength(2);
  });
});

describe('StoryMarkdown 결말 접기', () => {
  it('[[스포주의]]~[[/스포주의]] 사이를 접힌 <details> 로 감싸고, 앞뒤는 그대로 그린다', () => {
    const html = render(
      '앞 문단\n\n[[스포주의]]\n\n폴의 선택\n\n[[/스포주의]]\n\n뒤 문단'
    );
    expect(html).toContain('<details');
    expect(html).not.toContain('<details open');
    expect(html).toContain('<summary');
    expect(html).toMatch(/<details[\s\S]*폴의 선택[\s\S]*<\/details>/);
    expect(html).not.toMatch(/<details[\s\S]*앞 문단[\s\S]*<\/details>/);
    expect(html).not.toMatch(/<details[\s\S]*뒤 문단[\s\S]*<\/details>/);
    expect(html).not.toContain('[[스포주의]]');
    expect(html).not.toContain('[[/스포주의]]');
  });

  it('표시가 없으면 접기 상자를 만들지 않는다', () => {
    expect(render('평범한 글')).not.toContain('<details');
  });
});

describe('StoryMarkdown 그림 묶음 슬라이드', () => {
  const pair =
    '## 읽기 노트\n![카드 1](/images/stories/a.webp#1080x1350)\n![카드 2](/images/stories/b.webp#1080x1350)\n\n뒤 문단';

  it('빈 줄 없이 붙인 그림은 넘겨받은 슬라이드로, 소제목 아래 그 자리에 그린다', () => {
    const html = render(pair, {
      renderImageSlider: (images) => (
        <section id='slider'>{images.map((i) => i.alt).join('|')}</section>
      ),
    });
    expect(html).toContain('카드 1|카드 2');
    expect(html.indexOf('읽기 노트')).toBeLessThan(html.indexOf('slider'));
    expect(html.indexOf('slider')).toBeLessThan(html.indexOf('뒤 문단'));
    // 문단을 통째로 바꿔 <p> 안에 <section> 이 들어가지 않는다
    expect(html).not.toMatch(/<p[^>]*><div/);
    expect(html).not.toContain('<img');
  });

  it('빈 줄로 띄운 그림은 예전처럼 한 장씩 그린다', () => {
    const html = render(
      '![카드 1](/images/stories/a.webp#10x10)\n\n![카드 2](/images/stories/b.webp#10x10)',
      { renderImageSlider: () => <section id='slider' /> }
    );
    expect(html).not.toContain('slider');
    expect(html.match(/<img/g)).toHaveLength(2);
  });

  it('슬라이드를 안 넘기면(미리보기) 한 장씩 그리고 슬라이드로 나온다고 알려 준다', () => {
    const html = render(pair, { preview: true });
    expect(html.match(/<img/g)).toHaveLength(2);
    expect(html).toContain('슬라이드로 나와요');
  });
});

it('나란히 보기를 위한 소제목 위치는 스포일러 표시를 빼도 원문과 일치한다', () => {
  const body =
    '## 처음\r\n\r\n[[스포주의]]\r\n### 결말\r\n[[/스포주의]]\r\n## 마무리';
  const html = renderToStaticMarkup(
    <StoryMarkdown body={body} onHeadingNavigate={() => {}} />
  );
  expect(html).toContain('data-source-offset="0"');
  expect(html).toContain(`data-source-offset="${body.indexOf('### 결말')}"`);
  expect(html).toContain(`data-source-offset="${body.indexOf('## 마무리')}"`);
  expect(renderToStaticMarkup(<StoryMarkdown body={body} />)).not.toContain(
    'data-source-offset'
  );
});

describe('StoryMarkdown 문단 뒤 링크', () => {
  const paragraph =
    '먼저 **완독한 책을 세어 보고**, 다음에 읽을 한 권을 골라 보세요.';
  const afterParagraph = {
    endsWith: '다음에 읽을 한 권을 골라 보세요.',
    content: (
      <p>
        <a href='#record-book'>올해 읽은 책 한 권 기록하기</a>
      </p>
    ),
  };

  it('해당 문단과 다음 문단 사이에 링크 하나를 그린다', () => {
    const html = render(`앞 문단\n\n${paragraph}\n\n뒤 문단`, {
      afterParagraph,
    });
    expect(html).toMatch(/골라 보세요\.<\/p>[\s\S]*기록하기[\s\S]*뒤 문단/);
    expect(html.match(/올해 읽은 책 한 권 기록하기/g)).toHaveLength(1);
  });

  it('다른 문단에는 링크를 붙이지 않는다', () => {
    expect(render('다른 문단', { afterParagraph })).not.toContain(
      '#record-book'
    );
  });
});

describe('StoryMarkdown 링크 카드', () => {
  it.each([false, true])(
    '책 달력의 단독 이미지 링크를 공통 가로형 카드로 표시한다 (preview=%s)',
    (preview) => {
      const html = render(
        '[![책 달력](/images/stories/book-calendar.png#1200x630)](/book-calendar?k=exhibition)',
        { preview }
      );
      expect(html).toContain('href="/book-calendar?k=exhibition"');
      expect(html).toContain('전시 목록 보기');
      expect(html).toContain('책 달력에서 전시 보기');
      expect(html).toContain('@min-[36rem]/story:flex');
      expect(html).toContain('src="/images/stories/book-calendar.png"');
    }
  );

  it('일반 링크, 다른 링크의 이미지 및 허용되지 않은 이미지는 카드로 바꾸지 않는다', () => {
    for (const body of [
      '[전시 목록](/book-calendar?k=exhibition)',
      '[![소개](/images/stories/intro.png#1200x630)](/about)',
      '[![전시](https://example.com/cover.png#1200x630)](/book-calendar?k=exhibition)',
    ]) {
      expect(render(body)).not.toContain('전시 목록 보기');
    }
  });
  const linkCards = {
    '/blog/small-things': {
      href: '/blog/small-things',
      label: '책 이야기',
      cta: '책 이야기 읽기',
      title: '『이처럼 사소한 것들』 줄거리와 결말 해석',
      description: '설명',
      image: null,
    },
  };

  it('[[링크카드 /경로]] 한 줄만 카드로 그리고, 일반 링크는 그대로 둔다', () => {
    const html = render(
      [
        '[[링크카드 /blog/small-things]]',
        '',
        '출처: [보고서](/blog/small-things)',
      ].join('\n'),
      { linkCards }
    );
    expect(html).toContain('줄거리와 결말 해석');
    expect(html).toContain('책 이야기 읽기');
    // 일반 링크는 카드가 아니라 파란 밑줄 링크
    expect(html).toContain('underline');
    expect(html.match(/책 이야기 읽기/g)).toHaveLength(1);
  });

  it('정보를 못 찾은 경로는 공개 페이지에서 아무것도 안 그리고, 미리보기는 이유를 알려 준다', () => {
    const body = '[[링크카드 /blog/none]]';
    expect(render(body, { linkCards })).not.toContain('링크카드');
    expect(render(body, { linkCards, preview: true })).toContain(
      '링크 카드를 못 찾았어요'
    );
  });
});

it('본문의 영상 표시는 자동재생 없는 재생기로 렌더링한다', () => {
  const storyId = 'dd88f854-a74b-47d8-84de-09d79624bcb1';
  const videoId = '2aa18c50-c173-4ecb-a652-23823be445a5';
  const marker = `[[영상 ${storyId}/${videoId}]]`;
  const html = render(marker);
  expect(html).toContain('<video');
  expect(html).toContain(`/api/story-videos/${storyId}/${videoId}`);
  expect(html).toContain('controls=""');
  expect(html).toContain('preload="metadata"');
  expect(html).not.toContain('autoplay');
  expect(render(`\`\`\`\n${marker}\n\`\`\``)).not.toContain('<video');
});

it.each([
  [1080, 1920],
  [1920, 1080],
])('본문 영상의 재생 전 이미지를 %d×%d 원본 비율로 그린다', (width, height) => {
  const storyId = 'dd88f854-a74b-47d8-84de-09d79624bcb1';
  const videoId = '2aa18c50-c173-4ecb-a652-23823be445a5';
  const poster = 'data:image/webp;base64,UklGRgAAAABXRUJQ';
  const reference = `[video-${videoId}]: <${poster}> "${width}x${height}"`;
  const marker = `[[영상 ${storyId}/${videoId}]]`;
  const body = `${marker}\n\n${reference}`;
  const html = render(body);
  expect(html).toContain(`poster="${poster}"`);
  expect(html).toContain(`width="${width}" height="${height}"`);
  expect(html).toContain(`aspect-ratio:${width / height}`);
  expect(html).toContain('preload="none"');
  expect(html).not.toContain('[video-');
  expect(render(body.replace('image/webp', 'text/html'))).not.toContain(
    'poster='
  );
});

it('공개 결산 영상의 예전 표시에만 포스터를 보완하고 원고에 저장된 포스터를 우선한다', () => {
  const storyId = '41f4a246-48f7-4851-a1e6-0b22840d621c';
  const videoId = 'b053504b-0e25-4777-bfa6-fa6cfa684d0b';
  const marker = `[[영상 ${storyId}/${videoId}]]`;
  const html = render(marker);
  expect(html).toContain(
    'poster="/images/blog/2026-growing-library-poster.webp"'
  );
  expect(html).toContain('width="720" height="1280"');
  expect(html).toContain('preload="none"');
  expect(html).toContain(`src="/api/story-videos/${storyId}/${videoId}"`);

  const jpeg = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
  const reference = storyVideoPosterReference(videoId, {
    src: jpeg,
    width: 720,
    height: 1280,
  });
  const withSavedPoster = render(`${marker}\n\n${reference}`);
  expect(withSavedPoster).toContain(`poster="${jpeg}"`);
  expect(withSavedPoster).not.toContain('[video-');
  expect(render(marker.replace(storyId, videoId))).not.toContain('poster=');
});

it('본문에 저장하는 포스터의 종류와 크기를 제한한다', () => {
  const videoId = '2aa18c50-c173-4ecb-a652-23823be445a5';
  for (const src of [
    'data:image/jpeg;base64,AAAA',
    'data:image/jpeg;base64,/9j/' + 'A'.repeat(7991),
    'data:image/svg+xml;base64,/9j/4AAQSkZJRg==',
  ]) {
    expect(
      storyVideoPosterReference(videoId, { src, width: 80, height: 80 })
    ).toBeNull();
  }
});

it('도서 순위는 목록에 책 제목과 연결된 표지를 그리며, 목록에 없는 책은 제목만 남긴다', () => {
  const body = [
    '```chart',
    'type: ranking',
    'title: 도서 순위',
    SOURCE,
    '- 순위만 있는 책: 2',
    '- 공개 도서: 1',
    'isbn-1: 9780306406157',
    'isbn-2: 9780140328721',
    '```',
  ].join('\n');
  const rankingBooks = [
    {
      id: 'public-book',
      isbn: '9780306406157',
      cover_image: 'https://image.yes24.com/goods/123/M',
    },
  ];
  const publicHtml = render(body, { rankingBooks });
  expect(publicHtml).toContain('aria-label="도서 순위"');
  expect(publicHtml).toContain('href="/books/info/public-book"');
  expect(publicHtml).toContain('loading="lazy"');
  expect(publicHtml).toMatch(/<img[^>]*alt=""/);
  expect(publicHtml.indexOf('1위')).toBeLessThan(publicHtml.indexOf('2위'));
  expect(publicHtml.match(/<img\b/g)).toHaveLength(1);
  expect(publicHtml).toContain('순위만 있는 책');
  expect(render(body, { rankingBooks, preview: true })).toContain(
    '공개 목록에서 표지를 찾지 못했어요.'
  );
});

it('책 표지가 없는 행도 같은 폭을 유지하고 비율과 막대의 범위를 표시한다', () => {
  const body = [
    '```chart',
    'type: ranking',
    'title: 20대 구매자 비율',
    SOURCE,
    'unit: %',
    'max: 40',
    '- 수족관: 1',
    'value-1: 35.1',
    '- 다른 책: 2',
    'value-2: 34.4',
    '```',
  ].join('\n');
  const html = render(body);
  expect(html).toContain('35.1%');
  expect(html).toContain('34.4%');
  expect(html).toContain('막대 기준 0~40%');
  expect(html).toContain('width:87.75%');
  expect(html.match(/h-11 w-8 shrink-0/g)).toHaveLength(2);
});
