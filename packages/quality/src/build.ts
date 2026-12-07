import { execSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

import type { BundleMetrics, CodeHealthMetrics } from './types';

type BuildManifest = {
  rootMainFiles?: string[];
  polyfillFiles?: string[];
  pages?: Record<string, string[]>;
};

/**
 * 첫 로드 JS 기준(2026-12-07 HJ 결정 3A). 기준이 바뀌면 지난주 값과 비교하지 않는다(analyze).
 *
 * 예전 값(562KB)은 rootMainFiles + polyfillFiles 의 **압축 전** 크기였다:
 *  - 폴리필 110KB 는 `<script noModule>` 이라 최신 브라우저는 받지 않는다.
 *  - rootMainFiles 는 Next 런타임·react-dom 뿐이라 우리가 줄일 수 있는 앱 코드가 없었다.
 *  - 실제로 모든 페이지에 붙는 루트 레이아웃 청크(axios·sonner·react-query 등)는 빠져 있었다.
 * 그래서 "모든 페이지가 실제로 받는 JS 를 gzip 으로" 잰다.
 */
export const BUNDLE_BASIS = 'gzip-common-v2';

/** 관리 화면·리포트에 보여 줄 공통 청크 수(무거운 순) */
const TOP_CHUNKS = 8;

/** 청크 안 문자열로 어떤 라이브러리인지 짐작한다. 못 알아보면 파일 이름을 쓴다. */
const CHUNK_SIGNATURES: [label: string, pattern: RegExp][] = [
  ['react-dom', /react-dom|__reactFiber|scheduleUpdateOnFiber/],
  ['Next 라우터 런타임', /next-router-state-tree|__next_f|NEXT_REDIRECT/],
  ['axios', /xsrfHeaderName/],
  ['tailwind-merge', /fvn-slashed-zero/],
  ['sonner(토스트)', /data-sonner-toaster|sonner/],
  ['react-query', /isRestoring/],
  ['web-vitals·next/script', /interaction-contentful-paint|afterInteractive/],
  ['Sentry', /__SENTRY__|sentry_key/],
];

// 순수: 청크 내용 → 사람이 읽을 이름
export const labelChunk = (file: string, content: string): string => {
  const hit = CHUNK_SIGNATURES.find(([, re]) => re.test(content));
  const name = file.split('/').pop() ?? file;
  return hit ? `${hit[0]} (${name})` : name;
};

// 순수: 파일 목록 + 크기조회 함수 → 합산 KB (중복 제거)
export const computeFirstLoadKb = (
  files: string[],
  sizeOf: (file: string) => number,
): number => {
  const unique = [...new Set(files)];
  const bytes = unique.reduce((sum, f) => sum + sizeOf(f), 0);
  return Math.round(bytes / 1024);
};

const CHUNK_SRC = /\/_next\/(static\/chunks\/[^"'?\s]+?\.js)/g;

// 순수: 미리 그려 둔 HTML 들 → 모두에 공통으로 실린 청크(첫 HTML 의 순서 유지).
// 서로 다른 라우트 그룹(루트 not-found·(public)·auth 등)의 HTML 이 섞여 있어야
// "루트 레이아웃이 모든 페이지에 싣는 것"에 가까워진다.
export const findCommonChunks = (htmls: string[]): string[] => {
  if (htmls.length === 0) return [];
  const sets = htmls.map(
    (h) => new Set([...h.matchAll(CHUNK_SRC)].map((m) => m[1] as string)),
  );
  const [first, ...rest] = sets as [Set<string>, ...Set<string>[]];
  return [...first].filter((c) => rest.every((s) => s.has(c)));
};

const listHtml = (dir: string): string[] => {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    if (e.isDirectory()) return listHtml(p);
    // _global-error 는 루트 레이아웃 없이 따로 그려지는 비상 화면이라 공통 계산에서 뺀다
    // (넣으면 루트 레이아웃 청크가 전부 "공통 아님"이 된다).
    if (e.name.startsWith('_global-error')) return [];
    return e.name.endsWith('.html') ? [p] : [];
  });
};

export const measureBundle = (repoPath: string): BundleMetrics => {
  const nextDir = join(repoPath, '.next');
  const manifestPath = join(nextDir, 'build-manifest.json');
  if (!existsSync(manifestPath)) {
    return { totalFirstLoadKb: 0, routes: [], basis: BUNDLE_BASIS };
  }
  let manifest: BuildManifest;
  try {
    manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as BuildManifest;
  } catch {
    console.warn(`[quality] build-manifest 파싱 실패: ${manifestPath}`);
    return { totalFirstLoadKb: 0, routes: [], basis: BUNDLE_BASIS };
  }

  const polyfills = new Set(manifest.polyfillFiles ?? []);
  const htmls = listHtml(join(nextDir, 'server', 'app')).map((f) =>
    readFileSync(f, 'utf8'),
  );
  const common = [
    ...new Set([
      ...(manifest.rootMainFiles ?? []),
      ...findCommonChunks(htmls),
    ]),
  ].filter((f) => !polyfills.has(f) && existsSync(join(nextDir, f)));

  const chunks = common.map((file) => {
    const buf = readFileSync(join(nextDir, file));
    return {
      file,
      label: labelChunk(file, buf.toString('utf8')),
      gzipBytes: gzipSync(buf).length,
    };
  });
  const gzipSize = new Map(chunks.map((c) => [c.file, c.gzipBytes]));
  const totalFirstLoadKb = computeFirstLoadKb(
    common,
    (f) => gzipSize.get(f) ?? 0,
  );

  // routes 칸에 공통 청크를 무거운 순으로 담는다 — 관리 화면(BundlePanel)이 그대로 막대로 그린다.
  // App Router 라 build-manifest.pages 에는 '/_app' 하나뿐이어서 라우트별 값은 의미가 없었다.
  const routes = [
    { route: 'shared', firstLoadKb: totalFirstLoadKb },
    ...chunks
      .sort((a, b) => b.gzipBytes - a.gzipBytes)
      .slice(0, TOP_CHUNKS)
      .map((c) => ({
        route: c.label,
        firstLoadKb: Math.round(c.gzipBytes / 1024),
      })),
  ];
  return { totalFirstLoadKb, routes, basis: BUNDLE_BASIS };
};

export const parseTscCount = (output: string): number =>
  output.split('\n').filter((l) => /error TS\d+:/.test(l)).length;

export const parseEslintCount = (
  output: string,
): { errors: number; warnings: number } => {
  const m = output.match(/\((\d+)\s+errors?,\s+(\d+)\s+warnings?\)/);
  if (!m) return { errors: 0, warnings: 0 };
  return { errors: Number(m[1]), warnings: Number(m[2]) };
};

const BUILD_LOG_TAIL_LINES = 40;

// 순수: 문자열의 마지막 n줄만 남긴다(빈 줄은 앞뒤로 정리).
export const tailLines = (output: string, n: number): string => {
  const lines = output.trimEnd().split('\n');
  return lines.slice(-n).join('\n');
};

const execStatus = (
  cmd: string,
  cwd: string,
): { ok: boolean; output: string } => {
  try {
    const output = execSync(cmd, {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    return { ok: true, output };
  } catch (e) {
    const err = e as { stdout?: string; stderr?: string; message?: string };
    // cwd 가 없으면(ENOENT) 프로세스가 아예 안 떠서 stdout/stderr 가 비어 있다.
    // message 까지 남겨야 "빈 출력으로 실패"가 원인 없이 묻히지 않는다.
    return {
      ok: false,
      output: `${err.stdout ?? ''}\n${err.stderr ?? ''}\n${err.message ?? ''}`,
    };
  }
};

const safeExec = (cmd: string, cwd: string): string => {
  try {
    return execSync(cmd, {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch (e) {
    const err = e as { stdout?: string; stderr?: string };
    return `${err.stdout ?? ''}\n${err.stderr ?? ''}`;
  }
};

const countTodoFixme = (repoPath: string): number => {
  const out = safeExec(
    `grep -rEc "TODO|FIXME" --include="*.ts" --include="*.tsx" app 2>/dev/null | awk -F: '{s+=$2} END {print s+0}'`,
    repoPath,
  );
  return Number(out.trim()) || 0;
};

export type BuildResult = {
  bundle: BundleMetrics;
  buildTimeSec: number;
  codeHealth: CodeHealthMetrics;
};

export const measureBuild = (repoPath: string): BuildResult => {
  // 빌드 명령은 대상 repo의 패키지 매니저에 맞춘다. yarn.lock이 있으면 yarn,
  // 없으면 npm(page0127은 npm workspaces). shop-chart 원본은 'chart' 경로만 npm run이었다.
  const pm = existsSync(join(repoPath, 'yarn.lock')) ? 'yarn' : 'npm run';

  const start = Date.now();
  const build = execStatus(`${pm} build`, repoPath);
  const buildTimeSec = Math.round((Date.now() - start) / 1000);
  if (!build.ok) {
    console.error(
      `[quality] ${repoPath} 빌드 실패 — 번들 측정을 신뢰할 수 없음(0으로 기록될 수 있음)`,
    );
    // 실패 출력을 버리면 CI 로그만 보고는 원인을 알 수 없다(실제로 그래서
    // 번들 0 기록이 몇 주간 방치됐다). 앞부분은 대개 진행 로그라 끝 40줄만 남긴다.
    console.error(`[quality] 빌드 출력(마지막 ${BUILD_LOG_TAIL_LINES}줄):`);
    console.error(tailLines(build.output, BUILD_LOG_TAIL_LINES));
  }

  const tscOut = safeExec(`npx tsc --noEmit`, repoPath);
  const eslintOut = safeExec(`npx eslint .`, repoPath);
  const eslint = parseEslintCount(eslintOut);

  return {
    bundle: measureBundle(repoPath),
    buildTimeSec,
    codeHealth: {
      tscErrors: parseTscCount(tscOut),
      eslintErrors: eslint.errors,
      eslintWarnings: eslint.warnings,
      todoFixme: countTodoFixme(repoPath),
    },
  };
};
