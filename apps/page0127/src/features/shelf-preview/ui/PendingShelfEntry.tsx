'use client';

import { type ComponentType, useEffect, useState } from 'react';

import { toast } from 'sonner';

import { clearLoginStart } from '@/shared/lib/auth/loginStart';

import { readPendingShelf } from '../model/pendingShelf';

// 보관분이 있을 때만 저장 로직과 확인창을 받는다.
// 실제 담기 직전에 Claimer가 다시 읽고 동의를 확인하며, 그 전에는 보관분을 지우지 않는다.
export const PendingShelfEntry = () => {
  const [Claimer, setClaimer] = useState<ComponentType | null>(null);
  useEffect(() => {
    if (!readPendingShelf()) {
      clearLoginStart();
      return;
    }
    let disposed = false;
    void import('./PendingShelfClaimer').then(
      ({ PendingShelfClaimer }) => {
        if (!disposed) setClaimer(() => PendingShelfClaimer);
      },
      () => {
        if (!disposed)
          toast.error('담아둔 책을 불러오지 못했어요. 새로고침해 주세요.');
      }
    );
    return () => {
      disposed = true;
    };
  }, []);
  return Claimer ? <Claimer /> : null;
};
