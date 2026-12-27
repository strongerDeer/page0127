/**
 * 서비스 소개 글 — /about 페이지·llms.txt·구조화 데이터가 함께 읽는 한 곳.
 *
 * 왜 한 파일에 모으나:
 * - AI 검색과 검색엔진은 "page0127.은 무엇인가"를 한 문장으로 인용한다.
 *   그 문장이 페이지마다 조금씩 다르면 서로 다른 서비스처럼 읽힐 수 있다.
 * - 화면(about), 텍스트 요약(llms.txt), JSON-LD(FAQPage)가 같은 원문을 쓰면
 *   한 곳만 고쳐도 셋이 같이 바뀐다.
 *
 * ⚠️ 실제로 있는 기능만 적는다. 없는 기능을 적으면 AI가 그대로 인용해 퍼뜨린다.
 */

export const SERVICE_NAME = 'page0127.';

/**
 * 한 줄 소개 — 정의 문장의 앞부분(주어·서술어 없이 명사로 끝남).
 * 홈 WebSite JSON-LD description 처럼 "이름 없이 무엇인지"만 필요한 곳에 쓴다.
 * 아래 SERVICE_DEFINITION 이 이 값을 그대로 품으므로, 여기만 고치면 둘이 같이 바뀐다.
 */
export const SERVICE_TAGLINE =
  '읽은 책으로 내 책장을 만들어 앱 설치 없이 링크 하나로 보여 주는 무료 웹 독서 기록장';

/** 정의 문장 — 메타 설명·JSON-LD·llms.txt 첫 줄에 그대로 쓴다 */
export const SERVICE_DEFINITION = `${SERVICE_NAME}은 ${SERVICE_TAGLINE}이에요. 책장이 쌓이면 AI가 독서 취향을 분석하고 다음 책을 추천해요.`;

export type ServiceFact = {
  label: string;
  value: string;
  /** 값 아래 작은 글씨 — 카드에서 한 줄로 끝나도록 짧게 */
  note: string;
};

/** 한눈에 보기 — 화면에서는 작은 카드 4개, llms.txt 에서는 목록 */
export const SERVICE_FACTS: ServiceFact[] = [
  { label: '가격', value: '무료', note: '모든 기능 무료' },
  {
    label: '이용',
    value: '웹 브라우저',
    note: 'PC·모바일, 홈 화면에 추가 가능',
  },
  { label: '가입', value: '카카오 · 구글', note: '10초면 끝나요' },
  { label: '시작', value: '2025년 11월', note: '혼자 만드는 개인 프로젝트' },
];

export type ServiceFeatureId =
  | 'record'
  | 'ai'
  | 'sentence'
  | 'calendar'
  | 'share'
  | 'chemistry'
  | 'room'
  | 'bingo'
  | 'taste-test'
  | 'badge';

export type ServiceFeature = {
  /** 화면에서 아이콘을 고르는 열쇠 (글자는 바뀌어도 아이콘은 유지) */
  id: ServiceFeatureId;
  title: string;
  description: string;
};

/** 주요 기능 — 홈 1~7장의 기능을 평평한 글로 옮긴 것 */
export const SERVICE_FEATURES: ServiceFeature[] = [
  {
    id: 'record',
    title: '책 기록',
    description:
      '책을 검색하거나 바코드를 찍어 담고, 별점·한줄평·읽은 날짜를 남겨요. 표나 CSV로 여러 권을 한 번에 옮겨 오고, 내 기록을 파일로 내보낼 수도 있어요.',
  },
  {
    id: 'ai',
    title: 'AI 독서 취향 분석과 책 추천',
    description:
      '별점을 남긴 완독 책이 다섯 권 모이면 AI가 독서 성향과 취향 노트를 써 주고, 다음에 읽을 책을 추천해요.',
  },
  {
    id: 'sentence',
    title: '간직한 문장',
    description:
      '책마다 밑줄 그은 문장을 모아 두고, 하루 한 번 오늘의 문장을 펼쳐요. 마음에 든 문장은 카드 이미지로 만들 수 있어요.',
  },
  {
    id: 'calendar',
    title: '독서 캘린더와 통계',
    description:
      '언제 무엇을 읽었는지 캘린더로 보고, 월별 완독 수·평점 분포·아홉 분야 독서 균형을 확인해요.',
  },
  {
    id: 'share',
    title: '공개 서재와 공유',
    description:
      'page0127.com/아이디 주소 하나로 내 책장을 보여 주고, 인스타그램 스토리에 올릴 이미지를 바로 만들어요.',
  },
  {
    id: 'chemistry',
    title: '독서 궁합',
    description:
      '다른 사람의 서재에서 "둘의 궁합 보기"를 누르면 AI가 두 책장의 궁합 점수와 함께 겹치는 책과 취향을 보여 줘요. 결과는 스토리 이미지로도 나눌 수 있어요.',
  },
  {
    id: 'room',
    title: '자라는 서재',
    description:
      '읽은 책이 쌓일수록 내 방이 자라요. 소품으로 방을 꾸미고 방명록을 받고, page0127.com/아이디/room 주소로 다른 사람의 방도 구경해요.',
  },
  {
    id: 'bingo',
    title: '독서 빙고',
    description:
      '읽고 싶어요에 담은 책으로 빙고판을 채워요. 빙고를 이룰수록 판이 커지고 서재 배지를 받아요.',
  },
  {
    id: 'taste-test',
    title: '독서 성향 테스트',
    description:
      '가입 없이 몇 가지 질문에 답하면 나는 어떤 책장인지 알려 줘요. 로그인하면 결과를 저장해요.',
  },
  {
    id: 'badge',
    title: '배지와 라운지',
    description:
      '기록할수록 배지가 모이고, 팔로우한 사람과 올해 읽은 권수를 겨루는 리더보드가 있어요.',
  },
];

