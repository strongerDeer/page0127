/**
 * 공식 서재로 이끄는 민트 버튼 — 책 이야기의 "공식 서재 →", 공식 서재의 "나도 이런 서재 만들기" 등.
 *
 * 파란 주 버튼(팔로우·분석)과 겹치지 않게 한 단계 아래 강조로 민트 테두리를 쓴다(2026-12-05 HJ).
 * 큰 민트 면은 쓰지 않는다(no-mint-fill 결정) — 작은 버튼의 테두리·글자만.
 * `<Button variant='outline' className={MINT_BUTTON_CLASS}>` 처럼 outline 위에 덮어 쓴다.
 */
export const MINT_BUTTON_CLASS =
  'border-[1.5px] border-[color:var(--teal-500,#14b8a6)] bg-card text-[color:#0f766e] shadow-none hover:bg-[color:#e3f6f2] hover:text-[color:#0f766e] dark:text-[color:#5eead4] dark:hover:bg-white/5';
