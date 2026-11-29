/**
 * 독서 자서전 프롬프트
 *
 * 학습 포인트:
 * - 방법 A: 숫자는 호출부(entities/autobiography/model/buildFacts)가 이미 세어서 넘긴다.
 *   AI 는 그 숫자를 "읽고" 글만 쓴다 — 숫자를 새로 세거나 만들지 않게 지시한다
 * - 책은 제목이 아니라 번호(B1, B2…)로 고르게 한다 → 지어낸 책이 전환점으로 들어오지 않는다
 * - shared 는 entities 를 모르므로 입력 모양을 여기서 구조로만 적는다(호출부가 맞춰 넘긴다)
 */

type PromptBook = {
  key: string;
  year: number;
  monthDay: string | null;
  title: string;
  author: string | null;
  category: string;
  rating: number | null;
  isLifeBook: boolean;
  readingNumber: number;
  review: string | null;
};

type PromptYear = {
  year: number;
  count: number;
  ratedCount: number;
  fiveShare: number | null;
  averageRating: number | null;
  lifeBookCount: number;
  reviewCount: number;
  rereadCount: number;
  activeMonths: number;
  categories: { category: string; count: number; share: number }[];
};

type PromptArc = {
  title?: string;
  author?: string | null;
  readings?: { key: string; year: number; rating: number | null }[];
  books?: { key: string; title: string; year: number; rating: number | null }[];
};

export type AutobiographyPromptInput = {
  fromYear: number;
  toYear: number;
  totalCount: number;
  years: PromptYear[];
  rereads: (PromptArc & { title: string })[];
  authors: (PromptArc & { author: string })[];
  books: PromptBook[];
};

export const AUTOBIOGRAPHY_SYSTEM =
  'page0127.은 끝까지 읽은 책을 책장처럼 쌓아 두는 독서 기록 서비스예요. 사용자의 완독 기록을 읽은 순서대로 엮어 "독서 자서전"을 써 주세요. 쓴 글은 사용자 본인이 보는 화면에 그대로 나가요.';

const ratingLabel = (rating: number | null) =>
  rating === null ? '별점 없음' : `${rating}점`;

const bookLine = (book: PromptBook) =>
  [
    book.key,
    book.monthDay ?? '날짜 모름',
    `『${book.title}』`,
    book.author ?? '작가 모름',
    book.category,
    book.isLifeBook ? '인생책' : null,
    ratingLabel(book.rating),
    book.readingNumber > 1 ? `${book.readingNumber}회독` : null,
    book.review ? `한줄평: "${book.review}"` : null,
  ]
    .filter(Boolean)
    .join(' | ');

const yearLine = (year: PromptYear) =>
  [
    `${year.count}권`,
    year.fiveShare === null ? '별점 기록 없음' : `5점 비율 ${year.fiveShare}%`,
    year.averageRating === null ? null : `평균 별점 ${year.averageRating}`,
    `인생책 ${year.lifeBookCount}권`,
    `한줄평 ${year.reviewCount}개`,
    year.rereadCount > 0 ? `다시 읽은 책 ${year.rereadCount}권` : null,
    `책을 끝낸 달 ${year.activeMonths}개월`,
    `분야: ${year.categories
      .map((c) => `${c.category} ${c.count}권(${c.share}%)`)
      .join(', ')}`,
  ]
    .filter(Boolean)
    .join(' · ');

