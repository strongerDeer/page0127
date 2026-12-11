'use client';

import dynamic from 'next/dynamic';

export const LazyRoomDecorCatalog = dynamic(
  () =>
    import('./RoomDecorCatalog').then(
      ({ RoomDecorCatalog }) => RoomDecorCatalog
    ),
  {
    loading: () => (
      <p role='status' className='px-5 py-4 text-sm text-text-subtle'>
        소품을 불러오는 중이에요.
      </p>
    ),
  }
);
