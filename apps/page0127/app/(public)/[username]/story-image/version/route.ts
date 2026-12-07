import {
  loadLibraryStoryInput,
  toLibraryStoryVersion,
} from '@/widgets/public-library/api/loadLibraryStory';

// 서재 스토리 이미지의 버전 — 모달이 이 값을 ?v= 로 붙여 그림을 부른다.
// 그리지 않고 데이터만 읽어서 가볍다. 버전 자체는 캐시하지 않는다(서재가 바뀌면 바로 새 값).

type Context = { params: Promise<{ username: string }> };

export const GET = async (_request: Request, { params }: Context) => {
  const { username } = await params;
  try {
    const input = await loadLibraryStoryInput(username);
    if (!input) return Response.json({ v: null }, { status: 404 });
    return Response.json(
      { v: toLibraryStoryVersion(input) },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch (error) {
    console.error('서재 스토리 이미지 버전 조회 실패:', error);
    return Response.json({ v: null }, { status: 500 });
  }
};
