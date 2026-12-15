// 데스크톱 본문은 720px, 제목은 28px이다. 한글이 없는 환경의 임시 글꼴은
// 폭이 좁아서 웹폰트가 도착한 뒤에야 두 번째 줄이 생길 수 있다.
// 긴 제목에만 두 줄(좁은 폰은 세 줄)의 최소 높이를 둔다. 실제 줄 수와 글자 확대에는 제한이 없다.
export const needsSecondTitleLine = (title: string) => {
  let em = 0;
  for (const char of title.trim()) {
    if (/\s/u.test(char)) em += 0.25;
    else if (/[가-힣ㄱ-ㅎㅏ-ㅣ一-龥ぁ-ヿ]/u.test(char)) em += 0.86;
    else em += 0.5;
  }
  return em * 28 > 720;
};
