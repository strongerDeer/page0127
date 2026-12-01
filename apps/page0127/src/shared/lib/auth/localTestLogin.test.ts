import { describe, expect, it } from 'vitest';

import { getLocalTestLoginEmail, isPrivateHost } from './localTestLogin';

const LOCAL_ON = {
  LOCAL_TEST_LOGIN: '1',
  NEXT_PUBLIC_SUPABASE_URL: 'http://192.168.0.78:54321',
  LOCAL_TEST_LOGIN_EMAIL: ' Me@Example.com ',
};

describe('isPrivateHost', () => {
  it.each([
    'localhost',
    '127.0.0.1',
    '10.0.0.5',
    '192.168.0.78',
    '172.16.0.1',
    '172.31.255.1',
  ])('%s 는 사설망', (host) => expect(isPrivateHost(host)).toBe(true));

  it.each([
    'page0127.com',
    'abc.supabase.co',
    '8.8.8.8',
    '172.32.0.1',
    '192.169.0.1',
    '1.192.168.1',
  ])('%s 는 사설망이 아님', (host) => expect(isPrivateHost(host)).toBe(false));
});

describe('getLocalTestLoginEmail', () => {
  it('조건을 다 만족하면 이메일(소문자·공백 제거)을 준다', () => {
    expect(getLocalTestLoginEmail(LOCAL_ON)).toBe('me@example.com');
  });

  it('스위치가 없으면 꺼진다', () => {
    expect(
      getLocalTestLoginEmail({ ...LOCAL_ON, LOCAL_TEST_LOGIN: undefined })
    ).toBeNull();
    expect(
      getLocalTestLoginEmail({ ...LOCAL_ON, LOCAL_TEST_LOGIN: 'true' })
    ).toBeNull();
  });

  it('Vercel 에서는 스위치가 있어도 꺼진다', () => {
    expect(getLocalTestLoginEmail({ ...LOCAL_ON, VERCEL: '1' })).toBeNull();
  });

  it('클라우드 Supabase(dev·운영)면 꺼진다', () => {
    expect(
      getLocalTestLoginEmail({
        ...LOCAL_ON,
        NEXT_PUBLIC_SUPABASE_URL: 'https://sjngwxtykqhlsvxcyqah.supabase.co',
      })
    ).toBeNull();
  });

  it('운영 Supabase 주소와 같으면 꺼진다', () => {
    expect(
      getLocalTestLoginEmail({
        ...LOCAL_ON,
        PRODUCTION_SUPABASE_URL: 'http://192.168.0.78:54321',
      })
    ).toBeNull();
  });

  it('주소가 이상하거나 이메일이 비면 꺼진다', () => {
    expect(
      getLocalTestLoginEmail({
        ...LOCAL_ON,
        NEXT_PUBLIC_SUPABASE_URL: 'not a url',
      })
    ).toBeNull();
    expect(
      getLocalTestLoginEmail({ ...LOCAL_ON, LOCAL_TEST_LOGIN_EMAIL: '  ' })
    ).toBeNull();
  });
});
