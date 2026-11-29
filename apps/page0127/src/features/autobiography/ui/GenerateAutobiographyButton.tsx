'use client';

import { useState } from 'react';

import { useRouter } from 'next/navigation';

import { Button } from '@repo/ui';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';

import { toastApiError } from '@/shared/api/demoReadOnly';
import {
  type AnalysisProgress,
  postAnalysisStream,
} from '@/shared/api/postAnalysisStream';
import {
  type AnalysisLoadingStep,
  AnalysisShelfLoading,
} from '@/shared/ui/AnalysisShelfLoading';

/** 진행률 → 문구. AI 가 쓰는 순서(제목 → 여는 글 → 장들 → 작가 → 맺음 → 저장)와 맞춘다 */
const STEPS: readonly AnalysisLoadingStep[] = [
  { from: 0, text: '완독한 책을 읽은 순서대로 꺼내고 있어요' },
  { from: 0.08, text: '첫 장을 쓰고 있어요' },
  { from: 0.45, text: '다음 장으로 넘어가고 있어요' },
  { from: 0.78, text: '되풀이해 읽은 작가를 정리하고 있어요' },
  { from: 0.85, text: '자서전을 묶고 있어요' },
];

/** 책등 높이(%) — 해마다 한 칸씩 켜지는 느낌으로 넓게 */
const SHELF = [62, 84, 70, 90, 58, 76, 88, 66, 80, 72, 92, 60, 78, 86];
const LIT = new Set([0, 3, 6, 10, 13]);

type GenerateAutobiographyButtonProps = {
  /** 이미 자서전이 있으면 '다시 쓰기' */
  hasExisting: boolean;
};

/**
 * 독서 자서전 쓰기 버튼 — 누르면 서버가 보내는 진행 줄을 읽으며 책장 로딩을 보여 주고,
 * 끝나면 router.refresh() 로 서버 컴포넌트(page.tsx)가 새 자서전을 다시 읽게 한다.
 */
export const GenerateAutobiographyButton = ({
  hasExisting,
}: GenerateAutobiographyButtonProps) => {
  const router = useRouter();
  const [progress, setProgress] = useState<AnalysisProgress | null>(null);
  const [isRunning, setIsRunning] = useState(false);

  const run = async () => {
    setIsRunning(true);
    setProgress(null);
    try {
      await postAnalysisStream(
        '/autobiography/generate',
        undefined,
        setProgress
      );
      toast.success('독서 자서전이 나왔어요!');
      router.refresh();
    } catch (error) {
      toastApiError(error, '자서전을 쓰다가 오류가 났어요.');
    } finally {
      setIsRunning(false);
    }
  };

  return (
    <>
      <Button
        onClick={run}
        disabled={isRunning}
        variant={hasExisting ? 'outline' : 'default'}
      >
        {isRunning && <Loader2 className='h-4 w-4 animate-spin' />}
        {isRunning ? '쓰는 중…' : hasExisting ? '다시 쓰기' : '자서전 쓰기'}
      </Button>
      {isRunning && (
        // 취향 분석과 같은 덮개 — 쓰는 동안 다른 버튼을 못 누르게
        <div className='fixed inset-0 z-50 flex items-center justify-center bg-background/80 px-4 backdrop-blur-sm'>
          <div className='w-full max-w-md'>
            <AnalysisShelfLoading
              title='읽은 책으로 자서전을 쓰고 있어요'
              shelves={[{ key: 'me', heights: SHELF }]}
              litIndexes={LIT}
              steps={STEPS}
              progress={progress?.progress ?? 0}
              note='글이 길어서 1~2분 걸려요. 화면을 벗어나지 말고 기다려 주세요.'
            />
          </div>
        </div>
      )}
    </>
  );
};
