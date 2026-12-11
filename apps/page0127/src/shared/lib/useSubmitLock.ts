'use client';

import { useState } from 'react';

import { createSubmitLock } from './submitLock';

/**
 * createSubmitLock 을 컴포넌트에서 쓰는 훅.
 * - 실제로 막는 건 잠금 객체 안의 변수(대입 즉시 반영)
 * - `isSubmitting` state 는 버튼 disabled·로딩 표시용(다음 렌더에 반영)
 *
 * 잠금 객체는 useState 지연 초기화로 처음 한 번만 만든다. useRef 로 들고 렌더 중에
 * `.current` 를 읽으면 React Compiler 규칙(react-hooks/refs)에 걸린다.
 */
export const useSubmitLock = () => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [lock] = useState(() => createSubmitLock(setIsSubmitting));
  return { isSubmitting, run: lock.run };
};
