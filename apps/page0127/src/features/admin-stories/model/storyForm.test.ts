import { describe, expect, it } from 'vitest';

import {
  formatCharactersText,
  isAllowedImageSrc,
  parseCharactersText,
  validateSlug,
  validateStoryInput,
} from './storyForm';

import type { StoryInput } from './storyForm';

const SUPABASE = 'https://abc.supabase.co';
const BUCKET_SRC = `${SUPABASE}/storage/v1/object/public/story-images/x.webp`;

const input = (over: Partial<StoryInput> = {}): StoryInput => ({
  slug: 'daeonsil-repair-report',
  title: '대온실 수리 보고서 독후감과 인물관계도',
  description: '',
  body: '첫 문단',
  rating: 0,
  mapImage: null,
  mapCards: [],
  coverImage: null,
  coverPosition: '50% 50%',
  kind: 'review',
  charactersText: '',
  isPublished: false,
  ...over,
});

describe('validateSlug', () => {
  it('영문 소문자·숫자·하이픈만 받는다', () => {
    expect(validateSlug('daeonsil-repair-report')).toBeNull();
    expect(validateSlug('')).not.toBeNull();
    expect(validateSlug('대온실')).not.toBeNull();
    expect(validateSlug('Daeonsil')).not.toBeNull();
    expect(validateSlug('a--b')).not.toBeNull();
    expect(validateSlug('-a')).not.toBeNull();
  });
});

describe('isAllowedImageSrc', () => {
  it('우리 버킷과 public/images/stories 만 받는다', () => {
    expect(isAllowedImageSrc(BUCKET_SRC, SUPABASE)).toBe(true);
    expect(
      isAllowedImageSrc('/images/stories/daeonsil/character-map.webp', SUPABASE)
    ).toBe(true);
    expect(isAllowedImageSrc('https://evil.com/x.webp', SUPABASE)).toBe(false);
    expect(
      isAllowedImageSrc(
        `${SUPABASE}/storage/v1/object/public/banner-art/x.webp`,
        SUPABASE
      )
    ).toBe(false);
    expect(isAllowedImageSrc('/images/../secret.webp', SUPABASE)).toBe(false);
  });
});

describe('등장인물 글자 형식', () => {
  it('# 줄은 묶음, 아래 줄은 첫 콜론에서 이름·설명으로 나눈다', () => {
    const groups = parseCharactersText(
      '# 현재 · 2023\n강영두: 보고서: 쓰는 사람\n\n은혜\n# 빈 묶음\n'
    );
    expect(groups).toEqual([
      {
        name: '현재 · 2023',
        people: [
          { name: '강영두', role: '보고서: 쓰는 사람' },
          { name: '은혜', role: '' },
        ],
      },
    ]);
  });

  it('묶음 이름 없이 시작하면 "등장인물"로 모으고, 전각 콜론도 받는다', () => {
    expect(parseCharactersText('안나：학교 친구')).toEqual([
      { name: '등장인물', people: [{ name: '안나', role: '학교 친구' }] },
    ]);
  });

  it('format → parse 하면 그대로 돌아온다', () => {
    const groups = [
      {
        name: '낙원하숙 · 2003',
        people: [
          { name: '안문자', role: '하숙집 주인' },
          { name: '빽', role: '' },
        ],
      },
    ];
    expect(parseCharactersText(formatCharactersText(groups))).toEqual(groups);
  });
});

