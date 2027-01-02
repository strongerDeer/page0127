'use client';

import dynamic from 'next/dynamic';

export const ReadingTrendsPreview = dynamic(() =>
  import('./ReadingTrends2026').then((module) => module.ReadingTrends2026)
);
