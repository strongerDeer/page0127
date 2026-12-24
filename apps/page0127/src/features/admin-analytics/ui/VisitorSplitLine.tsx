import type { VisitorSplit } from '../lib/visitorSplit';

type VisitorSplitLineProps = {
  /** GA 를 못 받았으면 null */
  split: VisitorSplit | null;
};

const APPROX_TITLE =
  '손님 = GA 전체 − 같은 기간 회원 수 (근사). GA 에 사용자 범위 측정기준 visitor_type 이 등록돼 있으면 표시가 쌓이는 대로(어제는 다음 날, 7일·30일은 그 기간이 다 차면) GA 가 직접 나누고 블로그 손님도 보여요.';

/**
 * DAU·WAU·MAU 카드 밑줄 — 같은 기간 손님·블로그·전체(GA). 2026-12-24 HJ B안(따로 섹션 두지 않고 카드에 합침).
 * 회원 수는 카드 본문 숫자가 이미 보여 주므로 여기서 다시 쓰지 않는다.
 * 근사 이유는 title 로만 단다 — 카드 밑에 긴 안내를 늘어놓으면 매일 보는 숫자 줄이 흐려진다.
 */
export const VisitorSplitLine = ({ split }: VisitorSplitLineProps) => {
  if (!split) {
    return (
      <p className='mt-1 text-xs text-text-subtle'>
        GA 손님 숫자를 못 불러왔어요
      </p>
    );
  }
  const approx = split.mode === 'approx';
  const items = [
    `손님 ${approx ? '≈' : ''}${split.guest.toLocaleString('ko-KR')}`,
    split.blogGuest === null
      ? `블로그 ${split.blog.toLocaleString('ko-KR')}`
      : `블로그 손님 ${split.blogGuest.toLocaleString('ko-KR')}`,
    `전체 ${split.total.toLocaleString('ko-KR')}`,
  ];
  return (
    <p
      className='mt-1 text-xs tabular-nums text-text-body'
      title={
        approx
          ? APPROX_TITLE
          : '손님·블로그·전체는 GA(한국 접속, 브라우저 기준)'
      }
    >
      {items.join(' · ')}
      <span className='text-text-subtle'> (GA)</span>
    </p>
  );
};
