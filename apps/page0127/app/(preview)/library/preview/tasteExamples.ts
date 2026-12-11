import type { ShelfBook } from '@/features/growing-library';

type ExampleBook = {
  title: string;
  category: string;
  completedOn: string;
  review: string;
  color: string;
  author?: string;
  front?: boolean;
};

const science: ExampleBook[] = [
  {
    title: '별빛을 읽는 법',
    category: '국내도서>과학>천문학',
    completedOn: '2026-10-12',
    review: '오늘 본 별빛이 오래전에 출발했다는 사실이 오래 남았다.',
    color: '#7198bc',
  },
  {
    title:
      '숲의 작은 실험실에서 만난 생물들, 보이지 않는 뿌리에서 가장 높은 나뭇잎까지',
    category: '국내도서>자연과학>생물학',
    completedOn: '2026-11-08',
    review:
      '나무 아래 낙엽에도 저마다 맡은 일이 있었다. 바닥에서 썩어 가는 잎이 작은 생물들의 먹이와 집이 되고, 그 작은 생물들이 다시 나무를 키운다는 이야기를 읽고 나니 매일 지나던 산책로가 다르게 보였다.',
    color: '#879676',
  },
  {
    title: '물방울의 하루',
    category: '국내도서>과학>지구과학',
    completedOn: '2026-11-24',
    review: '내일 비가 오면 책에서 본 물의 여행을 떠올릴 것 같다.',
    color: '#b08375',
  },
  {
    title: '돌이 기억하는 시간',
    category: '국내도서>과학>지구과학',
    completedOn: '2026-12-02',
    review: '길가에 놓인 돌 하나에도 지금은 볼 수 없는 풍경이 남아 있다.',
    color: '#918296',
  },
  {
    title: '빛이 지나간 자리',
    category: '국내도서>과학>물리학',
    completedOn: '2026-12-05',
    review: '창에 비친 색이 매일 조금씩 다른 이유를 이제 알겠다.',
    color: '#ba9b68',
  },
];

const development: ExampleBook[] = [
  {
    title: '작은 웹을 만드는 법',
    category: '국내도서>컴퓨터/IT>웹 개발',
    completedOn: '2026-10-18',
    review: '엉켜 있던 코드를 작은 페이지 하나부터 정리해 보고 싶었다.',
    color: '#8399b6',
  },
  {
    title: '코드를 천천히 읽는 연습',
    category: '국내도서>컴퓨터/IT>프로그래밍 언어',
    completedOn: '2026-11-02',
    review: '처음 읽는 사람을 생각하며 변수 이름부터 다시 붙였다.',
    color: '#a89879',
  },
  {
    title: '데이터가 집을 찾는 순서',
    category: '국내도서>컴퓨터/IT>데이터베이스',
    completedOn: '2026-11-26',
    review: '트랜잭션이 필요한 순간을 내 기록 앱에 대입해 보았다.',
    color: '#9896b6',
  },
  {
    title: '알고리즘으로 길 찾기',
    category: '국내도서>컴퓨터/IT>알고리즘',
    completedOn: '2026-12-04',
    review: '목적지까지 갈 수 있다는 것과 가장 짧게 가는 것은 달랐다.',
    color: '#8ea393',
  },
];

const travel: ExampleBook[] = [
  {
    title: '시장 골목에서 시작한 여행',
    category: '국내도서>여행>국내여행',
    completedOn: '2026-10-08',
    review: '다음 여행에서는 시장이 문을 여는 시간에 걸어 보고 싶다.',
    color: '#b89173',
  },
  {
    title: '느린 기차로 만나는 유럽',
    category: '국내도서>여행>유럽여행',
    completedOn: '2026-10-29',
    review: '목적지보다 기차 창문 밖 풍경을 오래 기억하는 여행도 좋겠다.',
    color: '#819b94',
  },
  {
    title: '낯선 도시를 걷는 저녁',
    category: '국내도서>여행>해외여행',
    completedOn: '2026-11-17',
    review: '지도에 표시한 길보다 우연히 들어선 골목에 더 마음이 갔다.',
    color: '#8899b3',
  },
  {
    title: '섬의 바람을 따라',
    category: '국내도서>여행>국내여행',
    completedOn: '2026-12-02',
    review: '섬에 도착하기 전에 배에서 보았던 바다가 가장 먼저 떠올랐다.',
    color: '#a797ae',
  },
];

const cat: ExampleBook[] = [
  {
    title: '창가를 좋아하는 고양이',
    category: '국내도서>소설>한국소설',
    completedOn: '2026-11-12',
    review: '볕이 드는 자리를 먼저 알아보는 고양이의 하루가 따뜻했다.',
    color: '#b58b72',
  },
  {
    title: '함께 사는 작은 연습',
    category: '국내도서>반려동물>고양이',
    completedOn: '2026-12-03',
    review: '먼저 다가가는 것보다 다가올 자리를 마련하는 게 더 어렵다.',
    color: '#8f9c84',
  },
  {
    title: '골목 끝 작은 책방',
    category: '국내도서>에세이',
    completedOn: '2026-12-05',
    review: '천천히 걷다 보면 매일 지나는 길에서도 처음 보는 문이 있다.',
    color: '#8599ad',
  },
];

