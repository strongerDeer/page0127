// ga-init과 같은 실행 시점에 적용한다. 첫 자동 조회에도 원문 URL이나 문서 제목을 쓰지 않는다.
// 공개 글 주소는 어드민 글별 GA 집계에 필요하다. 그 밖의 동적 경로는 종류만 남긴다.
export const GA_PAGE_CONTEXT_JS = String.raw`
  function route(path) {
    if (/^\/(?:about|contact|privacy|terms|updates|feed|notifications|settings|login|search|onboarding(?:\/books)?|books(?:\/(?:all|add|discover|recap|requests|import))?|library\/(?:room|try|try\/pass|try\/start|manage|preview)|dashboard(?:\/taste-analysis|\/autobiography)?|book-calendar|book-bingo|sentence|taste-test|typing\/(?:little-prince|christmas-carol)|blog(?:\/[a-z0-9-]+)?|page0127)?$/.test(path)) return path;
    if (path.startsWith('/blog/maps/')) return '/blog/maps/item';
    if (path.startsWith('/taste-test/')) return '/taste-test/result';
    if (path.startsWith('/books/info/')) return '/books/info/item';
    if (path.startsWith('/books/')) return '/books/record';
    if (path.startsWith('/dashboard/')) return '/dashboard/detail';
    if (path.startsWith('/admin')) return '/admin';
    if (path.startsWith('/auth/')) return '/auth';
    var parts = path.split('/').filter(Boolean);
    var root = parts[0] === 'page0127' ? '/page0127' : '/profile';
    if (!parts[1]) return root;
    return root + '/' + (/^(room|taste|quotes|cheer|compatibility|badges)$/.test(parts[1]) ? parts[1] : 'record');
  }

  function pageContext(source, referrer) {
    var page = new URL(route(source.pathname), location.origin);
    var allow = {
      utm_source: /^(share|instagram(_bio)?|threads|facebook|kakao(talk)?|naver|line|youtube|google|home|blog)$/,
      utm_medium: /^(social|referral|organic|bio|profile|link|post|reels|shorts)$/,
      utm_campaign: /^(share_(library|book|taste_test)|reader_bingo|book_bingo|reading_bingo|bingo|reading_plan)$/
    };
    Object.keys(allow).forEach(function (key) {
      var value = source.searchParams.get(key);
      if (value && allow[key].test(value)) page.searchParams.set(key, value);
    });
    var from = '';
    try {
      var previous = new URL(referrer);
      if (previous.origin === location.origin) from = previous.origin + route(previous.pathname);
      else if (/^https?:$/.test(previous.protocol)) from = previous.origin + '/';
    } catch {}
    return { page_location: page.href, page_referrer: from, page_title: 'page0127 ' + page.pathname };
  }
  var lastPath = location.pathname;
  var current = pageContext(url, document.referrer);
  gtag('set', current);
`;
