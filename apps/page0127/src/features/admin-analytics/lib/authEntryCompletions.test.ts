import { expect, it } from 'vitest';

import { groupAuthEntryPages } from './authEntryCompletions';

it('페이지별 기존 회원 로그인과 신규 가입 완료를 따로 세고 가입이 많은 순으로 보여준다', () => {
  expect(
    groupAuthEntryPages([
      { page_path: '/sentence', kind: 'existing_login' },
      { page_path: '/typing/little-prince', kind: 'signup_completed' },
      { page_path: '/sentence', kind: 'existing_login' },
      { page_path: '/typing/little-prince', kind: 'existing_login' },
    ])
  ).toEqual([
    { path: '/typing/little-prince', existingLogins: 1, signups: 1 },
    { path: '/sentence', existingLogins: 2, signups: 0 },
  ]);
});
