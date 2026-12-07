/**
 * 공유 이미지를 시트를 열기 **전에** 미리 받아 둔다.
 *
 * 왜: 서재 스토리 이미지는 서버가 처음 그릴 때 9~10초 걸린다(2026-12-07 운영 실측,
 * CDN 캐시에 있으면 0.01초). 지금까지는 시트를 연 순간 그리기 시작해서 그 10초를
 * 사용자가 고스란히 기다렸다. 화면이 한가할 때 미리 요청해 두면, 시트를 열 땐
 * 이미 받았거나 받는 중이라 기다림이 줄어든다.
 *
 * 받는 중인 요청을 Map 에 두는 이유: 미리 받기가 아직 안 끝났을 때 시트를 열면
 * 같은 요청을 한 번 더 보내지 않고 **그 요청을 이어받는다**(서버가 두 번 그리지 않게).
 */
const warmed = new Map<string, Promise<Blob>>();

export type ShareImageSource = {
  /** 그림 경로 (같은 origin) */
  imagePath: string;
  /**
   * 있으면 먼저 여기서 { v } 를 받아 imagePath?v= 로 부른다.
   * 데이터가 바뀔 때만 주소가 바뀌어 CDN 캐시를 오래 쓸 수 있다(서재 story-image/version).
   */
  versionPath?: string;
};

/** versionPath 가 있으면 ?v= 를 붙인 주소. 버전을 못 받으면 그냥 imagePath(1시간 캐시)로 */
export const resolveShareImageUrl = async (
  { imagePath, versionPath }: ShareImageSource,
  signal?: AbortSignal
): Promise<string> => {
  if (!versionPath) return imagePath;
  try {
    const res = await fetch(versionPath, { signal, cache: 'no-store' });
    const body: unknown = res.ok ? await res.json() : null;
    const v =
      body && typeof body === 'object' && 'v' in body ? body.v : undefined;
    if (typeof v !== 'string' || !v) return imagePath;
    const separator = imagePath.includes('?') ? '&' : '?';
    return `${imagePath}${separator}v=${encodeURIComponent(v)}`;
  } catch (error) {
    if (signal?.aborted) throw error;
    return imagePath;
  }
};

export const fetchShareImage = async (
  source: ShareImageSource,
  signal?: AbortSignal
): Promise<Blob> => {
  const url = await resolveShareImageUrl(source, signal);
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(String(res.status));
  return res.blob();
};

/** 미리 받기를 시작한다. 이미 받는 중이거나 받아 둔 것이 있으면 아무것도 하지 않는다. */
export const warmShareImage = (source: ShareImageSource): void => {
  const key = source.imagePath;
  if (warmed.has(key)) return;
  const request = fetchShareImage(source);
  warmed.set(key, request);
  // 실패한 미리 받기는 버린다 — 시트가 열릴 때 새로 받는다
  request.catch(() => {
    if (warmed.get(key) === request) warmed.delete(key);
  });
};

/**
 * 미리 받아 둔(또는 받는 중인) 이미지를 **한 번만** 꺼내 준다. 없으면 null.
 * 꺼낸 뒤엔 지운다 — 다음에 시트를 다시 열면 새로 받는다(그사이 서재가 바뀌었을 수 있다).
 */
export const takeWarmedShareImage = (
  imagePath: string
): Promise<Blob> | null => {
  const request = warmed.get(imagePath) ?? null;
  warmed.delete(imagePath);
  return request;
};
