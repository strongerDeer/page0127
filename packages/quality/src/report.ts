import type { Analysis } from './analyze.ts';
import { PAGE_LABELS } from './pages.ts';

// 측정 결과를 사람이 읽을 해석으로 바꾼다 — Claude API(Messages)를 직접 부른다.
//
// 예전엔 `claude -p` CLI 를 실행했는데, 측정은 GitHub Actions 에서 돌고 거기엔
// CLI 가 없다. 그래서 9주 내내 "생략"만 저장됐고, catch 가 원인을 삼켜서 아무도
// 몰랐다. 이제 생략할 때는 **왜 생략했는지**(키 없음/HTTP 상태/시간 초과)를 남긴다.
const ENDPOINT = 'https://api.anthropic.com/v1/messages';
const API_VERSION = '2023-06-01';
const MODEL = 'claude-sonnet-5-5';
// 2000 이었을 때 리포트가 920자에서 문장 중간에 끊겼다(2026-10-01). 한국어는
// 글자당 토큰이 많아 여유를 크게 둔다. 주 1회 호출이라 비용 차이는 미미하다.
const MAX_TOKENS = 8000;

// 상한은 AbortController 로 건다. AbortSignal.timeout() 은 라이브러리 재시도에
// 먹혀 상한이 안 지켜진 적이 있다(postgrest-js, 5ms 설정이 7초).
// 응답 상한을 올린 만큼 생성 시간도 길어질 수 있어 5분으로 둔다.
const TIMEOUT_MS = 300_000;

