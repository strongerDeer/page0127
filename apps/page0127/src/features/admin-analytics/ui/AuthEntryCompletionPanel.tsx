import { AdminPageLink } from '@/shared/ui/AdminPageLink';

import type { AuthEntryPage } from '../lib/authEntryCompletions';

export const AuthEntryCompletionPanel = ({
  pages,
}: {
  pages: AuthEntryPage[] | null;
}) => (
  <section className='min-w-0 rounded-lg border border-line p-3 sm:p-4'>
    <h3 className='text-sm font-medium'>페이지별 로그인·가입 완료</h3>
    <p className='mt-1 text-xs text-text-subtle'>
      공식 서재·오늘의 문장·온라인 필사 안내 버튼에서 시작한 기록 · 운영자 및
      체험 계정 제외
    </p>
    {pages === null ? (
      <p className='mt-3 text-xs text-text-subtle'>
        완료 기록을 불러오지 못했어요.
      </p>
    ) : pages.length === 0 ? (
      <p className='mt-3 text-xs text-text-subtle'>
        선택한 기간에 기록된 완료가 없어요.
      </p>
    ) : (
      <table className='mt-3 w-full table-fixed text-xs'>
        <thead className='border-b border-line text-text-subtle'>
          <tr>
            <th scope='col' className='py-2 text-left font-medium'>
              유도 페이지
            </th>
            <th
              scope='col'
              className='w-[4.75rem] py-2 text-right font-medium sm:w-28'
            >
              기존 회원 로그인
            </th>
            <th
              scope='col'
              className='w-16 py-2 text-right font-medium sm:w-28'
            >
              신규 가입 완료
            </th>
          </tr>
        </thead>
        <tbody className='divide-y divide-line'>
          {pages.map(({ path, existingLogins, signups }) => (
            <tr key={path}>
              <th scope='row' className='py-2 pr-2 text-left font-normal'>
                <AdminPageLink path={path} />
              </th>
              <td className='py-2 text-right tabular-nums'>
                {existingLogins.toLocaleString('ko-KR')}회
              </td>
              <td className='py-2 text-right tabular-nums'>
                {signups.toLocaleString('ko-KR')}명
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    )}
  </section>
);
