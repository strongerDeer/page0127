import type { Book } from '../types';

// 등록 응답과 분리하고 분석 모듈은 공개 책등이 있을 때만 불러온다.
export async function warmSpine(
  book: Pick<Book, 'is_public' | 'spine_image' | 'provider_item_id'>,
  replace = false
) {
  if (!book.is_public || !book.spine_image) return;
  try {
    const { warmSpineProfile } = await import('./prepareShelfSpines');
    await warmSpineProfile(book, replace);
  } catch {
    // 임시 오류는 다음 서재 진입 때 다시 시도한다.
  }
}
