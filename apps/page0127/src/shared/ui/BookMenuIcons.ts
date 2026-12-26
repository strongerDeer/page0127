import { createLucideIcon, type IconNode } from 'lucide-react';

// 메뉴마다 책의 판형과 책등은 같고 표지 안의 기호만 바뀐다.
const book: IconNode[number] = [
  'path',
  { key: 'book', d: 'M3 20V5a3 3 0 0 1 3-3h15v16H5a2 2 0 0 0 0 4h16M20 18v4' },
];

export const BookMessageIcon = createLucideIcon('BookMessage', [
  book,
  [
    'path',
    {
      key: 'chat',
      d: 'M8.5 5.5h7.5a1.5 1.5 0 0 1 1.5 1.5v4a1.5 1.5 0 0 1-1.5 1.5h-4l-3 2.3v-2.3h-.5A1.5 1.5 0 0 1 7 11V7a1.5 1.5 0 0 1 1.5-1.5Z',
      strokeWidth: 1.65,
    },
  ],
]);

export const MyShelfIcon = createLucideIcon('MyShelf', [
  book,
  ['circle', { key: 'head', cx: 12, cy: 7.6, r: 2.4, strokeWidth: 1.65 }],
  [
    'path',
    { key: 'shoulders', d: 'M7.5 14.5c0-3.6 9-3.6 9 0', strokeWidth: 1.65 },
  ],
]);

const transform = 'translate(12.3 10) scale(0.9) translate(-12.3 -10)';

// 책의 윤곽선은 메뉴와 같은 두께를 물려받고, 작은 ‘읽’의 받침은 획 사이를 띄운다.
export const OfficialShelfIcon = createLucideIcon('OfficialShelf', [
  book,
  [
    'circle',
    { key: 'ieung', cx: 10, cy: 7, r: 2.6, transform, strokeWidth: 1.65 },
  ],
  ['path', { key: 'i', d: 'M16.8 4.5v5', transform, strokeWidth: 1.65 }],
  [
    'path',
    { key: 'rieul', d: 'M7.6 11.6h4v2h-4v2h4', transform, strokeWidth: 1.35 },
  ],
  [
    'path',
    { key: 'giyeok', d: 'M14 11.6h3.2v4', transform, strokeWidth: 1.55 },
  ],
]);
