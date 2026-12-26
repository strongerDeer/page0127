import { createLucideIcon } from 'lucide-react';

// 작은 탭에서도 책등과 말풍선 꼬리가 겹치지 않도록 윤곽을 나눈다.
export const BookMessageIcon = createLucideIcon('BookMessage', [
  [
    'path',
    { d: 'M18 14v4H5a2 2 0 0 0 0 4h13v-4M3 20V4a2 2 0 0 1 2-2h4', key: 'book' },
  ],
  [
    'path',
    {
      d: 'M13 2h7a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-4l-4 3v-3a2 2 0 0 1-1-2V4a2 2 0 0 1 2-2Z',
      key: 'chat',
    },
  ],
]);
