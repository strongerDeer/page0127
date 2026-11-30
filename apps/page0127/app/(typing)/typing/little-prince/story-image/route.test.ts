import { describe, expect, it, vi } from 'vitest';

// 그리기는 next/og 몫이라 여기선 "무엇을 받고 무엇을 막는지"만 본다
vi.mock('@/shared/lib/og/render', () => ({
  renderOg: () => new Response('png', { status: 200 }),
}));

// 타수 랭킹 — 1위 520타(2장 1쪽), 2위 490타(명문장 여우의 비밀)
const rpc = vi.fn(async () => ({
  data: [
    { value: 520, page_key: '2-0' },
    { value: 490, page_key: 'f:fox-secret' },
  ],
  error: null,
}));
vi.mock('@/shared/config/supabase/admin', () => ({
  createAdminClient: () => ({ rpc }),
}));

const { GET } = await import('./route');

/** 응답 상태 — 그림 응답은 Promise 일 수 있어 await 로 푼다 */
const statusOf = async (query: string) =>
  (
    await GET(
      new Request(`http://localhost/typing/little-prince/story-image?${query}`)
    )
  ).status;

describe('필사 결과 스토리 이미지 주소', async () => {
  it('있는 쪽 + 범위 안 숫자면 그린다', async () => {
    expect(await statusOf('k=2-0&cpm=512&acc=98&t=151')).toBe(200);
    expect(await statusOf('k=f%3Afox-secret&cpm=490&acc=100&t=42')).toBe(200);
  });

  it('없는 쪽 열쇠는 404 — 원문 글자는 주소로 받지 않는다', async () => {
    expect(await statusOf('k=99-0&cpm=512&acc=98&t=151')).toBe(404);
    expect(await statusOf('cpm=512&acc=98&t=151')).toBe(404);
  });

  it('범위 밖·숫자 아닌 값은 400', async () => {
    expect(await statusOf('k=2-0&cpm=0&acc=98&t=151')).toBe(400);
    expect(await statusOf('k=2-0&cpm=1501&acc=98&t=151')).toBe(400);
    expect(await statusOf('k=2-0&cpm=512&acc=101&t=151')).toBe(400);
    expect(await statusOf('k=2-0&cpm=512&acc=98&t=0')).toBe(400);
    expect(await statusOf('k=2-0&cpm=1e3&acc=98&t=151')).toBe(400);
    expect(await statusOf('k=2-0&cpm=&acc=98&t=151')).toBe(400);
    expect(await statusOf('k=2-0&cpm=512.5&acc=98&t=151')).toBe(400);
  });

  it('j=1 일 때만 랭킹을 읽고, 순위 그림은 캐시를 짧게', async () => {
    rpc.mockClear();
    const plain = await GET(
      new Request(
        'http://localhost/typing/little-prince/story-image?k=2-0&cpm=520&acc=98&t=60'
      )
    );
    expect(rpc).not.toHaveBeenCalled();
    expect(plain.status).toBe(200);

    expect(await statusOf('k=2-0&cpm=520&acc=98&t=60&j=1')).toBe(200);
    expect(rpc).toHaveBeenCalledOnce();
  });
});
