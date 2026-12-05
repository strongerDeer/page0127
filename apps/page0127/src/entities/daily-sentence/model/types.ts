/** 오늘의 문장 한 장 — 뽑은 날짜와 문장·출처 */
export type DailySentence = {
  draw_date: string;
  sentence_id: string;
  text: string;
  book_title: string;
  author: string | null;
  translator: string | null;
  page: number | null;
  isbn: string | null;
  /** 어드민에서 책을 고를 때 받아 둔 서점 표지(https). 없으면 제목을 조판한다 */
  cover_image: string | null;
  /**
   * 특별한 묶음(20261205000000). 'newyear' = 새해 묶음에서 뽑힌 문장 —
   * 회원이면 1월 첫 뽑기라는 뜻이라 결과 화면이 "2027 첫 문장"이 된다. 평소 문장은 null.
   * 옛 기록·데모 데이터엔 없을 수 있어 선택 칸으로 둔다.
   */
  theme?: 'newyear' | null;
  /**
   * 어디서 온 문장인가(20261205010000). 'mine' = 일주일에 한 번 섞이는, 내가 예전에 남긴 문장 —
   * 이때 sentence_id 는 book_quotes.id, 책 제목·표지는 내 서재 책. 옛 기록·데모엔 없을 수 있다.
   */
  source?: 'daily' | 'mine';
  /** 내 문장을 적은 시각(ISO). 평소 문장은 null */
  written_at?: string | null;
};