describe('validateStoryInput', () => {
  it('정상 값은 DB 행 모양으로 바꾼다', () => {
    const result = validateStoryInput(
      input({
        mapImage: { src: BUCKET_SRC, width: 1024, height: 1536, alt: '' },
        charactersText: '# 현재\n영두: 주인공',
        rating: 4,
      }),
      SUPABASE,
      '대온실 수리 보고서'
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    // alt 를 비우면 "책 제목 인물관계도"로 채운다(이미지 검색용)
    expect(result.value.map_image?.alt).toBe('대온실 수리 보고서 인물관계도');
    expect(result.value.characters).toHaveLength(1);
    expect(result.value.rating).toBe(4);
  });

  it('외부 그림 주소·잘못된 별점·빈 공개 글은 막는다', () => {
    expect(
      validateStoryInput(
        input({
          mapImage: {
            src: 'https://evil.com/a.png',
            width: 1,
            height: 1,
            alt: '',
          },
        }),
        SUPABASE,
        '책'
      ).ok
    ).toBe(false);
    expect(validateStoryInput(input({ rating: 6 }), SUPABASE, '책').ok).toBe(
      false
    );
    expect(
      validateStoryInput(
        input({ body: '  ', isPublished: true }),
        SUPABASE,
        '책'
      ).ok
    ).toBe(false);
  });

  it('카드만 있어도 저장되고, 본문 없이 카드만으로도 공개할 수 있다', () => {
    const card = { src: BUCKET_SRC, width: 1080, height: 1350, alt: '' };
    const result = validateStoryInput(
      input({ body: '', mapCards: [card], isPublished: true }),
      SUPABASE,
      '책'
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.map_image).toBeNull();
    expect(result.value.map_cards).toHaveLength(1);
  });

  it('관계도 카드의 순서와 카드별 설명을 저장값에 그대로 넣는다', () => {
    const cards = [
      {
        src: '/images/stories/daeonsil/character-map.webp',
        width: 1080,
        height: 1350,
        alt: '세 유령',
      },
      { src: BUCKET_SRC, width: 1080, height: 1350, alt: '두 가족' },
      { src: BUCKET_SRC, width: 1080, height: 1350, alt: '' },
    ];
    const result = validateStoryInput(
      input({ mapCards: cards }),
      SUPABASE,
      '책'
    );
    expect(result).toMatchObject({ ok: true, value: { map_cards: cards } });
  });

  it('책 없는 글: 별점은 0 으로, 그림 대체 글은 글 제목으로', () => {
    const result = validateStoryInput(
      input({
        title: '한국 독서 통계',
        kind: 'info',
        rating: 5,
        mapImage: { src: BUCKET_SRC, width: 10, height: 10, alt: '' },
      }),
      SUPABASE,
      ''
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.rating).toBe(0);
    expect(result.value.map_image?.alt).toBe('한국 독서 통계');
  });

  it('본문 차트: 틀린 블록은 저장을 막고, 첫 숫자는 lead_stat 으로', () => {
    const broken = validateStoryInput(
      input({ kind: 'info', body: '```chart\ntype: number\nvalue: 38.5\n```' }),
      SUPABASE,
      ''
    );
    expect(broken).toEqual({
      ok: false,
      message: '본문 1번째 차트: source: 에 출처를 적어 주세요.',
    });

    const ok = validateStoryInput(
      input({
        kind: 'info',
        body: '```chart\ntype: number\nvalue: 38.5\nunit: %\nlabel: 성인\nsource: 문체부\n```',
      }),
      SUPABASE,
      ''
    );
    expect(ok.ok && ok.value.lead_stat).toEqual({
      value: 38.5,
      unit: '%',
      label: '성인',
      people: null,
    });
  });
});

describe('대표 이미지·위치·글 종류', () => {
  const cover = { src: BUCKET_SRC, width: 1200, height: 630, alt: '' };

  it('대표 이미지는 우리 버킷만, 대체 글이 비면 글 제목', () => {
    const ok = validateStoryInput(input({ coverImage: cover }), SUPABASE, '책');
    expect(ok.ok && ok.value.cover_image).toEqual({
      ...cover,
      alt: '대온실 수리 보고서 독후감과 인물관계도',
    });
    const bad = validateStoryInput(
      input({ coverImage: { ...cover, src: 'https://evil.com/x.webp' } }),
      SUPABASE,
      '책'
    );
    expect(bad.ok).toBe(false);
  });

  it('위치는 "가로% 세로%" 정수만', () => {
    const ok = validateStoryInput(
      input({ coverPosition: '0% 100%' }),
      SUPABASE,
      '책'
    );
    expect(ok.ok && ok.value.cover_position).toBe('0% 100%');
    for (const coverPosition of ['101% 0%', 'left top', '50%', '1.5% 2%'])
      expect(
        validateStoryInput(input({ coverPosition }), SUPABASE, '책').ok
      ).toBe(false);
  });

  it('글 종류를 저장하고, 옛 칸 is_review 는 책 후기일 때만 true', () => {
    const review = validateStoryInput(input(), SUPABASE, '책');
    expect(review.ok && review.value.kind).toBe('review');
    expect(review.ok && review.value.is_review).toBe(true);
    const making = validateStoryInput(
      input({ kind: 'making' }),
      SUPABASE,
      '책'
    );
    expect(making.ok && making.value.kind).toBe('making');
    expect(making.ok && making.value.is_review).toBe(false);
    const info = validateStoryInput(input({ kind: 'info' }), SUPABASE, '');
    expect(info.ok && info.value.kind).toBe('info');
  });

  it('책 후기는 책이 있어야 하고, 모르는 종류는 받지 않는다', () => {
    expect(validateStoryInput(input(), SUPABASE, '').ok).toBe(false);
    expect(
      validateStoryInput(
        input({ kind: 'essay' as StoryInput['kind'] }),
        SUPABASE,
        '책'
      ).ok
    ).toBe(false);
  });
});

describe('본문 그림', () => {
  it('우리 버킷 그림은 저장되고, 다른 주소 그림은 막는다', () => {
    const ok = validateStoryInput(
      input({ body: `글\n\n![장면](${BUCKET_SRC}#1200x630)` }),
      SUPABASE,
      '책'
    );
    expect(ok.ok).toBe(true);
    const bad = validateStoryInput(
      input({ body: '글\n\n![장면](https://evil.com/x.png)' }),
      SUPABASE,
      '책'
    );
    expect(bad).toEqual({
      ok: false,
      message: '본문 그림은 "그림 넣기" 버튼으로 올린 것만 쓸 수 있어요.',
    });
  });
});

describe('공유용 그림', () => {
  const cover = { src: BUCKET_SRC, width: 1600, height: 1600, alt: '표지' };
  const share = { src: BUCKET_SRC, width: 1200, height: 630, alt: '' };

  it('대표 이미지 안에 share 로 함께 저장한다', () => {
    const ok = validateStoryInput(
      input({ coverImage: cover, shareImage: share }),
      SUPABASE,
      '책'
    );
    expect(ok.ok && ok.value.cover_image).toEqual({
      ...cover,
      share: { ...share, alt: '대온실 수리 보고서 독후감과 인물관계도' },
    });
  });

  it('대표 이미지 없이 공유용 그림만은 안 된다', () => {
    expect(
      validateStoryInput(input({ shareImage: share }), SUPABASE, '책').ok
    ).toBe(false);
  });
});

describe('독자 투표 저장', () => {
  const poll = {
    question: ' 질문 ',
    placement: 'end',
    closed: false,
    choices: [
      { id: 'a', label: '첫째' },
      { id: 'b', label: '둘째', description: ' 설명 ' },
    ],
  } as const;
  const check = (value: unknown, slug = 'sample') =>
    validateStoryInput(
      input({ slug, poll: value as StoryInput['poll'] }),
      SUPABASE,
      '책'
    );
  it('투표가 없는 예전 편집기의 저장과 명시적으로 제거하는 저장을 구분한다', () => {
    const old = validateStoryInput(input(), SUPABASE, '책');
    expect(old.ok && old.value).not.toHaveProperty('poll');
    expect(check(null)).toMatchObject({ ok: true, value: { poll: null } });
    expect(check(poll)).toMatchObject({
      ok: true,
      value: {
        poll: {
          question: '질문',
          choices: [{ label: '첫째' }, { description: '설명' }],
        },
      },
    });
  });
  it('기존 투표 덮어쓰기와 그림 없는 관계도 위치, 잘못된 선택지를 거부한다', () => {
    expect(check(poll, 'mosun').ok).toBe(false);
    for (const patch of [
      { question: ' ' },
      { placement: 'map' },
      { closed: 'true' },
      { choices: [null, null] },
      { choices: [poll.choices[0]] },
      { choices: [...poll.choices, { id: 'c', label: ' 둘째 ' }] },
      { choices: [...poll.choices, { id: 'a', label: '셋째' }] },
      {
        choices: Array.from({ length: 8 }, (_, i) => ({
          id: String(i),
          label: String(i),
        })),
      },
    ]) {
      expect(check({ ...poll, ...patch }).ok).toBe(false);
    }
  });
});

it('본문 첫 제목의 미전송·초기화·숨김·직접 입력을 구분한다', () => {
  const save = (firstHeading?: string | null) =>
    validateStoryInput(input({ firstHeading }), SUPABASE, '책');
  const omitted = save();
  expect(omitted.ok && omitted.value).not.toHaveProperty('first_heading');
  for (const firstHeading of [null, '', '직접 쓴 제목', '가'.repeat(60)]) {
    expect(save(firstHeading)).toMatchObject({
      ok: true,
      value: { first_heading: firstHeading, body: '첫 문단' },
    });
  }
  for (const invalid of [
    ' ',
    'a\nb',
    'a\u2028b',
    '가'.repeat(61),
    123 as unknown as string,
  ])
    expect(save(invalid).ok).toBe(false);
});
