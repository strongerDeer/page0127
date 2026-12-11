import { describe, expect, it } from 'vitest';

import { toRequestOrigin } from './requestOrigin';

describe('toRequestOrigin — 로그인 뒤 돌아갈 주소의 앞부분', () => {
  it('운영처럼 진짜 도메인이면 Host 와 상관없이 request.url 그대로', () => {
    expect(
      toRequestOrigin('https://page0127.com/auth/callback', 'evil.com')
    ).toBe('https://page0127.com');
  });

  it('로컬 0.0.0.0 으로 찍히면 브라우저가 연 localhost:3002 를 지킨다', () => {
    expect(
      toRequestOrigin('http://0.0.0.0:3002/auth/callback', 'localhost:3002')
    ).toBe('http://localhost:3002');
  });

  it.each(['127.0.0.1', '[::1]'])(
    'Next 가 localhost 로 정규화해도 같은 포트의 %s 주소로 돌아간다',
    (host) => {
      expect(
        toRequestOrigin('http://localhost:3002/auth/callback', `${host}:3002`)
      ).toBe(`http://${host}:3002`);
    }
  );

  it('정규화된 localhost 는 다른 포트나 외부 호스트로 바꾸지 않는다', () => {
    const url = 'http://localhost:3002/auth/callback';
    expect(toRequestOrigin(url, '127.0.0.1:4444')).toBe(
      'http://localhost:3002'
    );
    expect(toRequestOrigin(url, 'evil.com:3002')).toBe('http://localhost:3002');
  });

  it('폰으로 사설망 주소에서 열었으면 그 주소로', () => {
    expect(
      toRequestOrigin('http://0.0.0.0:3002/auth/callback', '192.168.0.78:3002')
    ).toBe('http://192.168.0.78:3002');
  });

  it('Host 가 외부 주소거나 없거나 이상하면 request.url 그대로', () => {
    const url = 'http://0.0.0.0:3002/auth/callback';
    expect(toRequestOrigin(url, 'evil.com')).toBe('http://0.0.0.0:3002');
    expect(toRequestOrigin(url, null)).toBe('http://0.0.0.0:3002');
    expect(toRequestOrigin(url, 'a b')).toBe('http://0.0.0.0:3002');
  });
});
