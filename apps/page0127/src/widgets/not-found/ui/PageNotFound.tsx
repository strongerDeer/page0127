import { NotFoundPathHint } from './NotFoundPathHint';
import { NotFoundView } from './NotFoundView';

/** 어느 not-found 에서든 같은 문구 — 루트(셸로 감쌈)와 그룹별 not-found(이미 셸 안)가 함께 쓴다 */
export const PageNotFound = () => (
  <>
    {/* 그룹 not-found 는 metadata 를 내보낼 수 없다(루트만 된다). React 19 는 본문의 <title> 을
        <head> 로 올려 주므로, 탭 제목이 홈 제목으로 남지 않게 여기서 직접 적는다 */}
    <title>찾을 수 없는 페이지 | page0127.</title>
    <NotFoundView
      title='이 페이지는 책장에 없어요'
      description='주소가 바뀌었거나 지워진 페이지예요. 전체 도서에서 다른 책을 구경해 보세요.'
      hint={<NotFoundPathHint />}
    />
  </>
);
