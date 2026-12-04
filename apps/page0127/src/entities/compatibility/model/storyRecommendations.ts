/**
 * 케미 스토리 이미지에 올릴 "서로에게 건네는 책" 고르기 (12/4 HJ B안)
 *
 * 왜 공개 여부를 다시 보나: 분석할 때 내 책장은 비공개 책까지 AI 에 넘어간다(내 책은 RLS 가 다 보여 준다).
 * 그래서 "나 → 상대" 추천에 내 비공개 책이 섞일 수 있고, 공유 이미지는 남에게 보이는 그림이라
 * 지금 공개인 책만 올린다. 분석 뒤에 비공개로 돌린 책도 같은 이유로 뺀다.
 *
 * 같은 책 판정: mutual_recommendations.title 은 책장 책과 맞춰졌으면 그 책의 제목 그대로 저장된다
 * (mapRecommendations). 그래서 추천한 사람(from_user_id)의 공개 책 중 제목이 같은 책이 있으면 공개로 본다.
 * 책장과 못 맞춘 추천(AI 가 지어낸 제목)은 공개 책이 없으니 자연히 빠진다.
 */

type Recommendation = {
  from_user_id: string;
  to_user_id: string;
  title: string;
};

type PublicBook = { user_id: string; title: string };

type Direction = { from: string; to: string };

/** 방향마다 앞(display_order)에서 첫 공개 책 한 권 — directions 순서대로 */
export const pickShareableRecommendations = <T extends Recommendation>(
  recommendations: T[],
  publicBooks: PublicBook[],
  directions: Direction[]
): T[] => {
  const isPublic = (rec: T) =>
    publicBooks.some(
      (book) => book.user_id === rec.from_user_id && book.title === rec.title
    );

  return directions.flatMap(({ from, to }) => {
    const found = recommendations.find(
      (rec) =>
        rec.from_user_id === from && rec.to_user_id === to && isPublic(rec)
    );
    return found ? [found] : [];
  });
};
