import { createLucideIcon } from 'lucide-react';

export const BingoIcon = createLucideIcon('Bingo', [
  ['rect', { x: 2, y: 2, width: 20, height: 20, rx: 2, key: 'board' }],
  ['path', { d: 'M8.67 2v20M15.33 2v20M2 8.67h20M2 15.33h20', key: 'grid' }],
  [
    'path',
    {
      d: 'm4.3 4.3 2.1 2.1M11 11l2 2m4.6 4.6 2.1 2.1',
      key: 'line',
      strokeWidth: 1.6,
    },
  ],
]);
