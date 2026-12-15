import { AxiosError } from 'axios';
import { expect, it } from 'vitest';

import { getApiErrorMessage } from './getApiErrorMessage';

it('요청 모듈이 따로 로드돼도 Axios 시간 초과와 일반 실패를 구분한다', () => {
  expect(
    getApiErrorMessage(new AxiosError('timeout', 'ECONNABORTED'), '실패')
  ).toContain('지연');
  expect(getApiErrorMessage(new Error('연결 실패'), '실패')).toBe('연결 실패');
  expect(
    getApiErrorMessage({ isAxiosError: 'true', message: '잘못된 표식' }, '실패')
  ).toBe('실패');
});
