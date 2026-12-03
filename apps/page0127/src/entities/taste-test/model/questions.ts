import type { PersonalitySlug } from '@/entities/taste-analysis/model/personalityImages';

/**
 * 독서 성향 테스트 문항 — 12문항(성향 9 + 꼬리표 3). 2026-12-03 HJ 시안(테스트시안.html)에서 옮겼다.
 *
 * 16타입이 고르게 나오게 맞춘 규칙(tasteTest.test.ts 가 지킨다):
 * - 성향 문항 9개 중 8개는 보기 4개가 서로 다른 타입 하나씩 → 16타입이 꼭 두 번씩 나온다
 *   (책 문항은 8권이지만 같은 4타입이 2권씩이라 '보기 4개'와 같다 — typeAvailability 가 4지선다로 환산)
 * - 서점 코너 문항만 보기 하나에 두 타입(반 점씩) → 여기 나오는 8타입은 2.5번, 나머지는 2번
 * - 동점이면 덜 나오는 타입이 이긴다(score.ts) → 2.5번 타입이 결과를 독차지하지 않는다
 * 예전 시안은 '인물'이 4.5번, '작가'·'분야'가 1번이라 결과가 몇 타입에 몰렸다.
 *
 * 책 보기는 실제 표지로 그린다(HJ 12/3 "실제 책 표지로", "대중적이고 유명한 책으로 — 책은 등록할게").
 * 책 문항은 8권(성향마다 2권, HJ 12/3 "4권 중에 아는 책이 없을 수 있으니 8권") — 아는 책이 하나쯤 있게.
 * 아랫줄은 순서를 섞어 같은 성향 책이 위아래 같은 칸에 오지 않게 했다.
 * 표지는 운영 global_books 에서 제목으로 찾는다(getTasteTestCovers). 아직 아무도 담지 않은 책은
 * 표지가 없어 색 카드로 그리고, HJ 가 한 번 담으면 다음 캐시 갱신(1시간) 때부터 표지가 나온다.
 */

export type BookOption = {
  /** 표지 찾기 키 — global_books 에서 제목(띄어쓰기 무시)으로 찾는다. 판본마다 ISBN 이 달라 제목으로 잡는다 */
  title: string;
  /** 표지 찾기 보조 — 저자 이름에 이 글이 들어간 줄만(같은 제목 다른 책 거르기) */
  author: string;
  /** 표지를 못 불러왔을 때 그리는 색 카드 바탕 — 성향 계열 색에서만 고른다 */
  color: string;
  types: readonly PersonalitySlug[];
};

export type TextOption = {
  label: string;
  types: readonly PersonalitySlug[];
};

export type TagKey =
  'strict' | 'generous' | 'brick' | 'light' | 'classic' | 'new';

export type TagOption = { label: string; tag: TagKey };

export type TasteQuestion =
  | { kind: 'book'; q: string; options: readonly BookOption[] }
  | { kind: 'text'; q: string; options: readonly TextOption[] }
  | { kind: 'tag'; q: string; options: readonly TagOption[] };

