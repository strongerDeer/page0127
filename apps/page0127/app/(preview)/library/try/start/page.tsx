'use client';

import { useEffect, useState } from 'react';

export default function StartRoomTrialPassPage() {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const pass = window.location.hash.slice(1);
    const check = async () => {
      if (!pass) {
        setFailed(true);
        return;
      }
      try {
        const response = await fetch('/api/library/try/pass', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ pass }),
        });
        if (response.ok) {
          window.location.replace('/library/try');
          return;
        }
      } catch {
        // A failed check must leave the trial closed.
      }
      setFailed(true);
    };
    void check();
  }, []);

  return (
    <main className='mx-auto max-w-lg p-6' role='status'>
      {failed
        ? '유효한 테스트 링크가 필요해요.'
        : '테스트 링크를 확인하고 있어요.'}
    </main>
  );
}
