import * as claude from './claude';
import * as openai from './openai';
import { isReadingGptEnabled } from './readingRollout';

import 'server-only';

export async function analyzeReading<T>(
  feature: 'taste' | 'compatibility',
  email: string | undefined,
  input: Pick<
    Parameters<typeof claude.streamClaudeJson>[0],
    'system' | 'prompt' | 'schema' | 'onText'
  >
) {
  if (isReadingGptEnabled(feature, email)) {
    const result = await openai.requestReadingJson<T>({
      ...input,
      model: 'gpt-6.2-sol',
    });
    return {
      ...result,
      costInCents: openai.calculateAiCostCents(result.usage),
    };
  }
  const result = await claude.streamClaudeJson<T>(input);
  return { ...result, costInCents: claude.calculateAiCostCents(result.usage) };
}

export function isReadingRefusal(error: unknown) {
  return (
    (error instanceof openai.AiIncompleteError ||
      error instanceof claude.AiIncompleteError) &&
    error.reason === 'refusal'
  );
}
