import { useId, useState } from 'react';

import { Button, Input, Label } from '@repo/ui';
import { BookCheck } from 'lucide-react';

import { ONE_LINE_REVIEW_MAX_LENGTH } from '@/entities/book';
import {
  QUICK_RATING_CHOICES,
  StarRatingInput,
} from '@/entities/book/ui/StarRatingInput';

import type { ShelfBookDetail } from '../model/shelfLayout';
import type { BookCompletionNotes, BookRating } from '@/entities/book';

export const DeskBookCompletionForm = ({
  detail,
  busy,
  error,
  onSubmit,
}: {
  detail: ShelfBookDetail;
  busy: boolean;
  error: string;
  onSubmit: (notes: BookCompletionNotes) => void;
}) => {
  const reviewId = useId();
  const initialRating =
    QUICK_RATING_CHOICES.find((score) => score === detail.rating) ?? null;
  const initialReview = detail.review?.trim() ?? '';
  const [rating, setRating] = useState<BookRating | null>(initialRating);
  const [review, setReview] = useState(initialReview);

  return (
    <form
      className='mt-3 space-y-3 border-t border-line pt-3'
      onSubmit={(event) => {
        event.preventDefault();
        if (busy) return;
        const trimmedReview = review.trim();
        onSubmit({
          rating: rating === initialRating ? undefined : (rating ?? 0),
          one_line_review:
            trimmedReview === initialReview ? undefined : trimmedReview,
        });
      }}
    >
      <fieldset disabled={busy} className='min-w-0 space-y-3'>
        <div>
          <p className='mb-1 text-sm font-medium'>
            별점 <span className='font-normal text-text-subtle'>(선택)</span>
          </p>
          <StarRatingInput
            value={rating}
            onChange={setRating}
            label='별점 (선택)'
          />
        </div>
        <div className='space-y-1.5'>
          <Label htmlFor={reviewId}>
            한 줄 평{' '}
            <span className='font-normal text-text-subtle'>(선택)</span>
          </Label>
          <Input
            id={reviewId}
            value={review}
            onChange={(event) => setReview(event.target.value)}
            placeholder='책을 덮고 남은 생각'
            maxLength={ONE_LINE_REVIEW_MAX_LENGTH}
          />
        </div>
      </fieldset>
      {error && (
        <p className='text-xs text-destructive' role='alert'>
          {error}
        </p>
      )}
      <Button type='submit' disabled={busy} className='w-full'>
        <BookCheck aria-hidden='true' />
        {busy ? '저장 중…' : '오늘 완독으로 기록'}
      </Button>
    </form>
  );
};
