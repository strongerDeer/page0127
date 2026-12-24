import { analyzeSpine } from '@/entities/book/api/analyzeSpine';
import { spinePresentation } from '@/entities/book/model/spinePresentation';

import type { DemoBookJson } from './toShelfBook';

/**
 * 샘플 책을 내 서재 책장과 같은 규칙으로 맞춘다(HJ 12/24 A). 실제 책은 서버가
 * prepareShelfSpines 로 같은 분석을 하고, 샘플 책은 그림이 json 안에 있어 미리 한 번 돌린다.
 * 샘플 책을 바꾸면 json 의 각 책을 이 함수에 한 번 통과시켜 저장한다(demoBooks.test.ts 가 확인).
 */
export const withDemoSpineBinding = (book: DemoBookJson): DemoBookJson => {
  if (book.kind !== 'spine' || !book.art.startsWith('data:') || book.binding)
    return book;
  const bytes = Buffer.from(book.art.split(',')[1], 'base64');
  const profile = analyzeSpine(new Uint8Array(bytes));
  if (!profile) return book;
  const { width, binding } = spinePresentation(profile, book.h, book.w);
  return {
    ...book,
    w: Math.round(width * 100) / 100,
    ...(binding ? { binding } : {}),
  };
};
