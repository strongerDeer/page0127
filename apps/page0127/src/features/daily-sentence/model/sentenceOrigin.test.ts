import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  createSentenceClose,
  getSentenceOrigin,
  markSentenceReturn,
  rememberSentenceOrigin,
  RETURN_CHECK_MS,
  takeSentenceReturnFix,
} from './sentenceOrigin';

describe('sentenceOrigin', () => {
  it('연 페이지 주소(쿼리 포함)를 기억하고 /sentence 는 건너뛴다', () => {
    rememberSentenceOrigin('/hj', 'year=2026');
    expect(getSentenceOrigin()).toBe('/hj?year=2026');

    rememberSentenceOrigin('/sentence', '');
    expect(getSentenceOrigin()).toBe('/hj?year=2026');
  });

  it('뒤로 가서 연 페이지에 도착하면 바로잡지 않는다', () => {
    rememberSentenceOrigin('/hj', '');
    markSentenceReturn();
    expect(takeSentenceReturnFix('/sentence', '')).toBeNull(); // 아직 이동 전
    expect(takeSentenceReturnFix('/hj', '')).toBeNull();
  });

  it('뒤로 갔는데 다른 페이지면 연 페이지를 돌려주고, 한 번 쓰면 지운다', () => {
    rememberSentenceOrigin('/hj', '');
    markSentenceReturn();
    expect(takeSentenceReturnFix('/blog', '')).toBe('/hj');
    expect(takeSentenceReturnFix('/blog', '')).toBeNull();
  });

  it('닫고 오래 지난 뒤의 이동은 바로잡지 않는다', () => {
    rememberSentenceOrigin('/hj', '');
    markSentenceReturn(0);
    expect(takeSentenceReturnFix('/blog', '', RETURN_CHECK_MS + 1)).toBeNull();
  });
});

describe('문장 모달 닫기', () => {
  afterEach(() => {
    vi.useRealTimers();
  });
  it('닫기 연타는 한 번만 이동하고 같은 주소에 남으면 원래 서재로 복귀한다', () => {
    vi.useFakeTimers();
    rememberSentenceOrigin('/reader', 'year=2026');
    const router = { back: vi.fn(), replace: vi.fn() };
    const modal = createSentenceClose(router, () => '/sentence');
    modal.close();
    modal.close();
    expect(router.back).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(850);
    expect(router.replace).toHaveBeenCalledExactlyOnceWith(
      '/reader?year=2026',
      { scroll: false }
    );
    modal.close();
    expect(router.back).toHaveBeenCalledTimes(2);
    modal.dispose();
  });
  it('정상 복귀하거나 모달이 사라지면 지연 이동하지 않는다', () => {
    vi.useFakeTimers();
    const router = { back: vi.fn(), replace: vi.fn() };
    const modal = createSentenceClose(router, () => '/sentence');
    modal.close();
    modal.dispose();
    createSentenceClose(router, () => '/reader').close();
    vi.runAllTimers();
    expect(router.replace).not.toHaveBeenCalled();
    expect(router.back).toHaveBeenCalledTimes(2);
  });
});
