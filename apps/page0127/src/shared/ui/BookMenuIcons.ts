import { createLucideIcon, type IconNode } from 'lucide-react';

// 표지 오른쪽에 걸친 기호 뒤로 선이 비치지 않도록 해당 구간만 비운다.
const book = (overlap = false): IconNode[number] => [
  'path',
  {
    key: 'book',
    d: `M3 20V5a3 3 0 0 1 3-3${overlap ? 'h5.5M21 15.5V18' : 'h15v16'}H5a2 2 0 0 0 0 4h16M20 18v4`,
    ...(overlap ? { transform: 'translate(-1 0)' } : {}),
  },
];

export const BookMessageIcon = createLucideIcon('BookMessage', [
  book(true),
  [
    'path',
    {
      key: 'chat',
      transform: 'translate(4.25 -1.35) scale(1.04)',
      d: 'M8.5 5.5h7.5a1.5 1.5 0 0 1 1.5 1.5v4a1.5 1.5 0 0 1-1.5 1.5h-4l-3 2.3v-2.3h-.5A1.5 1.5 0 0 1 7 11V7a1.5 1.5 0 0 1 1.5-1.5Z',
      strokeWidth: 1.6,
    },
  ],
]);

export const MyShelfIcon = createLucideIcon('MyShelf', [
  book(true),
  ['circle', { key: 'head', cx: 17, cy: 5.6, r: 3.1, strokeWidth: 1.65 }],
  [
    'path',
    {
      key: 'shoulders',
      d: 'M11.2 13.2c0-4.5 11.6-4.5 11.6 0',
      strokeWidth: 1.65,
    },
  ],
]);

const transform = 'translate(12.3 10) scale(0.9) translate(-12.3 -10)';

// 책의 윤곽선은 메뉴와 같은 두께를 물려받고, 작은 ‘읽’의 받침은 획 사이를 띄운다.
export const OfficialShelfIcon = createLucideIcon('OfficialShelf', [
  book(),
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

export const GrowingShelfIcon = createLucideIcon('GrowingShelf', [
  book(true),
  [
    'path',
    {
      key: 'sprout',
      strokeWidth: 1.65,
      d: 'M16 14v-4C16 6 18 3 22 3c0 4-2 6-6 6M16 12c0-4-2-6-6-6 0 4 2 6 6 6Z',
    },
  ],
]);
