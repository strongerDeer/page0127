'use client';

import { useTransition } from 'react';

import { useRouter } from 'next/navigation';

import { toast } from 'sonner';

import { trackEvent } from '@/shared/lib/analytics/trackEvent';
import { markLibraryChanged } from '@/shared/lib/libraryRevision';

import { addQuotesAction } from '../api/quoteActions';
import { QUOTE_BATCH_MAX, type QuoteDraftInput } from '../model/quoteDrafts';
import { QuotePasteEditor } from './QuotePasteEditor';

type QuotePasteFormProps = {
  isbn: string;
  onDone: () => void;
};

export const QuotePasteForm = ({ isbn, onDone }: QuotePasteFormProps) => {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const handleSave = (drafts: QuoteDraftInput[]) =>
    startTransition(async () => {
      const result = await addQuotesAction(isbn, drafts);
      if (!result.ok) {
        toast.error(result.message);
        return;
      }

      const count = result.saved ?? drafts.length;
      trackEvent('quote_save', { edit: false, from: 'paste', count });
      toast.success(`문장 ${count}개를 간직했어요.`);
      onDone();
      markLibraryChanged();
      router.refresh();
    });

  return (
    <QuotePasteEditor
      onCancel={onDone}
      onConfirm={handleSave}
      maxQuotes={QUOTE_BATCH_MAX}
      confirmAction='간직하기'
      pending={pending}
    />
  );
};
