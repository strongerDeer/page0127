import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  calculateAiCostCents,
  costInCents,
  embedQuotes,
  requestReadingJson,
} from './openai';

vi.mock('server-only', () => ({}));
const send = vi.fn();
beforeEach(() => {
  vi.stubGlobal('fetch', send);
  vi.stubEnv('OPENAI_API_KEY', 'test');
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  send.mockReset();
});

const usage = {
  input_tokens: 22752,
  output_tokens: 2225,
  input_tokens_details: { cache_write_tokens: 22689 },
};
const settings = {
  system: 'instructions',
  prompt: '한글',
  model: 'gpt-6.2-sol' as const,
  schema: { type: 'object' },
};
const event = (e: object) =>
  'event: test\r\ndata: ' + JSON.stringify(e) + '\r\n\r\n';
const response = {
  status: 'completed',
  usage,
  model: settings.model,
  output: [
    {
      type: 'message',
      content: [{ type: 'output_text', text: '{"score":82}' }],
    },
  ],
};
describe('OpenAI 독서 분석', () => {
  it('한글 중간에서 나뉜 스트림을 이어 진행률을 전달하고 최종 JSON만 쓴다', async () => {
    const onText = vi.fn();
    const bytes = new TextEncoder().encode(
      event({ type: 'response.output_text.delta', delta: '문장' }) +
        event({ type: 'response.completed', response })
    );
    send.mockResolvedValue(
      new Response(
        new ReadableStream({
          start(c) {
            for (const byte of bytes) c.enqueue(Uint8Array.of(byte));
            c.close();
          },
        })
      )
    );
    const r = await requestReadingJson({ ...settings, onText });
    expect(JSON.parse(send.mock.calls[0][1].body)).toMatchObject({
      instructions: settings.system,
      input: settings.prompt,
      model: settings.model,
      stream: true,
      store: false,
      text: { format: { strict: true, schema: settings.schema } },
    });
    expect(r.data).toEqual({ score: 82 });
    expect(r.usage).toEqual(usage);
    expect(onText).toHaveBeenCalledWith('문장');
  });
  it('중단된 응답은 저장하지 않는다', async () => {
    send.mockResolvedValue(
      new Response(event({ type: 'response.output_text.delta', delta: '{}' }))
    );
    await expect(
      requestReadingJson({ ...settings, onText: vi.fn() })
    ).rejects.toMatchObject({ reason: 'empty' });
  });
  it('거절은 일반 문장으로 노출하지 않는다', async () => {
    send.mockResolvedValue(
      Response.json({
        ...response,
        output: [{ type: 'message', content: [{ type: 'refusal' }] }],
      })
    );
    await expect(requestReadingJson(settings)).rejects.toMatchObject({
      reason: 'refusal',
    });
  });
  it('캐시 쓰기 토큰을 입력에 중복 합산하지 않고 센트로 올린다', () => {
    expect(calculateAiCostCents(usage)).toBe(8);
    expect(costInCents(usage, settings.model)).toBeCloseTo(7.90985);
    expect(
      costInCents({ input_tokens: 500, output_tokens: 80 }, 'gpt-6-luna')
    ).toBeCloseTo(0.009);
  });
  it('임베딩 응답 순서를 복원하고 잘못된 차원은 거절한다', async () => {
    const data = [1, 0].map((index) => ({
      index,
      embedding: Array(256).fill(index),
    }));
    const call = () => embedQuotes(['a', 'b'], new AbortController().signal);
    send.mockResolvedValueOnce(
      Response.json({ data, usage: { total_tokens: 4 } })
    );
    expect((await call()).vectors[0][0]).toBe(0);
    send.mockResolvedValueOnce(
      Response.json({ data: [data[0]], usage: { total_tokens: 4 } })
    );
    await expect(call()).rejects.toMatchObject({ reason: 'empty' });
  });
});
