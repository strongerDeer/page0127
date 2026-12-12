const PAGE_NAMES: Readonly<Record<string, string>> = {
  '/': '홈',
  '/about': '서비스 소개',
  '/login': '로그인',
  '/onboarding': '가입 설정',
  '/onboarding/books': '가입 후 첫 책 고르기',
  '/page0127': '공식 서재',
  '/library/manage': '내 서재 관리',
  '/library/preview': '서재 맛보기',
  '/library/room': '나의 독서방',
  '/books': '내 책',
  '/books/add': '책 등록',
  '/books/all': '전체 책 둘러보기',
  '/books/import': '책 가져오기',
  '/books/requests': '책 등록 요청',
  '/books/recap': '독서 회상',
  '/blog': '책 이야기',
  '/typing/little-prince': '어린 왕자 온라인 필사',
  '/typing/christmas-carol': '크리스마스 캐럴 온라인 필사',
  '/taste-test': '독서 성향 테스트',
  '/book-calendar': '책 달력',
  '/sentence': '오늘의 문장',
  '/dashboard': '나의 독서 통계',
  '/dashboard/autobiography': '독서 자서전',
  '/dashboard/taste-analysis': '독서 취향 분석',
  '/feed': '피드',
  '/search': '검색',
  '/settings': '설정',
  '/notifications': '알림',
  '/updates': '업데이트',
  '/terms': '이용약관',
  '/privacy': '개인정보 처리방침',
  '/contact': '문의',
  '/admin': '관리자 홈',
  '/admin/analytics': '유입분석',
  '/admin/members': '회원 관리',
  '/admin/stories': '책 이야기 관리',
  '/admin/stories/new': '새 책 이야기 작성',
  '/admin/quality': '품질 모니터',
  '/admin/reports': '신고 관리',
  '/admin/errors': '오류 모니터',
  '/admin/books': '책 기록 검토',
  '/admin/catalog': '도서 목록 관리',
  '/admin/book-calendar': '책 달력 관리',
  '/admin/sentences': '오늘의 문장 관리',
  '/admin/banners': '배너 관리',
  '/admin/costs': 'AI 사용 비용',
};

const SHELF_PAGE: Readonly<Record<string, string>> = {
  badges: '배지',
  quotes: '간직한 문장',
  cheer: '연말 응원 카드',
  compatibility: '독서 궁합',
  taste: '독서 취향 분석',
};

export const adminPagePath = (input: string): string | null => {
  const value = input.trim();
  if (/[\\\u0000-\u001f\u007f]/.test(value)) return null;
  const relative = value.startsWith('/') && !value.startsWith('//');
  if (!relative && !/^https?:\/\/(www\.)?page0127\.com\//i.test(value))
    return null;

  try {
    const path =
      new URL(value, 'https://page0127.com').pathname.replace(/\/+$/, '') ||
      '/';
    const decoded = decodeURIComponent(path);
    if (
      decoded.startsWith('//') ||
      /[\\\u0000-\u001f\u007f]/.test(decoded) ||
      /^\/(api|auth)(\/|$)/i.test(decoded)
    )
      return null;
    return path;
  } catch {
    return null;
  }
};

export const adminPageName = (path: string): string => {
  const fixed = PAGE_NAMES[path];
  if (fixed) return fixed;
  const [first, second, third] = path.slice(1).split('/');
  if (first === 'blog' && second) return '책 이야기 글';
  if (first === 'books' && second === 'info') return '책 정보';
  if (first === 'books')
    return third === 'edit' ? '책 기록 수정' : '내 책 기록';
  if (first === 'typing') return '온라인 필사';
  if (first === 'taste-test') return '독서 성향 테스트 결과';
  if (first === 'admin' && second === 'stories') return '책 이야기 수정';
  if (first === 'admin' && second === 'members') return '회원 상세';
  if (
    /^[a-z0-9_][a-z0-9_.-]*$/i.test(first) &&
    !['library', 'dashboard', 'admin'].includes(first)
  ) {
    if (!second) return `${first}님의 서재`;
    if (Object.hasOwn(SHELF_PAGE, second))
      return `${first}님의 ${SHELF_PAGE[second]}`;
    if (/^[0-9a-f-]{36}$/i.test(second)) return `${first}님의 책 기록`;
  }
  return '사이트 페이지';
};
