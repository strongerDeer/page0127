import 'server-only';

export class OpenAIRequestError extends Error {
  constructor(readonly status: number) {
    super('OpenAI request failed (' + status + ')');
  }
}
export class AiIncompleteError extends Error {
  constructor(
    readonly reason: 'refusal' | 'max_tokens' | 'empty' | 'invalid_json'
  ) {
    super('Incomplete AI response (' + reason + ')');
  }
}

type Model = 'gpt-6.2-sol' | 'gpt-6-luna';
type Usage = {
  input_tokens: number;
  output_tokens: number;
  input_tokens_details?: {
    cached_tokens?: number;
    cache_write_tokens?: number;
    cache_write_tokens_details?: { ttl_12h_tokens?: number };
  };
};

// USD per million tokens, short context. Cache writes are part of input_tokens.
export function costInCents(usage: Usage, model: Model) {
  const details = usage.input_tokens_details;
  const cached = details?.cached_tokens ?? 0;
  const writes = details?.cache_write_tokens ?? 0;
  const longWrites = details?.cache_write_tokens_details?.ttl_12h_tokens ?? 0;
  const normal = usage.input_tokens - cached - writes;
  const weighted =
    normal +
    cached * 0.05 +
    (writes - longWrites) * 1.25 +
    longWrites * 2.5 +
    usage.output_tokens * 5;
  return (weighted * (model === 'gpt-6.2-sol' ? 2 : 0.1)) / 10000;
}
export const calculateAiCostCents = (usage: Usage) =>
  Math.ceil(costInCents(usage, 'gpt-6.2-sol'));

async function post(
  path: 'responses' | 'embeddings',
  body: object,
  signal: AbortSignal
) {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new OpenAIRequestError(401);
  const response = await fetch('https://api.openai.com/v1/' + path, {
    method: 'POST',
    redirect: 'error',
    cache: 'no-store',
    signal,
    headers: {
      Authorization: 'Bearer ' + key,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new OpenAIRequestError(response.status);
  return response;
}

type Result = {
  status: string;
  model: string;
  incomplete_details?: { reason: string };
  usage: Usage;
  output: { type: string; content?: { type: string; text?: string }[] }[];
};

// Only final response.completed is authoritative. Never parse a partial stream as a result.
async function readStream(
  response: Response,
  onText: (value: string) => void
): Promise<Result> {
  if (!response.body) throw new AiIncompleteError('empty');
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let pending = '';
  let snapshot = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      pending += value ?? '';
      const events = pending.split(/\r?\n\r?\n/);
      pending = done ? '' : (events.pop() ?? '');
      for (const block of events) {
        const data = block
          .split(/\r?\n/)
          .filter((line) => line.startsWith('data:'))
          .map((line) => line.slice(5).trimStart())
          .join('\n');
        if (!data || data === '[DONE]') continue;
        let event;
        try {
          event = JSON.parse(data);
        } catch {
          throw new AiIncompleteError('invalid_json');
        }
        switch (event.type) {
          case 'response.output_text.delta':
            snapshot += event.delta;
            onText(snapshot);
            break;
          case 'response.completed':
          case 'response.incomplete':
            return event.response;
          case 'error':
          case 'response.failed':
            throw new AiIncompleteError('empty');
        }
      }
      if (done) throw new AiIncompleteError('empty');
    }
  } finally {
    await reader.cancel().catch(() => undefined);
  }
}

export async function requestReadingJson<T>({
  system,
  prompt,
  schema,
  model,
  onText,
  signal = AbortSignal.timeout(52000),
}: {
  model: Model;
  system: string;
  prompt: string;
  schema: Record<string, unknown>;
  onText?: (snapshot: string) => void;
  signal?: AbortSignal;
}) {
  const analysis = model === 'gpt-6.2-sol';
  const response = await post(
    'responses',
    {
      model,
      instructions: system,
      input: prompt,
      store: false,
      stream: !!onText,
      max_output_tokens: analysis ? 8000 : 320,
      reasoning: { effort: analysis ? 'low' : 'none' },
      text: {
        format: {
          type: 'json_schema',
          name: 'reading_result',
          strict: true,
          schema,
        },
      },
    },
    signal
  );
  const result: Result = onText
    ? await readStream(response, onText)
    : await response.json();
  if (result.status !== 'completed')
    throw new AiIncompleteError(
      result.incomplete_details?.reason === 'max_output_tokens'
        ? 'max_tokens'
        : 'empty'
    );
  const content = result.output.flatMap((item) =>
    item.type === 'message' ? (item.content ?? []) : []
  );
  if (content.some((c) => c.type === 'refusal'))
    throw new AiIncompleteError('refusal');
  const raw = content
    .filter((c) => c.type === 'output_text')
    .map((c) => c.text)
    .join('');
  if (
    !raw ||
    !Number.isFinite(result.usage?.input_tokens) ||
    !Number.isFinite(result.usage?.output_tokens)
  )
    throw new AiIncompleteError('empty');
  let data: T;
  try {
    data = JSON.parse(raw) as T;
  } catch {
    throw new AiIncompleteError('invalid_json');
  }
  return {
    data,
    usage: result.usage,
    model: result.model,
    cents: costInCents(result.usage, model),
  };
}

export const EMBEDDING_DIMENSIONS = 256;
export async function embedQuotes(input: string[], signal: AbortSignal) {
  const response = await post(
    'embeddings',
    {
      model: 'text-embedding-3-small',
      input,
      dimensions: EMBEDDING_DIMENSIONS,
      encoding_format: 'float',
    },
    signal
  );
  const result: {
    data: { index: number; embedding: number[] }[];
    usage: { total_tokens: number };
  } = await response.json();
  const rows = result.data.sort((a, b) => a.index - b.index);
  if (
    rows.length !== input.length ||
    rows.some(
      (row, i) =>
        row.index !== i ||
        row.embedding.length !== EMBEDDING_DIMENSIONS ||
        !row.embedding.every(Number.isFinite)
    ) ||
    !Number.isFinite(result.usage.total_tokens)
  )
    throw new AiIncompleteError('empty');
  return {
    vectors: rows.map((row) => row.embedding),
    cents: (result.usage.total_tokens * 0.02) / 10000,
  };
}
