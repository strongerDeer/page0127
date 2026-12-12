import { assertAdmin } from '@/shared/lib/admin/assertAdmin';

import { StoryPreviewFrame } from './StoryPreviewFrame';

import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: '책 이야기 미리보기',
  robots: { index: false, follow: false },
};

export default async function AdminStoryPreviewPage() {
  await assertAdmin();
  return <StoryPreviewFrame />;
}
