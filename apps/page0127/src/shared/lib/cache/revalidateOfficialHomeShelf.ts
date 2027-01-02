import { revalidatePath, revalidateTag } from 'next/cache';

import { OFFICIAL_HOME_SHELF_CACHE_TAG } from './cacheTags';
import { PUBLIC_HOME_RENDER_PAGE } from './publicRenderPaths';

/** 공개 상태가 바뀐 뒤에는 지난 공개 데이터를 내려보내지 않는다. */
export const revalidateOfficialHomeShelf = () => {
  revalidateTag(OFFICIAL_HOME_SHELF_CACHE_TAG, { expire: 0 });
  revalidatePath(PUBLIC_HOME_RENDER_PAGE, 'page');
};
