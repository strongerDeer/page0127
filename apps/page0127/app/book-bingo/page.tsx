import { buildShareMetadata } from '@/shared/lib/seo/shareMetadata';

import { getEdition } from '@/entities/reader-bingo/getEdition';

import { ReaderBingo } from '@/widgets/library/bingo/ReaderBingo';
import { StandaloneShell } from '@/widgets/StandaloneShell';

import type { Metadata } from 'next';

const description =
  '16칸 중 몇 개가 내 얘기일까요? 로그인 없이 뜨끔한 칸을 눌러 빙고를 완성해 보세요.';
const path = '/book-bingo';

export async function generateMetadata(): Promise<Metadata> {
  const title = (await getEdition()).title + ' | page0127.';
  return {
    title,
    description,
    alternates: { canonical: path },
    ...buildShareMetadata({ path, title, description }),
  };
}

export const dynamic = 'force-dynamic';
export default async function BookBingoPage() {
  const edition = await getEdition();
  return (
    <StandaloneShell
      title='독서인 빙고'
      titleHref={path}
      loginHref='/login?next=/book-bingo'
    >
      <ReaderBingo key={edition.version} {...edition} />
    </StandaloneShell>
  );
}
