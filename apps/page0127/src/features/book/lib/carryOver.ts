import type { BookFormData } from '../ui/BookRegistrationForm';

/**
 * 연속 등록: 방금 담은 책의 설정 중 "다음 책에도 그대로일 가능성이 큰 것"만 골라 넘긴다.
 *
 * 왜: 폼의 완독일 기본값은 오늘이라, 시리즈를 한 권씩 담으면 매번 날짜를 다시 고르거나
 * 다 담은 뒤 권마다 고쳐야 했다(2026-12-11 운영 회원 나루토 48→39권, 권당 10~30초).
 * 별점·한줄평·메모·태그·인생책은 책마다 다르므로 넘기지 않는다.
 *
 * 서버 상태가 아니라 이 화면에서만 쓰는 UI 상태라 페이지 state 에 둔다(새로고침하면 사라져도 된다).
 */
export type CarryOver = Pick<
  BookFormData,
  'status' | 'completed_date' | 'completed_year' | 'is_public'
>;

export const toCarryOver = (formData: BookFormData): CarryOver => {
  const completed = formData.status === 'completed';
  return {
    status: formData.status,
    completed_date: completed ? (formData.completed_date ?? null) : null,
    completed_year: completed ? (formData.completed_year ?? null) : null,
    is_public: formData.is_public ?? true,
  };
};