/** 관리자 미리보기에서 클릭 흐름을 확인할 수 있는 가상의 완독 기록. */
const toExamples = (name: string, books: ExampleBook[]): ShelfBook[] =>
  books.map(
    (
      { title, category, completedOn, review, color, author, front },
      index
    ) => ({
      id: `${name}-example-${index + 1}`,
      title,
      kind: front ? 'cover' : 'spine',
      w: front ? 140 : 23,
      h: 210,
      color,
      art: null,
      category,
      completedOn,
      detail: {
        author: author ?? null,
        cover: null,
        rating: null,
        lifeBook: false,
        review,
        completedOn,
      },
    })
  );

const personalityBooks: ExampleBook[] = [
  {
    title: '저녁이 놓인 자리',
    category: '국내도서>소설',
    completedOn: '2026-09-12',
    review: '대화 사이의 침묵이 방 안의 공기를 바꾸는 장면이 오래 남았다.',
    color: '#859aab',
    author: '윤서림',
    front: true,
  },
  ...Array.from({ length: 18 }, (_, index) => ({
    title: `작은 문고 ${index + 1}`,
    category: '국내도서',
    completedOn: '2026-10-01',
    review: '',
    color: ['#6786a6', '#b5a387', '#8a9384', '#a77d6d'][index % 4],
  })),
  {
    title: '창이 하나 더 있는 집',
    category: '국내도서>소설',
    completedOn: '2026-11-01',
    review: '같은 집도 누구의 시선으로 보느냐에 따라 다르게 읽혔다.',
    color: '#9f8e7d',
    author: '윤서림',
    front: true,
  },
  {
    title: '종이 위에 남은 오후',
    category: '국내도서>에세이',
    completedOn: '2026-11-21',
    review: '읽고도 바로 덮지 못한 문장이 있다는 걸 다시 느꼈다.',
    color: '#839081',
    author: '윤서림',
    front: true,
  },
];

const topicBooks: ExampleBook[] = [
  {
    title: '엽서 한 장 분량의 여행',
    category: '국내도서>에세이>여행에세이',
    completedOn: '2026-10-11',
    review: '장소보다 그 동네에서 만난 사람들의 말투가 오래 남았다.',
    color: '#b49479',
    front: true,
  },
  {
    title: '낯선 역에서 보낸 오후',
    category: '국내도서>여행>기행문',
    completedOn: '2026-11-06',
    review: '목적지까지 가지 못한 날이 여행에서 가장 또렷했다.',
    color: '#9aab8e',
  },
  {
    title: '느리게 걷고 편지를 썼다',
    category: '국내도서>에세이>여행>산문',
    completedOn: '2026-12-01',
    review: '엽서를 쓰니 오늘을 어떻게 기억할지 조금 더 분명해졌다.',
    color: '#8c9cab',
  },
  ...travel.slice(0, 3).map((book, index) => ({ ...book, front: index === 0 })),
  {
    title: '밤하늘의 거리',
    category: '국내도서>자연과학>천문학',
    completedOn: '2026-10-17',
    review: '별을 본다는 건 도착한 빛의 시간을 읽는 일이었다.',
    color: '#8397b5',
    front: true,
  },
  {
    title: '계절별 별자리 산책',
    category: '국내도서>과학>천체관측',
    completedOn: '2026-11-10',
    review: '밤마다 같은 창을 봐도 하늘은 조금씩 달랐다.',
    color: '#9387a3',
  },
  {
    title: '달을 관찰하는 작은 습관',
    category: '국내도서>과학>천문학>교양',
    completedOn: '2026-12-02',
    review: '달을 찾느라 창가에 잠깐 서는 시간이 좋아졌다.',
    color: '#a79b83',
  },
  {
    title: '화분에서 시작한 계절',
    category: '국내도서>가정·생활>원예',
    completedOn: '2026-10-26',
    review: '물을 주기 전에 흙부터 들여다보기 시작했다.',
    color: '#8b9a84',
    front: true,
  },
  {
    title: '잎이 빛을 향하는 이유',
    category: '국내도서>자연과학>생물학>식물학',
    completedOn: '2026-11-14',
    review: '잎이 붙는 방향을 알고 나니 집의 볕도 새롭게 보였다.',
    color: '#a5ac91',
  },
  {
    title: '우리 집의 첫 포토스',
    category: '국내도서>취미>반려식물',
    completedOn: '2026-12-04',
    review: '작은 잎 하나가 펼쳐지는 데도 기다림이 필요했다.',
    color: '#b29b86',
  },
];

export const TASTE_EXAMPLES = [
  {
    id: 'personality',
    name: '성향별 서재',
    books: toExamples('personality', personalityBooks),
  },
  { id: 'science', name: '과학책 예시', books: toExamples('science', science) },
  {
    id: 'development',
    name: '개발책 예시',
    books: toExamples('development', development),
  },
  { id: 'travel', name: '여행책 예시', books: toExamples('travel', travel) },
  {
    id: 'topics',
    name: '책 주제 소품 예시',
    books: toExamples('topics', topicBooks),
  },
  { id: 'cat', name: '고양이책 예시', books: toExamples('cat', cat) },
  {
    id: 'cat-50',
    name: '고양이책 예시(누적 50권)',
    books: toExamples('cat-50', [
      ...Array.from({ length: 50 - cat.length }, (_, index): ExampleBook => ({
        title: `작은 문고 ${index + 1}`,
        category: '국내도서',
        completedOn: '2026-10-01',
        review: '',
        color: ['#9b8e79', '#8d9eab', '#899580'][index % 3],
      })),
      ...cat,
    ]),
  },
] as const;
