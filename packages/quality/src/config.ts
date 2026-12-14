import type { FormFactor } from "./types.ts";

export type PageAnchor = { name: string; path: string; extra?: boolean };
export const EXTRA_PAGES = [
  { name: "blog", path: "/blog" },
  { name: "story", path: "/blog/daeonsil-repair-report" },
  { name: "login", path: "/login" },
  { name: "taste", path: "/taste-test" },
  { name: "calendar", path: "/book-calendar" },
].map((page) => ({ ...page, extra: true }));

// 측정 대상 배포 URL. CI에서 QUALITY_TARGET_URL로 주입.
// 로컬 검증 시엔 로컬 개발 서버(예: http://localhost:3000)를 넣는다.
const TARGET_URL = process.env.QUALITY_TARGET_URL ?? "http://localhost:3000";

// 측정 앵커는 "인기 페이지"가 아니라 **회귀 감지용 고정 URL**이다.
// 같은 URL을 계속 재야 코드 변경 영향을 주차 간 비교로 잡는다.
// 실사용자 대표성은 CrUX(record.field, origin 집계)가 담당한다.
export const APP = {
  name: "page0127",
  env: "production" as const,
  targetUrl: TARGET_URL,
  pages: [
    { name: "home", path: "/" },
    // 소개는 홈에 합쳐지고 /about 은 /updates 로 영구 이동한다(2026-10-25) — 리다이렉트를 재면 의미가 없다
    { name: "updates", path: "/updates" },
    { name: "library", path: "/books/all" },
    // profile: 동적 사용자 페이지. 소유자 계정이라 삭제 위험은 없지만
    // **사용자명이 바뀌면 404가 되어 점수가 0으로 찍힌다**(2026-10-05 dreamfulbud→stronger_khj).
    { name: "profile", path: "/stronger_khj" },
    // detail: 무거운 동적 상세. 고정 bookId로 시계열을 유지한다(삭제되면 config에서 교체).
    {
      name: "detail",
      path: "/stronger_khj/80a21270-ed22-4e3a-a1e9-17f65b361c54",
    },
    // bookinfo: 공개 책 정보(로그인 없이 공유·검색으로 들어오는 화면). 고정 책 ID로 시계열 유지.
    // 책이 지워지면 404 로 점수가 0 이 되니 그때 config 에서 교체한다.
    // ⚠️ 검색에 노출되는 책(bookIndexing.ts: 리더 2명+·이야기)이어야 한다. noindex 책이면 SEO 가
    // is-crawlable 감점으로 69점이 나와 진짜 문제를 가린다(2026-11-24: 백년목2 리더 1명 → 사고외주로 교체).
    // 리더가 줄어 noindex 가 되면 sitemap.xml 의 /books/info 중 하나로 다시 바꾼다.
    // 2026-12-07: 사고외주가 리더 1명 → noindex(SEO 69) → 『대온실 수리 보고서』로 교체.
    // 블로그 책 이야기가 이어져 있어 리더 수가 줄어도 색인 대상으로 남는다. 이 주의 값이 새 기준선.
    {
      name: "bookinfo",
      path: "/books/info/2685df6a-7c49-4fb2-8bb0-2837665827ac",
    },
    // 하루 한 번 쓰는 단독 페이지(2026-11-26 추가). 첫 주는 비교할 지난 기록이 없어 점수만 쌓이고
    // 회귀 경보는 둘째 주부터 난다(analyze.ts 가 두 기록에 다 있는 페이지끼리만 비교).
    { name: "sentence", path: "/sentence" },
    { name: "typing", path: "/typing/little-prince" },
    // 크리스마스 캐럴 필사(2026-12-01) — 움직이는 표지·영어 세리프가 따로라 어린 왕자와 따로 잰다
    { name: "typing-carol", path: "/typing/christmas-carol" },
    ...EXTRA_PAGES,
  ] as PageAnchor[],
};

// Lighthouse 반복 횟수(중앙값). 느린4G LCP/SI·TBT 노이즈를 걷어낸다. LH_RUNS로 조정.
// 3 → 5 (2026-11-24): 같은 배포본을 두 번 쟀더니 프로필 TBT가 602ms(회귀 경보) → 회귀 0건으로
// 갈렸다. 3회 중앙값은 한 번 튄 값에 끌려가기 쉬워 헛경보가 났다. 실행은 3~4분 길어진다.
export const LIGHTHOUSE_RUNS = Math.max(1, Number(process.env.LH_RUNS ?? 5));

// 실제 스로틀(devtools) LCP 측정 횟수 — mobile만. 0이면 끈다. LH_REAL_RUNS로 조정.
// 실제로 느리게 로드하므로 1회가 시뮬레이션보다 오래 걸린다(페이지당 약 15~25초).
// 그래서 기본 1회: 랩 노이즈 판단은 여전히 시뮬레이션 표본(lcpSpreadMs)이 맡는다.
export const REAL_LCP_RUNS = Math.max(0, Number(process.env.LH_REAL_RUNS ?? 1));

// 측정 폼팩터. 기본 둘 다 → 측정 시간 약 2배. LH_FORM_FACTORS로 조정.
const parseFormFactors = (raw: string | undefined): FormFactor[] => {
  if (!raw) return ["mobile", "desktop"];
  const parsed = raw
    .split(",")
    .map((s) => s.trim())
    .filter((s): s is FormFactor => s === "mobile" || s === "desktop");
  if (parsed.length === 0) {
    throw new Error(
      `LH_FORM_FACTORS 값이 잘못됨: '${raw}' (허용: mobile, desktop)`,
    );
  }
  return [...new Set(parsed)];
};
export const FORM_FACTORS = parseFormFactors(process.env.LH_FORM_FACTORS);

// 회귀 임계 — shop-chart 실측 튜닝값을 초기값으로 그대로 사용, page0127 노이즈 보며 조정.
export const REGRESSION = {
  performanceDrop: 8,
  bundleIncreaseRatio: 0.1,
  lcpMaxMs: 2500,
  clsMax: 0.1,
  tbtMaxMs: 200,
  lcpMinRegressionMs: 1500,
  // 실제 스로틀 LCP(realLcp)용 최소 회귀폭. 값 자체가 2~3초 범위라 시뮬레이션(7~8초)보다
  // 좁게 잡는다. 1회 측정 흔들림(실측 ±0.3초)의 2배 남짓.
  realLcpMinRegressionMs: 700,
  tbtMinRegressionMs: 100,
  weightIncreaseRatio: 0.15,
};

// 데스크탑은 CPU 스로틀이 없고 회선이 빨라 표본 흔들림이 모바일보다 훨씬 작다.
// 따라서 노이즈 밴드 하한(LCP/TBT 최소 회귀폭)을 모바일보다 좁게 잡아야
// 실제 악화를 놓치지 않는다. analyze.ts가 데스크탑 폼팩터일 때 REGRESSION에 병합해 쓴다.
export const DESKTOP_REGRESSION = {
  lcpMinRegressionMs: 500,
  tbtMinRegressionMs: 50,
  tbtMaxMs: 150,
};

// 로컬 JSON 검증 단계(Task 7/8)에서만 쓰는 경로. Supabase 전환(Task 10) 후엔 미사용.
export const DATA_PATH = "packages/quality/.data/quality-metrics.json";
export const FIELD_HISTORY_PATH =
  "packages/quality/.data/quality-field-history.json";
