import { getAdminEmails, isAdminEmail } from '@/shared/lib/admin/config';

// 1월 1일 공지 후 7일이 지난 한국 시각 자정부터 적용한다.
// 상대의 기록을 포함하는 궁합은 운영자도 미리 전환하지 않는다.
export function isReadingGptEnabled(
  feature: 'taste' | 'compatibility' | 'quotes',
  email: string | undefined,
  now = Date.now()
) {
  return (
    now >= Date.parse('2027-01-09T00:00:00+09:00') ||
    (feature !== 'compatibility' && isAdminEmail(email, getAdminEmails()))
  );
}
