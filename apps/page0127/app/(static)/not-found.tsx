import { PageNotFound } from '@/widgets/not-found';

/**
 * 이 그룹 안에서 notFound() 를 부르면 여기서 그린다 — 그룹 레이아웃(GNB·푸터) 안이다.
 * 루트 not-found 는 셸을 직접 씌우므로, 여기 없으면 GNB 가 두 번 나온다(app/not-found.tsx 참고).
 */
const GroupNotFound = () => <PageNotFound />;

export default GroupNotFound;
