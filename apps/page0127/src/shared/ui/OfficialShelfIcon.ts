import { createLucideIcon } from 'lucide-react';

// 16–20px에서도 글꼴과 무관하게 01 / 27이 보이도록 숫자를 직접 그린다.
export const OfficialShelfIcon = createLucideIcon('OfficialShelf', [
  ['rect', { x: 2, y: 1.5, width: 20, height: 21, rx: 3, key: 'cover' }],
  ['ellipse', { cx: 9, cy: 7.5, rx: 2.5, ry: 3, key: 'zero' }],
  ['path', { d: 'M14 6l2.5-1.5v6', key: 'one' }],
  ['path', { d: 'M6.5 15c.5-2.8 5.9-2.5 4.5.5L6.5 19.5h5', key: 'two' }],
  ['path', { d: 'M14 13.5h4.5l-3.5 6', key: 'seven' }],
]);
