#!/usr/bin/env node
// 머지 전 점검용 화면 캡처 — 폰(390)·PC(1280) × 라이트·다크로 찍고 콘솔 에러를 모은다 (2026-12-01).
//
// 왜: 배포하고 나서야 폰 화면이 깨진 걸 보는 일이 반복됐다. E2E 는 PC 크롬 한 가지만 돈다.
//     PR 마다 같은 크기·같은 테마로 찍어 두면 "본 것"과 "안 본 것"이 분명해진다.
//
// 사용:
//   node scripts/precheck-shots.mjs <기준 주소> <경로...> [--out 폴더]
//   예) node scripts/precheck-shots.mjs http://localhost:3002 / /books/all /sentence --out /tmp/shots
//
// 결과: <out>/<경로>-<phone|pc>-<light|dark>.png + 마지막에 콘솔 에러·HTTP 상태 요약.
// 콘솔 에러나 4xx/5xx 가 하나라도 있으면 종료 코드 1 (점검 표에 ⚠️ 로 적는다).
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const args = process.argv.slice(2);
const outIdx = args.indexOf('--out');
const out = outIdx >= 0 ? args.splice(outIdx, 2)[1] : 'precheck-shots';
const [base, ...paths] = args;
if (!base || paths.length === 0) {
  console.error('사용: node scripts/precheck-shots.mjs <기준 주소> <경로...> [--out 폴더]');
  process.exit(2);
}
mkdirSync(out, { recursive: true });
const origin = new URL(base).origin;

const VIEWS = [
  { name: 'phone', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
  { name: 'pc', viewport: { width: 1280, height: 800 } },
];
const THEMES = ['light', 'dark'];

const browser = await chromium.launch();
const problems = [];

for (const view of VIEWS) {
  for (const theme of THEMES) {
    const context = await browser.newContext({
      viewport: view.viewport,
      isMobile: view.isMobile ?? false,
      hasTouch: view.hasTouch ?? false,
      colorScheme: theme,
      deviceScaleFactor: 1,
    });
    for (const path of paths) {
      const page = await context.newPage();
      const label = `${path} (${view.name}·${theme})`;
      page.on('console', (msg) => {
        if (msg.type() !== 'error') return;
        // 외부 도메인(분석·광고 스크립트) 리소스 실패는 점검 환경(프록시·차단)에 따라 달라 빼고,
        // 우리 사이트 주소에서 난 실패와 진짜 스크립트 에러만 센다.
        const src = msg.location()?.url ?? '';
        if (msg.text().startsWith('Failed to load resource') && src && !src.startsWith(origin)) return;
        problems.push(`${label} 콘솔 에러: ${msg.text().slice(0, 200)} ${src}`.trim());
      });
      page.on('pageerror', (err) => problems.push(`${label} 페이지 에러: ${err.message.slice(0, 200)}`));
      try {
        const res = await page.goto(new URL(path, base).toString(), { waitUntil: 'networkidle', timeout: 45_000 });
        const status = res?.status() ?? 0;
        if (status >= 400) problems.push(`${label} HTTP ${status}`);
        // 가로 스크롤(폰에서 화면이 옆으로 밀리는 것)은 눈으로 놓치기 쉬워 숫자로 잡는다.
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        if (overflow > 1) problems.push(`${label} 가로 넘침 ${overflow}px`);
        const file = `${path.replace(/^\//, '').replace(/[^\w가-힣-]+/g, '_') || 'home'}-${view.name}-${theme}.png`;
        await page.screenshot({ path: join(out, file), fullPage: true });
      } catch (e) {
        problems.push(`${label} 열기 실패: ${e.message.split('\n')[0]}`);
      }
      await page.close();
    }
    await context.close();
  }
}
await browser.close();

console.log(`\n캡처 ${paths.length * VIEWS.length * THEMES.length}장 → ${out}`);
if (problems.length) {
  console.log(`⚠️ 문제 ${problems.length}개`);
  for (const p of problems) console.log(' - ' + p);
  process.exit(1);
}
console.log('✅ 콘솔 에러·HTTP 에러·가로 넘침 없음');
