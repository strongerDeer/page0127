import { unstable_cache } from 'next/cache';

/**
 * 유입분석 GA 조회 결과를 10분 동안 재사용한다(2026-12-01 HJ A안).
 *
 * 왜: 유입분석은 GA 동시 요청 한도(속성당 약 10개) 때문에 보고서 → 이벤트 → 이벤트 현황을
 * 줄 세워 부르고, batch 도 하나씩 보낸다(429 대비). 그래서 첫 로딩이 느리다.
 * 같은 기간을 10분 안에 다시 열면(새로고침·기간 바꿨다 돌아오기·대시보드 GA 칸) GA 를 다시
 * 부를 이유가 없다 — 바로 보여 주고, GA 요청 수 자체가 줄어 429 도 같이 줄어든다.
 *
 * 규칙
 * - 'ok' 결과만 저장한다. 오류·설정 없음은 던져서 unstable_cache 가 저장하지 않게 하고(던진 결과는
 *   캐시에 남지 않는다), 바깥에서 다시 결과로 돌려준다 → 구글 502 한 번이 10분 동안 남지 않는다.
 * - 관리자 확인(assertAdmin, 쿠키를 읽음)은 캐시 밖에서 한다 — unstable_cache 안에서는 쿠키를 못 읽는다.
 * - 인자는 unstable_cache 가 키에 자동으로 넣는다 → 기간마다 따로 저장된다.
 * - 10분이 지나면 낡은 값을 먼저 주고 화면 뒤에서 다시 조회한다(stale-while-revalidate).
 */
export const GA_CACHE_SECONDS = 600;

/**
 * 결과 모양을 바꾸면 올린다 — Vercel 데이터 캐시는 배포가 바뀌어도 남아서
 * 옛 모양을 그대로 돌려줄 수 있다(2026-12-01 sitemap mapCards 사건).
 */
const GA_CACHE_VERSION = 'ga-v1';

type StatusResult = { status: string };

/** 저장하면 안 되는 결과를 캐시 밖으로 실어 나르는 상자 */
export class NotCacheable<R> extends Error {
  constructor(readonly result: R) {
    super('ga-result-not-cacheable');
  }
}

/** 'ok' 가 아니면 던진다 — 캐시 안쪽에서 쓴다 */
export function throwUnlessOk<A extends unknown[], R extends StatusResult>(
  load: (...args: A) => Promise<R>
): (...args: A) => Promise<R> {
  return async (...args) => {
    const r = await load(...args);
    if (r.status !== 'ok') throw new NotCacheable(r);
    return r;
  };
}

/** 위에서 던진 결과를 다시 결과로 — 캐시 바깥쪽에서 쓴다. 다른 오류는 그대로 던진다 */
export function recoverNotCacheable<A extends unknown[], R>(
  run: (...args: A) => Promise<R>
): (...args: A) => Promise<R> {
  return async (...args) => {
    try {
      return await run(...args);
    } catch (e) {
      if (e instanceof NotCacheable) return e.result as R;
      throw e;
    }
  };
}

/** load 를 10분 캐시로 감싼다. key 는 함수마다 다른 이름 */
export function cacheGaResult<A extends unknown[], R extends StatusResult>(
  load: (...args: A) => Promise<R>,
  key: string
): (...args: A) => Promise<R> {
  return recoverNotCacheable(
    unstable_cache(throwUnlessOk(load), [GA_CACHE_VERSION, key], {
      revalidate: GA_CACHE_SECONDS,
    })
  );
}