export const TASTE_QUESTIONS: readonly TasteQuestion[] = [
  {
    kind: 'book',
    q: '새벽 2시, 손에 들려 있을 책은?',
    options: [
      {
        title: '나미야 잡화점의 기적',
        author: '히가시노 게이고',
        color: '#1e69cb',
        types: ['next-page'],
      },
      {
        title: '사피엔스',
        author: '유발 하라리',
        color: '#0455bf',
        types: ['how-world'],
      },
      {
        title: '죽고 싶지만 떡볶이는 먹고 싶어',
        author: '백세희',
        color: '#7a5cf0',
        types: ['mind-map'],
      },
      {
        title: '아주 작은 습관의 힘',
        author: '제임스 클리어',
        color: '#2d78db',
        types: ['new-frame'],
      },
      {
        title: '미움받을 용기',
        author: '기시미 이치로',
        color: '#7a5cf0',
        types: ['mind-map'],
      },
      {
        title: '역행자',
        author: '자청',
        color: '#2d78db',
        types: ['new-frame'],
      },
      {
        title: '불편한 편의점',
        author: '김호연',
        color: '#1e69cb',
        types: ['next-page'],
      },
      {
        title: '총 균 쇠',
        author: '재레드 다이아몬드',
        color: '#0455bf',
        types: ['how-world'],
      },
    ],
  },
  {
    kind: 'text',
    q: '한 권을 다 읽고 나면 나는?',
    options: [
      { label: '주인공 안부가 계속 궁금하다', types: ['character'] },
      {
        label: '“그래서 뭘 해 보지?” 바로 써먹을 걸 찾는다',
        types: ['work-skills'],
      },
      { label: '마음에 남은 문장을 다시 찾아 읽는다', types: ['underline'] },
      { label: '덮자마자 다음 책을 고른다', types: ['habit'] },
    ],
  },
  {
    kind: 'book',
    q: '여행 가방에 딱 한 권만 넣는다면?',
    options: [
      {
        title: '파친코',
        author: '이민진',
        color: '#74b0ff',
        types: ['history'],
      },
      {
        title: '언어의 온도',
        author: '이기주',
        color: '#5b6b8c',
        types: ['style'],
      },
      {
        title: '보통의 존재',
        author: '이석원',
        color: '#7a5cf0',
        types: ['others-day'],
      },
      {
        title: '달러구트 꿈 백화점',
        author: '이미예',
        color: '#14b8a6',
        types: ['kindness'],
      },
      {
        title: '어서 오세요, 휴남동 서점입니다',
        author: '황보름',
        color: '#14b8a6',
        types: ['kindness'],
      },
      {
        title: '소년이 온다',
        author: '한강',
        color: '#74b0ff',
        types: ['history'],
      },
      {
        title: '82년생 김지영',
        author: '조남주',
        color: '#7a5cf0',
        types: ['others-day'],
      },
      {
        title: '노르웨이의 숲',
        author: '무라카미 하루키',
        color: '#5b6b8c',
        types: ['style'],
      },
    ],
  },
  {
    kind: 'text',
    q: '마음에 쏙 드는 작가가 생기면?',
    options: [
      { label: '그 작가 책을 전부 찾아 읽는다', types: ['one-author'] },
      { label: '비슷한 주제 책을 더 찾아본다', types: ['one-field'] },
      { label: '만족하고 전혀 다른 분야로 넘어간다', types: ['all-genres'] },
      { label: '그 한 권을 머리맡에 두고 아껴 읽는다', types: ['pause'] },
    ],
  },
  {
    kind: 'book',
    q: '선물로 받으면 제일 기쁜 책은?',
    options: [
      {
        title: '아몬드',
        author: '손원평',
        color: '#1e69cb',
        types: ['character'],
      },
      {
        title: '코스모스',
        author: '칼 세이건',
        color: '#0455bf',
        types: ['how-world'],
      },
      {
        title: '어린 왕자',
        author: '생텍쥐페리',
        color: '#5b6b8c',
        types: ['underline'],
      },
      {
        title: '세이노의 가르침',
        author: '세이노',
        color: '#2d78db',
        types: ['work-skills'],
      },
      {
        title: '이기적 유전자',
        author: '리처드 도킨스',
        color: '#0455bf',
        types: ['how-world'],
      },
      {
        title: '돈의 심리학',
        author: '모건 하우절',
        color: '#2d78db',
        types: ['work-skills'],
      },
      {
        title: '데미안',
        author: '헤르만 헤세',
        color: '#1e69cb',
        types: ['character'],
      },
      {
        title: '모순',
        author: '양귀자',
        color: '#5b6b8c',
        types: ['underline'],
      },
    ],
  },
  {
    kind: 'text',
    q: '힘든 하루 끝에 펴는 책은?',
    options: [
      { label: '따뜻한 이야기', types: ['kindness'] },
      { label: '얇고 조용한 책 몇 쪽', types: ['pause'] },
      { label: '시간 가는 줄 모르는 소설', types: ['next-page'] },
      { label: '남의 소소한 일상 에세이', types: ['others-day'] },
    ],
  },
  {
    kind: 'text',
    q: '서점에서 제일 오래 서 있는 곳은?',
    options: [
      { label: '시·산문 코너', types: ['underline', 'style'] },
      { label: '늘 가는 한 분야 코너', types: ['one-field', 'one-author'] },
      { label: '신간 매대를 한 바퀴', types: ['all-genres', 'habit'] },
      { label: '힐링·에세이 코너', types: ['pause', 'kindness'] },
    ],
  },
  {
    kind: 'text',
    q: '책은 주로 언제 읽어요?',
    options: [
      { label: '출퇴근길에 매일 조금씩', types: ['habit'] },
      {
        label: '생각날 때 아무 데서나, 손에 잡히는 대로',
        types: ['all-genres'],
      },
      { label: '주말에 한 주제를 몰아서 깊게', types: ['one-field'] },
      { label: '좋아하는 작가 신간이 나온 날 밤', types: ['one-author'] },
    ],
  },
  {
    kind: 'text',
    q: '친구가 “그 책 왜 좋았어?” 하고 묻는다면?',
    options: [
      { label: '문장이 너무 좋아서', types: ['style'] },
      { label: '몰랐던 시대를 알게 돼서', types: ['history'] },
      { label: '내 마음을 알게 돼서', types: ['mind-map'] },
      { label: '생각하는 방식이 바뀌어서', types: ['new-frame'] },
    ],
  },
  {
    kind: 'tag',
    q: '별점 5점은 언제 줘요?',
    options: [
      { label: '인생책에만 아껴서 준다', tag: 'strict' },
      { label: '재밌었으면 기꺼이 준다', tag: 'generous' },
    ],
  },
  {
    kind: 'tag',
    q: '600쪽짜리 벽돌책을 보면?',
    options: [
      { label: '오히려 좋아, 도전!', tag: 'brick' },
      { label: '일단 얇은 책부터 읽을래', tag: 'light' },
    ],
  },
  {
    kind: 'tag',
    q: '내 책장에 더 많은 건?',
    options: [
      { label: '오래 사랑받은 고전', tag: 'classic' },
      { label: '요즘 나온 신간', tag: 'new' },
    ],
  },
];

