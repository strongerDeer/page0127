import { createHash } from 'crypto';

import { getDemoOwnerClient } from '@/shared/lib/demo/demoOwnerClient';

import { getPublicReadingBooks } from '@/entities/book/api/getPublicReadingBooks';
import { getPublicProfileByUsername } from '@/entities/profile/api/getPublicProfileByUsername';

import { getReaderShareData } from './getReaderShareData';

import 'server-only';

export type LibraryStoryInput = {
  data: NonNullable<Awaited<ReturnType<typeof getReaderShareData>>>;
  /** 완독 책이 0권일 때만 채운다 — 대신 읽는 중 표지를 세운다 */
  readingBooks: Awaited<ReturnType<typeof getPublicReadingBooks>>;
  /** 체험 계정 본인 세션 — 있으면 그림을 공개 캐시에 올리면 안 된다(demoOwnerClient 주석) */
  demoClient: Awaited<ReturnType<typeof getDemoOwnerClient>>;
};

/**
 * 서재 스토리 이미지에 들어갈 데이터를 모은다 — 없는 서재면 null.
 * 그림 라우트(story-image)와 버전 라우트(story-image/version)가 **같은 함수**를 써야
 * "버전이 같으면 그림도 같다"가 지켜진다.
 */
export const loadLibraryStoryInput = async (
  username: string
): Promise<LibraryStoryInput | null> => {
  const owner = await getPublicProfileByUsername(username);
  // 체험 계정 본인만 자기 세션으로 조회한다(체험 책은 RLS 로 본인에게만 보인다)
  const demoClient = await getDemoOwnerClient(owner?.id);
  const data = await getReaderShareData(username, demoClient ?? undefined);
  if (!data) return null;

  const readingBooks =
    data.books.length === 0
      ? await getPublicReadingBooks(data.userId, demoClient ?? undefined)
      : [];

  return { data, readingBooks, demoClient };
};

/**
 * 그림의 버전 — 그림에 들어가는 데이터 + 배포가 같으면 같은 값.
 *
 * 왜: 서재 이미지는 처음 그릴 때 9~10초 걸린다(2026-12-07 운영 실측, 캐시 HIT 는 0.01초).
 * 주소에 버전을 붙이면 서재가 바뀔 때만 주소가 바뀌므로, 같은 주소의 그림은 CDN 에
 * 오래 둬도 틀릴 일이 없다. 배포(디자인 변경)도 섞어서 새 배포 뒤엔 새로 그린다.
 */
export const toLibraryStoryVersion = ({
  data,
  readingBooks,
}: Pick<LibraryStoryInput, 'data' | 'readingBooks'>): string => {
  const deploy =
    process.env.VERCEL_DEPLOYMENT_ID ?? process.env.VERCEL_GIT_COMMIT_SHA ?? '';
  return createHash('sha1')
    .update(JSON.stringify({ data, readingBooks, deploy }))
    .digest('hex')
    .slice(0, 16);
};