export type ServiceFaq = {
  question: string;
  answer: string;
  /**
   * 답 아래 화면에만 붙는 도움 — 글(answer)은 FAQPage JSON-LD·llms.txt 와 같은 원문이고,
   * 그림 안내처럼 글로 못 옮기는 것은 여기로 따로 둔다. 'install-guide' = 기기별 설치 캡처 창
   */
  action?: 'install-guide';
};

/** 자주 묻는 질문 — 화면과 FAQPage JSON-LD가 같은 글을 쓴다 */
export const SERVICE_FAQ: ServiceFaq[] = [
  {
    question: 'page0127.은 어떤 서비스인가요?',
    answer: SERVICE_DEFINITION,
  },
  {
    question: '무료인가요?',
    answer: '네, 지금은 모든 기능을 무료로 쓸 수 있어요.',
  },
  {
    question: '앱을 설치해야 하나요?',
    answer:
      '아니요. 웹 브라우저에서 바로 쓰는 서비스예요. 폰 홈 화면이나 컴퓨터에 추가하면 앱처럼 열리고 알림도 받을 수 있어요. 아이폰은 홈 화면에 추가해야 알림을 받을 수 있어요.',
  },
  {
    question: '홈 화면이나 컴퓨터에 어떻게 추가하나요?',
    answer:
      '아이폰 사파리는 주소창 왼쪽 ≡ → 공유 → 더 보기 → 홈 화면에 추가, 아이폰 크롬은 주소창 공유 → 더 보기 → 홈 화면에 추가를 눌러요. 안드로이드와 PC 크롬·엣지는 주소창의 설치 아이콘이나 메뉴의 "앱 설치"를, 맥 사파리는 오른쪽 위 공유 버튼 → Dock에 추가를 누르면 돼요.',
    action: 'install-guide',
  },
  {
    question: 'AI 독서 취향 분석은 언제 볼 수 있나요?',
    answer:
      '별점을 남긴 완독 책이 다섯 권 모이면 볼 수 있어요. 책이 쌓일수록 분석이 더 또렷해져요.',
  },
  {
    question: '다른 사람과 독서 궁합도 볼 수 있나요?',
    answer:
      '네. 상대의 공개 서재에서 "둘의 궁합 보기"를 누르면 AI가 두 사람의 완독 목록을 비교해 궁합 점수와 해설을 보여 줘요. 두 사람 모두 평가한 완독 책이 다섯 권 이상 있어야 해요.',
  },
  {
    question: '다른 곳에 기록한 책을 옮겨 올 수 있나요?',
    answer:
      '네. 엑셀이나 CSV 표를 붙여 넣으면 여러 권을 한 번에 담을 수 있어요.',
  },
  {
    question: '내 기록을 파일로 받을 수 있나요?',
    answer:
      '네. 설정에서 담은 책과 별점·한줄평·메모를 CSV나 Markdown 파일로 언제든 받을 수 있어요. 서비스를 닫게 되면 최소 30일 전에 알리고, 그동안 내보내기를 열어 둘게요.',
  },
  {
    question: '내 서재를 다른 사람이 볼 수 있나요?',
    answer:
      '서재는 page0127.com/아이디 주소로 공개돼요. 보여 주고 싶지 않은 책은 한 권씩 비공개로 바꿀 수 있어요.',
  },
];
