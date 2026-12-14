import type { AxiosError } from 'axios';

// Axios와 같은 표식으로 판별한다. 오류 문구만 쓰는 공개 화면은 HTTP 모듈이 필요 없다.
export const isAxiosError = <T = { error?: string }>(
  error: unknown
): error is AxiosError<T> =>
  typeof error === 'object' &&
  error !== null &&
  'isAxiosError' in error &&
  error.isAxiosError === true;
