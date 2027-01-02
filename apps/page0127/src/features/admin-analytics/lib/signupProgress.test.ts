import { expect, it } from 'vitest';

import { parseDateRange } from '@/shared/lib/admin/dateRange';

import { signupProgress } from './signupProgress';

const range = parseDateRange({ range: '7d' }, new Date('2027-01-07T04:00:00Z'));
const start = '2026-12-31T15:00:00Z';
const end = '2027-01-07T15:00:00Z';
const profile = (id: string, onboarded_at = start) => ({ id, onboarded_at });
const book = (user_id: string, created_at = start) => ({ user_id, created_at });

it('한국 시간 경계와 동일 회원의 저장 순서를 지키고 복수 저장·재시도는 한 명으로 센다', () => {
  expect(
    signupProgress(
      [
        profile('a'),
        profile('a'),
        profile('b'),
        profile('c'),
        profile('d', end),
        profile('e', '2026-12-31T14:59:59Z'),
        profile('f'),
      ],
      [
        book('a', '2027-01-07T14:59:59Z'),
        book('a'),
        book('a'),
        book('b', end),
        book('d', end),
        book('other'),
        book('e'),
        book('f'),
        book('f', '2026-12-31T14:59:59Z'),
      ],
      range
    )
  ).toEqual({ completed: 4, firstBook: 1 });
});

it('책 조회 실패와 성공한 빈 결과를 구분한다', () => {
  expect(signupProgress([profile('a')], null, range)).toEqual({
    completed: 1,
    firstBook: null,
  });
  expect(signupProgress([profile('a')], [], range)).toEqual({
    completed: 1,
    firstBook: 0,
  });
});
