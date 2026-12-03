import {
  TASTE_ANALYSIS_BOOK_LABEL,
  TASTE_ANALYSIS_MIN_BOOKS,
} from '@/entities/taste-analysis/model/analysisGate';

import type { PersonalityFamily } from '@/entities/taste-analysis/model/personalityTypes';

type FirstImpressionCardProps = {
  type: PersonalityFamily;
  /**
   * 누가 보는가 — guest: 홈 맛보기(비회원, 가입이 다음 걸음) / member: 온보딩 첫 책 고르기(이미 가입함).
   * 같은 카드라도 "가입하고 받아 보세요"는 이미 가입한 사람에겐 틀린 말이라 아랫줄만 나눈다.
   */
  audience?: 'guest' | 'member';
};

/**
 * 세 권을 고르면 나오는 책장의 첫인상 — 홈 부제("세 권을 골라보세요")의 약속을 갚는 자리.
 *
 * 학습 포인트:
 * - "첫인상"이라 부른다. 가입 뒤 AI 취향 노트가 다른 타입을 골라도 거짓말이 되지 않는다.
 * - 아랫줄은 다음 걸음을 알려 준다(2026-12-03 HJ). 홈 맛보기(비회원)는 "가입하면 더 자세한 리포트",
 *   온보딩(이미 가입)은 "5권이면 더 자세한 리포트". 5권 문턱은 AI 취향 분석 게이트와 같은 상수 — 숫자가 따로 놀지 않게.
 * - 성향 색은 왼쪽 띠에만 쓴다(예전 서재 취향 카드와 같은 문법). 카탈로그엔 흰 바탕 글자로
 *   쓰면 대비가 모자란 연한 색(#74b0ff)도 있어서, 이름 글자는 본문 색으로 둔다.
 */
/** 아랫줄 — 다음 걸음과 5권 문턱(AI 취향 분석 게이트와 같은 상수) */
export const toFirstImpressionHint = (audience: 'guest' | 'member'): string =>
  audience === 'guest'
    ? `더 자세한 취향 리포트는 가입하고 받아 보세요. ${TASTE_ANALYSIS_BOOK_LABEL} ${TASTE_ANALYSIS_MIN_BOOKS}권이면 AI가 16가지 중 내 성향을 찾아 줘요.`
    : `${TASTE_ANALYSIS_BOOK_LABEL}이 ${TASTE_ANALYSIS_MIN_BOOKS}권 모이면 AI가 16가지 중 내 성향을 찾아 더 자세한 리포트를 써 줘요.`;

export const FirstImpressionCard = ({
  type,
  audience = 'member',
}: FirstImpressionCardProps) => (
  <div className='relative overflow-hidden rounded-xl border border-line-soft bg-card py-4 pr-4 pl-6'>
    <span
      aria-hidden='true'
      className='absolute inset-y-0 left-0 w-1.5'
      style={{ backgroundColor: type.color }}
    />
    <p className='text-xs font-medium text-text-subtle'>내 책장의 첫인상</p>
    <p className='mt-1 break-keep font-bold text-text-strong md:text-lg'>
      첫인상은 {type.name}이에요.
    </p>
    <p className='mt-1 break-keep text-sm text-text-body'>
      {toFirstImpressionHint(audience)}
    </p>
  </div>
);
