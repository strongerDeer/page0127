import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  blockNaverAdSync,
  loadNaverWcs,
  NAVER_AD_SYNC_SRC_PREFIX,
  NAVER_WCS_SRC,
} from './naverWcs';

/**
 * node 환경이라 DOM 이 없다 → appendChild 가 프로토타입에 있는 최소한의 가짜 DOM 을 만든다.
 * 실제 브라우저처럼 "head 의 appendChild = Node.prototype.appendChild" 구조만 흉내 낸다.
 */
class FakeNode {
  children: FakeNode[] = [];
  appendChild<T extends FakeNode>(node: T): T {
    this.children.push(node);
    return node;
  }
}
class FakeScript extends FakeNode {
  constructor(public src = '') {
    super();
  }
}

const AD_SYNC_SRC = `${NAVER_AD_SYNC_SRC_PREFIX}synchronizer.js`;

let head: FakeNode;

beforeEach(() => {
  head = new FakeNode();
  vi.stubGlobal('Node', FakeNode);
  vi.stubGlobal('HTMLScriptElement', FakeScript);
  vi.stubGlobal('document', { head });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('blockNaverAdSync — wcslog.js 가 붙이는 광고 식별 모듈만 걸러 낸다', () => {
  it('광고 식별 모듈 script 는 head 에 붙지 않는다(요청·CSP 에러가 생기지 않는다)', () => {
    blockNaverAdSync();
    const ad = new FakeScript(AD_SYNC_SRC);

    // wcslog.js 와 같은 부르기: head.appendChild(nacm)
    const returned = head.appendChild(ad);

    expect(head.children).toHaveLength(0);
    // 부른 쪽이 이어서 onload 를 달 수 있게 같은 태그를 돌려준다
    expect(returned).toBe(ad);
  });

  it('다른 script·요소는 그대로 붙는다', () => {
    blockNaverAdSync();
    const gtm = new FakeScript('https://www.googletagmanager.com/gtag/js');
    const div = new FakeNode();

    head.appendChild(gtm);
    head.appendChild(div);

    expect(head.children).toEqual([gtm, div]);
  });

  it('풀면 head 에 단 속성이 사라지고 프로토타입의 원래 appendChild 로 돌아간다', () => {
    const unblock = blockNaverAdSync();
    expect(Object.prototype.hasOwnProperty.call(head, 'appendChild')).toBe(
      true
    );

    unblock();

    expect(Object.prototype.hasOwnProperty.call(head, 'appendChild')).toBe(
      false
    );
    expect(head.appendChild).toBe(FakeNode.prototype.appendChild);
    // 풀린 뒤에는 거르지 않는다 — 걸어 두는 시간은 wcslog.js 실행 동안뿐
    head.appendChild(new FakeScript(AD_SYNC_SRC));
    expect(head.children).toHaveLength(1);
  });

  it('두 번 풀어도(onLoad 뒤 언마운트 등) 안전하다', () => {
    const unblock = blockNaverAdSync();
    unblock();
    expect(() => unblock()).not.toThrow();
  });

  it('이미 head 에 자기 appendChild 가 달려 있으면 겹쳐 덮지 않는다', () => {
    const someoneElse = vi.fn();
    Object.defineProperty(head, 'appendChild', {
      value: someoneElse,
      configurable: true,
      writable: true,
    });

    const unblock = blockNaverAdSync();
    unblock();

    expect(head.appendChild).toBe(someoneElse);
  });
});

describe('loadNaverWcs — 차단을 건 뒤에 wcslog.js 를 붙인다(실행 순서에 기대지 않기)', () => {
  /** load 가 끝난 문서 + 바로 도는 requestIdleCallback */
  const setupLoadedDocument = () => {
    const body = new FakeNode();
    const created: FakeScript[] = [];
    const headHadGuardWhenInjected: boolean[] = [];
    body.appendChild = <T extends FakeNode>(node: T): T => {
      headHadGuardWhenInjected.push(
        Object.prototype.hasOwnProperty.call(head, 'appendChild')
      );
      body.children.push(node);
      return node;
    };
    vi.stubGlobal('document', {
      head,
      body,
      readyState: 'complete',
      querySelector: () => null,
      createElement: () => {
        const s = new FakeScript() as FakeScript & {
          onload?: () => void;
          onerror?: () => void;
          async?: boolean;
        };
        created.push(s);
        return s;
      },
    });
    vi.stubGlobal('location', new URL('https://page0127.com'));
    vi.stubGlobal('window', {
      requestIdleCallback: (cb: () => void) => {
        cb();
        return 1;
      },
      cancelIdleCallback: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    });
    return { body, created, headHadGuardWhenInjected };
  };

  it('script 를 붙이는 순간 이미 head 차단이 걸려 있다', () => {
    const { created, headHadGuardWhenInjected } = setupLoadedDocument();
    loadNaverWcs({ onLoad: vi.fn() });

    expect(created[0].src).toBe(NAVER_WCS_SRC);
    expect(headHadGuardWhenInjected).toEqual([true]);
  });

  it('load 가 오면 차단을 풀고 onLoad 를 부른다, error 여도 차단은 풀린다', () => {
    const onLoad = vi.fn();
    const { created } = setupLoadedDocument();
    loadNaverWcs({ onLoad });
    const script = created[0] as FakeScript & { onload: () => void };

    script.onload();

    expect(onLoad).toHaveBeenCalledTimes(1);
    expect(Object.prototype.hasOwnProperty.call(head, 'appendChild')).toBe(
      false
    );

    const second = setupLoadedDocument();
    loadNaverWcs({ onLoad });
    (second.created[0] as FakeScript & { onerror: () => void }).onerror();
    expect(Object.prototype.hasOwnProperty.call(head, 'appendChild')).toBe(
      false
    );
  });
});

it('저장본에서는 네이버 스크립트 로드를 예약하지 않는다', () => {
  vi.stubGlobal('location', new URL('file:///C:/Pictures/book.html'));
  const onLoad = vi.fn();
  const cleanup = loadNaverWcs({ onLoad });
  cleanup();
  expect(onLoad).not.toHaveBeenCalled();
});