const buildPrompt = (a: Analysis): string =>
  `너는 page0127(독서 기록 서비스)을 혼자 만들고 운영하는 개발자를 돕는 동료다. 아래 주간 품질 측정 결과(JSON)를 보고, 훑어 읽어도 바로 이해되는 쉬운 한국어 분석을 마크다운으로 써라.
형식(반드시 지킬 것):
**핵심:** 한 문장 요약.

**주요 발견**
- 항목 (나빠진 게 있으면 어느 페이지가 원인인지 가설 포함)
- 항목

**다음 주 우선순위**
1. 짧은 제목: 설명
2. 짧은 제목: 설명
3. 짧은 제목: 설명

규칙: \`##\`·\`#\` 제목 금지(불릿/굵은 라벨만). 표·인사말 금지. 굵은 라벨(\`**핵심:**\`·\`**주요 발견**\`·\`**다음 주 우선순위**\`)의 글자를 바꾸지 마라 — 어드민 화면이 이 라벨로 글을 구역별로 나눠 보여 준다. 우선순위 각 항목은 "20자 안팎의 짧은 제목: 무엇을 왜 하는지 설명" 형식으로 쓴다(제목이 카드 제목이 된다). 핵심은 한 문장, 80자 안팎.

쉬운 말(가장 중요): JSON 필드명을 본문에 그대로 쓰지 마라 — \`regressions\`·\`sameDeployment\`·\`scriptKb\`·\`hreflangValid\`·\`weight\` 같은 원어 표기 금지. 우리말로 풀어 써라: 회귀→"지난주보다 나빠진 항목", weight/imageKb→"이미지 전송량", scriptKb→"JS 전송량", bundle→"첫 로드 JS", sameDeployment→"같은 배포본 재측정", hreflang→"다국어 검색 태그(hreflang)". 전문 지표는 처음 나올 때 한 번만 괄호로 짧게 풀어라 — 예: "LCP(주요 콘텐츠가 뜨는 시간)", "TTFB(서버 첫 응답 시간)". 수치는 사람 단위로 반올림해라(1444ms→약 1.4초, 835KB는 그대로). 백틱 코드 표기는 실제 파일·코드 이름에만 쓴다.

페이지 이름(중요): 본문에서 페이지를 가리킬 때는 \`name\` 키(home·library 등)를 쓰지 말고 아래 이름을 그대로 써라 — 어드민 표가 같은 이름을 쓴다. 특히 library는 "서재"가 아니라 "전체 도서"이고, 내 서재는 profile이다. 표에 없는 키는 키를 그대로 쓴다.
${Object.entries(PAGE_LABELS)
  .map(([key, label]) => `- ${key} → ${label}`)
  .join('\n')}

로그인 화면의 noindex는 의도한 검색 제외다. 이 설정 때문에 발생한 SEO 감점은 수정 대상으로 제안하지 마라. 다른 화면의 색인 차단과 그 밖의 SEO 문제는 구분해서 알려라.

측정 해석 주의(중요): \`lcp\`·\`si\`는 느린4G 랩 측정이라 표본마다 크게 출렁인다(각 페이지 \`lcpSpreadMs\`가 그 흔들림 폭이고, \`cwv\`는 \`samples\`회 중앙값이다). 따라서 LCP/SI 한 주 변동은 회귀로 단정하지 말고, \`regressions\`에 실제로 잡힌 항목만 회귀로 다뤄라. 추세·개선/악화 판단은 노이즈가 적은 \`weight\`(전송 바이트, 특히 \`imageKb\`)·\`bundle\`·\`cls\`를 1순위로 삼아라.

실제 스로틀 LCP(중요): 모바일 페이지에 \`realLcp\`·\`realFcp\`가 있으면 같은 느린4G·CPU 4x 조건을 브라우저에 직접 걸어 잰 값이다. \`cwv.lcp\`(시뮬레이션)는 스켈레톤을 먼저 보내고 본문을 나중에 스트리밍하는 페이지에서 JS 다운로드 시간까지 더해 2~3배 부풀므로, LCP 수준을 말할 때는 \`realLcp\`를 기준으로 하고 \`cwv.lcp\`가 7~8초라는 이유만으로 문제라고 쓰지 마라. 본문에서는 "실제 조건 LCP"라고 부른다.

공개 책 정보 LCP(중요): \`bookinfo\`의 LCP 요소는 YES24 서버(image.yes24.com)에서 바로 받는 책 표지 그림이다. 측정 러너는 해외에 있어 한국 YES24 서버까지 멀고, 그래서 표지 받는 시간이 LCP에 크게 더해진다(2026-11-30 한국에서 같은 느린4G·CPU 4x 조건으로 잰 LCP는 약 0.8초, 러너는 약 4.9초). 따라서 \`bookinfo\`의 LCP(실제 조건 포함)가 다른 페이지보다 높다는 이유만으로 문제나 우선순위로 올리지 마라. \`regressions\`에 잡혔을 때만 다루고, 그때도 "표지가 외부 서버라 측정 위치 영향이 클 수 있다"고 함께 짚어라. 실제 사용자 체감은 어드민의 실사용자 성능(RUM)으로 판단한다.

폼팩터(중요): \`pages\`는 모바일(느린4G·CPU 4x 스로틀), \`desktopPages\`는 데스크탑(빠른4G·스로틀 없음) 측정이다. 데스크탑 Perf가 모바일보다 15~20점 높은 것은 측정 조건 차이일 뿐 개선이 아니다 — 절대 두 폼팩터의 점수를 맞대어 비교하거나 "데스크탑은 양호하니 괜찮다"고 결론짓지 마라. 사용자 대부분이 모바일이므로 우선순위는 모바일 기준으로 매기고, 데스크탑은 "데스크탑에서만 나타나는 문제"(예: 넓은 뷰포트에서만 로드되는 큰 이미지)를 짚을 때만 언급하라. 폼팩터별 회귀는 \`regressions[].formFactor\`로 구분된다. \`desktopPages\`가 없으면 데스크탑 미측정이니 언급하지 마라.

\`sameDeployment\`가 true이면 직전과 같은 배포본을 재측정한 것이라 코드 변화가 없다 → 모든 지표 변동은 노이즈(랩 출렁임 또는 라이브 콘텐츠 변동)이며 코드 회귀가 아니다. 이때는 \`suppressedRegressions\`를 회귀로 보고하지 말고 "동일 배포본이라 변동은 노이즈"라고만 짚어라. 진짜 개선/회귀를 보려면 새 배포 후 재측정이 필요함을 명시하라.

\`trend\`의 값이 \`unmeasured\`이면 직전 또는 이번 측정이 실패해 비교할 수 없다는 뜻이다. 그 항목은 늘었다/줄었다/개선/악화 어느 쪽으로도 말하지 말고, 필요하면 "직전 측정이 없어 비교 불가"라고만 짚어라. 같은 이유로 현재 값과 0을 맞대어 비교하지 마라.
첫 로드 JS(\`bundle\`)는 \`basis\`가 'gzip-common-v2'면 "모든 페이지가 실제로 받는 JS를 gzip으로 잰 값"이다(폴리필 제외, 루트 레이아웃 공통 청크 포함). 직전 측정과 \`basis\`가 다르면 재는 기준이 바뀐 주이니 늘었다/줄었다 말하지 말고 "이번 주부터 기준이 바뀌어 새 기준선"이라고만 짚어라. \`routes\`의 'shared' 밖 항목은 무거운 공통 청크(이름에 라이브러리 짐작)다 — 줄일 후보를 말할 때 react-dom·Next 라우터 런타임은 프레임워크라 빼고 본다.

러너 CPU(중요): cpuChange는 모바일 기본 묶음만 대표한다. suppressedRegressions 중 runnerCpuChange가 있는 항목은 각각 해당 화면의 러너를 비교해 보류한 것이다. 점수 하락은 CPU가 15% 이상 느려졌을 때, 모바일 TBT 증가는 15% 이상 달라졌을 때 보류한다. 보류 건수를 점수와 TBT로 나눠 핵심 문장에 밝히고, 같은 조건에서 재확인이 필요하다고 안내하라. 보류와 평균 점수 추세를 확정 회귀로 세거나 CPU가 원인이라고 단정하지 마라. 다른 묶음과 기기에 같은 CPU 차이를 적용하지 마라. regressions에 남은 항목은 그대로 보고하라.

측정 환경(중요): \`environmentChanges\`가 비어 있지 않으면 직전과 측정 도구(Chrome·Lighthouse) 또는 러너 CPU가 달라졌다는 뜻이다. 이 경우 **핵심 문장에서 먼저** "측정 환경이 바뀌어(예: Chrome 153→154) 성능 점수·LCP·TBT 변동은 환경 영향일 수 있다"고 밝히고, 그 지표들의 하락을 코드 탓으로 단정하지 마라. 실제로 2026-10-01 Chrome 업데이트만으로 모바일 점수가 9~20점 떨어진 적이 있다. 전송 바이트(이미지·JS)와 번들은 도구 영향을 거의 받지 않으므로 평소처럼 판단해도 된다.

${JSON.stringify(a, null, 2)}`;