/** 꼬리표 — 결과 화면 이름표와 풀이. 주소(?t=)에는 key 만 싣는다 */
export const TASTE_TAGS: Record<TagKey, { label: string; desc: string }> = {
  strict: {
    label: '#별점은짜게',
    desc: '5점은 아껴 둬요. 그래서 당신의 5점 책은 믿고 읽어도 돼요.',
  },
  generous: {
    label: '#별점은넉넉하게',
    desc: '좋은 점을 먼저 찾는 독자예요. 재밌었으면 아낌없이 별을 줘요.',
  },
  brick: {
    label: '#벽돌책도거뜬',
    desc: '두께에 겁먹지 않아요. 600쪽도 끝까지 가는 완독 체력이 있어요.',
  },
  light: {
    label: '#가볍게여러권',
    desc: '얇은 책을 자주 끝내는 기쁨을 알아요. 완독 리듬이 빨라요.',
  },
  classic: {
    label: '#고전파',
    desc: '오래 살아남은 책을 믿어요. 시간이 검증한 문장을 좋아해요.',
  },
  new: {
    label: '#신간파',
    desc: '지금 나온 이야기에 먼저 손이 가요. 요즘 생각을 책으로 따라가요.',
  },
};

/** 책 문항에 나오는 책 전부 — 표지 조회용 */
export const TASTE_BOOKS: readonly BookOption[] = TASTE_QUESTIONS.flatMap(
  (q) => (q.kind === 'book' ? q.options : [])
);

export const isTagKey = (value: string): value is TagKey =>
  Object.hasOwn(TASTE_TAGS, value);
