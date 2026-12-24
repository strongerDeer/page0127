import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

import { analyzeSpine } from '@/entities/book/api/analyzeSpine';

import type { DemoBookJson } from './toShelfBook';

/**
 * 샘플 책도 내 서재 책장과 같은 규칙(spinePresentation)을 따른다(HJ 12/24 A):
 * 칸이 사진보다 넓으면 책등 가장자리 색(binding)으로 채우고, 2배를 넘으면 사진 폭을 쓴다.
 * binding 없이 칸만 넓으면 기본색 #f6f4ef 흰 띠가 생긴다.
 */
it('샘플 책등은 사진보다 넓은 칸에 반드시 책등 색을 가진다', () => {
  const books: DemoBookJson[] = JSON.parse(
    readFileSync(
      join(process.cwd(), 'public/images/library-preview/demo-books.json'),
      'utf8'
    )
  );
  const gaps = books.flatMap((book) => {
    if (book.kind !== 'spine' || !book.art.startsWith('data:')) return [];
    const bytes = Buffer.from(book.art.split(',')[1], 'base64');
    const profile = analyzeSpine(new Uint8Array(bytes));
    if (!profile) return [];
    const ratio = book.w / (book.h * profile.aspect);
    const ok = ratio < 1.03 || (ratio <= 2 && book.binding);
    return ok ? [] : [`${book.title} ${ratio.toFixed(2)}`];
  });
  expect(gaps).toEqual([]);
});
