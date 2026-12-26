import { createLucideIcon } from 'lucide-react';

const transform = 'translate(12.3 10) scale(0.9) translate(-12.3 -10)';

// 책의 윤곽선은 메뉴와 같은 두께를 물려받고, 작은 ‘읽’의 받침은 획 사이를 띄운다.
export const OfficialShelfIcon = createLucideIcon('OfficialShelf', [
  [
    'path',
    {
      key: 'book',
      d: 'M3 20V5a3 3 0 0 1 3-3h15v16H5a2 2 0 0 0 0 4h16M20 18v4',
    },
  ],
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