export function createAutobiographyPrompt(
  input: AutobiographyPromptInput
): string {
  const chapters = input.years
    .map((year) => {
      const books = input.books.filter((book) => book.year === year.year);
      return [
        `### ${year.year}년 — ${yearLine(year)}`,
        ...books.map(bookLine),
      ].join('\n');
    })
    .join('\n\n');

  const rereads =
    input.rereads.length === 0
      ? '없음'
      : input.rereads
          .map(
            (arc) =>
              `『${arc.title}』: ${(arc.readings ?? [])
                .map((r) => `${r.year}년 ${ratingLabel(r.rating)}(${r.key})`)
                .join(' → ')}`
          )
          .join('\n');

  const authors =
    input.authors.length === 0
      ? '없음'
      : input.authors
          .map(
            (arc) =>
              `${arc.author}: ${(arc.books ?? [])
                .map(
                  (b) => `『${b.title}』 ${b.year}년 ${ratingLabel(b.rating)}`
                )
                .join(' → ')}`
          )
          .join('\n');

  return `${input.fromYear}년부터 ${input.toYear}년까지 끝까지 읽은 책 ${input.totalCount}권의 기록이에요. 숫자는 이미 정확히 세어 두었어요.

## 해마다의 기록 (한 해가 한 장이에요)
줄 모양: 번호 | 완독일(월.일) | 제목 | 작가 | 분야 | 인생책 | 별점 | 회독 | 한줄평

${chapters}

## 같은 책을 다시 읽은 기록 (별점 변화)
${rereads}

## 같은 작가를 여러 권 읽은 기록
${authors}

## 쓰는 법
- 한 해를 한 장으로, 위에 있는 해마다 빠짐없이 한 장씩 오래된 해부터 써 주세요.
- 숫자는 위에 적힌 것만 쓰세요. 새로 세거나 더하거나 비율을 계산하지 마세요. 화면이 숫자 칩을 따로 보여 주므로 본문에 숫자를 많이 넣을 필요도 없어요. 직접 계산한 숫자는 틀리기 쉽고, 틀린 숫자 하나가 글 전체를 못 믿게 만들어요.
- 책 제목은 『』로 감싸고 위 목록에 있는 제목만 쓰세요.
- 이 글의 재미는 "시간에 따라 무엇이 달라졌나"에서 나와요. 분야 비율이 옮겨 간 흐름, 같은 책·같은 작가의 별점이 움직인 기록, 한줄평이 생긴 시점처럼 기록에서 보이는 변화를 짚어 주세요.
- 왜 그 책을 골랐는지는 기록에 없어요. 해석은 "~로 보여요", "~처럼 읽혀요"처럼 추측임이 드러나게 쓰고, 사실처럼 단정하지 마세요.
- 한줄평이 있으면 한 장에 한 줄쯤 그대로 인용하면 글이 살아나요. 한줄평을 고치거나 지어내지 마세요.
- 말투는 해요체로, 담백하게. 감탄이나 꾸밈말을 늘어놓지 말고 기록이 말하게 해 주세요.
- 장마다 본문은 2~4문단, 문단은 2~4문장으로 써 주세요. 짧을수록 끝까지 읽혀요.
- 전환점은 그해 책 중에서 그 장을 가장 잘 보여 주는 한 권을 번호(예: "B12")로 고르고, 왜 그 책인지 한 문장으로 적어 주세요. 고를 책이 없으면 null.
- 작가 한 줄은 "같은 작가" 목록에 있는 작가만, 별점 흐름이 이야기가 되는 사람만 써 주세요(없으면 빈 배열).
- 제목은 처음과 지금을 잇는 한 문장, 맺음말은 한두 문장이에요.`;
}

/** 스키마 조각 — 모든 객체는 additionalProperties: false·required 가 있어야 한다(structured outputs 규칙) */
const strictObject = (properties: Record<string, unknown>) => ({
  type: 'object',
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});
const text = (description: string) => ({ type: 'string', description });
const nullableText = (description: string) => ({
  anyOf: [{ type: 'string' }, { type: 'null' }],
  description,
});

export function createAutobiographySchema(): Record<string, unknown> {
  return strictObject({
    title: text('자서전 제목 — 처음과 지금을 잇는 한 문장'),
    lead: text('여는 글 2~3문장'),
    chapters: {
      type: 'array',
      description: '한 해에 한 장, 오래된 해부터',
      items: strictObject({
        year: { type: 'integer', description: '이 장의 해' },
        title: text('장 제목 — 짧게'),
        paragraphs: {
          type: 'array',
          items: { type: 'string' },
          description: '본문 2~4문단',
        },
        turning_point_key: nullableText('전환점 책 번호(예: "B12") 또는 null'),
        turning_point_note: nullableText(
          '왜 그 책이 전환점인지 한 문장 또는 null'
        ),
      }),
    },
    author_notes: {
      type: 'array',
      description: '같은 작가 목록 중 이야기가 되는 작가만(없으면 빈 배열)',
      items: strictObject({
        author: text('작가 이름 — 목록에 적힌 그대로'),
        note: text('별점 흐름을 짚는 한두 문장'),
      }),
    },
    closing: text('맺음말 한두 문장'),
  });
}

/**
 * 진행률 이정표 — 스키마 순서(title → lead → chapters → author_notes → closing)대로 나온다.
 * 장은 "paragraphs" 키가 나올 때마다 한 칸씩 찬다.
 */
export const AUTOBIOGRAPHY_PROGRESS = {
  milestones: [
    ['title', 0.02],
    ['lead', 0.05],
    ['chapters', 0.08],
    ['author_notes', 0.92],
    ['closing', 0.96],
  ],
  repeatKey: 'paragraphs',
  from: 0.08,
  to: 0.9,
} as const;
