import {
  TASTE_ANALYSIS_BOOK_LABEL,
  TASTE_ANALYSIS_MIN_BOOKS,
} from '@/entities/taste-analysis/model/analysisGate';
import {
  toFirstImpressionCopy,
  toImpressionBasis,
} from '@/entities/taste-analysis/model/firstImpression';
import { READING_PERSONALITY_TYPES } from '@/entities/taste-analysis/model/personalityTypes';

import type { PersonalityFamily } from '@/entities/taste-analysis/model/personalityTypes';

type FirstImpressionCardProps = {
  type: PersonalityFamily;
  /**
   * 누가 보는가 — guest: 홈 맛보기(비회원, 가입이 다음 걸음) / member: 온보딩 첫 책 고르기(이미 가입함).
   * 같은 카드라도 "가입하고 받아 보세요"는 이미 가입한 사람에겐 틀린 말이라 아랫줄만 나눈다.
   */
  audience?: 'guest' | 'member';
  /** 고른 책들의 원본 분류 — "이렇게 봤어요 · 소설 2권" 근거 줄. 없으면 근거 줄을 뺀다 */
  categories?: (string | null)[];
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
    ? // 잠긴 칸 제목("가입하면 열리는 진짜 리포트")이 가입을 말하니, 이 줄은 무엇이 열리는지만 — 실제 리포트에 있는 것만 약속한다
      `${TASTE_ANALYSIS_BOOK_LABEL} ${TASTE_ANALYSIS_MIN_BOOKS}권이면 AI가 16가지 중 내 이름과 좋아하는 주제, 다음에 읽을 책까지 찾아 줘요.`
    : `${TASTE_ANALYSIS_BOOK_LABEL}이 ${TASTE_ANALYSIS_MIN_BOOKS}권 모이면 AI가 16가지 중 내 성향을 찾아 더 자세한 리포트를 써 줘요.`;

/** 잠긴 칸에 흐리게 까는 세부 이름 — 그 계열의 첫 세부 타입(실제 결과를 약속하지 않게 흐리게만) */
const lockedTypeName = (family: string): string =>
  READING_PERSONALITY_TYPES.find((t) => t.family === family)?.name ?? family;

/**
 * 2026-12-03 HJ A안: 이름 한 줄 → "짧은 풀이 + 근거 + 잠긴 리포트".
 * - 풀이: 계열별 두 문장(FIRST_IMPRESSION_COPY)
 * - 근거: 고른 책 분류 그대로("소설 2권") — 왜 이 이름인지가 보여야 믿는다
 * - 잠긴 칸(guest 만): 가입하면 열리는 AI 리포트를 흐린 글자로 미리 보여 준다.
 *   흐린 글자는 장식이라 aria-hidden, 스크린리더는 아래 설명 문장만 읽는다.
 *   회원(온보딩)은 이미 가입했으니 잠금 그림 없이 5권 안내 한 줄만.
 */
export const FirstImpressionCard = ({
  type,
  audience = 'member',
  categories,
}: FirstImpressionCardProps) => {
  const copy = toFirstImpressionCopy(type.name);
  const basis = categories ? toImpressionBasis(categories) : [];

  return (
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
      {copy && (
        <p className='mt-1.5 break-keep text-sm text-text-body'>{copy.blurb}</p>
      )}
      {basis.length > 0 && (
        <div className='mt-2.5 flex flex-wrap items-center gap-1.5 text-xs'>
          <span className='font-bold text-text-strong'>이렇게 봤어요</span>
          {basis.map((label) => (
            <span
              key={label}
              className='rounded-full bg-primary/10 px-2.5 py-0.5 font-bold text-primary'
            >
              {label}
            </span>
          ))}
        </div>
      )}
      {audience === 'guest' ? (
        <div className='mt-3 rounded-lg border-[1.5px] border-dashed border-line bg-muted/60 px-3 py-2.5'>
          <p className='text-xs font-bold text-primary'>
            🔒 가입하면 열리는 진짜 리포트
          </p>
          <div aria-hidden='true' className='mt-1.5 select-none blur-[4px]'>
            <p className='text-sm font-extrabold text-text-strong'>
              {lockedTypeName(type.name)}
            </p>
            {copy && (
              <div className='mt-1 flex flex-wrap gap-1.5'>
                {copy.topics.map((topic) => (
                  <span
                    key={topic}
                    // 회색 칸 위에 옅은 파랑을 겹치면 대비가 4.5:1 아래로 떨어진다 → 흰 바탕 칩
                    className='rounded-full bg-card px-2.5 py-0.5 text-xs font-bold text-primary'
                  >
                    #{topic}
                  </span>
                ))}
              </div>
            )}
          </div>
          <p className='mt-1.5 break-keep text-xs text-text-body'>
            {toFirstImpressionHint(audience)}
          </p>
        </div>
      ) : (
        <p className='mt-2 break-keep text-sm text-text-body'>
          {toFirstImpressionHint(audience)}
        </p>
      )}
    </div>
  );
};