/**
 * Messages API 응답에서 본문 텍스트만 꺼낸다.
 *
 * 응답의 content 는 블록 배열이고 텍스트는 type 'text' 블록에 있다.
 * 모양이 예상과 다르면 null — 호출부가 "생략"으로 처리한다(측정은 계속).
 */
export const extractText = (body: unknown): string | null => {
  if (typeof body !== 'object' || body === null) return null;
  const content = (body as { content?: unknown }).content;
  if (!Array.isArray(content)) return null;

  const text = content
    .filter(
      (b): b is { type: 'text'; text: string } =>
        typeof b === 'object' &&
        b !== null &&
        (b as { type?: unknown }).type === 'text' &&
        typeof (b as { text?: unknown }).text === 'string'
    )
    .map((b) => b.text)
    .join('')
    .trim();

  return text.length > 0 ? text : null;
};

/**
 * 응답이 길이 상한(max_tokens)에 걸려 끊겼는지.
 *
 * 끊긴 글을 그대로 저장하면 읽는 사람은 잘린 줄 모른다 — 표시를 붙이는 데 쓴다.
 */
export const isTruncated = (body: unknown): boolean =>
  typeof body === 'object' &&
  body !== null &&
  (body as { stop_reason?: unknown }).stop_reason === 'max_tokens';

const skipped = (reason: string): string => {
  console.warn(`[quality] 자연어 분석 생략: ${reason}`);
  return `_(자연어 분석 생략 — ${reason})_`;
};

export const buildNarrative = async (a: Analysis): Promise<string> => {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return skipped('ANTHROPIC_API_KEY 없음');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': API_VERSION,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: MAX_TOKENS,
        messages: [{ role: 'user', content: buildPrompt(a) }],
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      // 응답 본문에 원인(키 오류·크레딧 부족 등)이 담겨 온다 — 로그로만 남긴다
      const detail = await res.text().catch(() => '');
      console.warn(
        `[quality] Claude API ${res.status}: ${detail.slice(0, 300)}`
      );
      return skipped(`Claude API HTTP ${res.status}`);
    }

    const body: unknown = await res.json();
    // 종료 이유·토큰 수를 남겨 둔다 — 잘렸을 때 원인을 로그만 보고 알 수 있게
    const meta = body as { stop_reason?: unknown; usage?: unknown };
    console.error(
      `[quality] Claude API 응답: stop_reason=${String(meta.stop_reason)} usage=${JSON.stringify(meta.usage)}`
    );

    const text = extractText(body);
    if (!text) return skipped('Claude API 응답에 본문 없음');
    if (isTruncated(body)) {
      console.warn('[quality] 자연어 분석이 길이 상한에 걸려 잘림');
      return `${text}\n\n_(길이 제한으로 잘림 — MAX_TOKENS ${MAX_TOKENS})_`;
    }
    return text;
  } catch (e) {
    if (controller.signal.aborted) {
      return skipped(`Claude API ${TIMEOUT_MS / 1000}초 시간 초과`);
    }
    return skipped(`Claude API 호출 실패(${(e as Error).message})`);
  } finally {
    clearTimeout(timer);
  }
};
