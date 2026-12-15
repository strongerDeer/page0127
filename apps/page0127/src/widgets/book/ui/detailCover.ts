import { preload } from 'react-dom';

import { getImageProps } from 'next/image';

import { toCoverImageProps } from '@repo/ui';

import { toCoverSource } from '@/entities/book/model/coverSource';

export const DETAIL_COVER_SIZES = '200px';

// 조회 권한을 확인한 뒤에만 호출한다. 실제 표지와 후보·폭이 같아야
// 브라우저가 통계 조회 중에 받은 파일을 그대로 쓸 수 있다.
export const preloadDetailCover = (
  book: Parameters<typeof toCoverSource>[0]
) => {
  const { src } = toCoverSource(book);
  if (!src || /^(data|blob):/.test(src)) return;
  const { props } = getImageProps({
    ...toCoverImageProps(src, 'large'),
    width: 400,
    height: 580,
    sizes: DETAIL_COVER_SIZES,
    alt: '',
    priority: true,
    fetchPriority: 'high',
  });
  preload(props.src, {
    as: 'image',
    imageSrcSet: props.srcSet,
    imageSizes: props.sizes,
    fetchPriority: 'high',
  });
};
