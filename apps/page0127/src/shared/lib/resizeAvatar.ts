/**
 * 프로필 사진을 업로드 전에 줄인다. **브라우저 전용**(canvas 를 쓴다).
 *
 * 왜 필요한가:
 * 프로필 사진은 화면에서 가장 크게 나올 때가 96px 다(레티나 2배로 쳐도 192px).
 * 그런데 지금까지는 사용자가 고른 원본이 최대 4MB 그대로 저장됐다. 예전에는
 * Vercel 이미지 최적화가 이걸 가려 줬지만, 2026-08-25 부터 프로필 사진도
 * 최적화를 태우지 않기로 했다(한도가 소진되면 사진이 아예 안 보인다).
 * 그래서 **원본 크기를 줄이는 일이 업로드 시점으로 옮겨왔다.**
 *
 * 한 번 줄여서 저장하면 그 뒤로는 볼 때마다 이득이다 — 변환 한도도, 사용자
 * 데이터도 쓰지 않는다.
 */

/** 저장할 프로필 사진의 최대 변 길이(px). 화면 최대 96px 의 5배 이상 여유. */
export const AVATAR_MAX_EDGE = 512;

/** 변환 품질. 사진에서 눈에 띄는 손실 없이 용량이 크게 준다. */
const AVATAR_QUALITY = 0.85;

/** 이미 이 정도면 줄여서 얻는 게 없다 — 다시 인코딩하는 손해만 남는다. */
const SKIP_RESIZE_BYTES = 300 * 1024;

/**
 * 비율을 유지한 채 최대 변이 `maxEdge` 를 넘지 않는 크기를 구한다.
 *
 * 원본이 이미 작으면 **키우지 않는다** — 없는 화질이 생기지는 않고 용량만 는다.
 */
export const calcResizedSize = (
  width: number,
  height: number,
  maxEdge: number = AVATAR_MAX_EDGE
): { width: number; height: number } => {
  const longestEdge = Math.max(width, height);

  if (longestEdge <= maxEdge) return { width, height };

  const ratio = maxEdge / longestEdge;

  // 반올림 뒤 0 이 되지 않게 최소 1px 을 보장한다(극단적인 가로/세로 비율).
  return {
    width: Math.max(1, Math.round(width * ratio)),
    height: Math.max(1, Math.round(height * ratio)),
  };
};

/**
 * 줄일 필요가 없는 파일인지 판정한다.
 *
 * GIF 를 건너뛰는 이유: canvas 로 다시 그리면 **첫 프레임만 남는다.** 움직이는
 * 프로필 사진을 올린 사람에게는 그게 "줄었다"가 아니라 "망가졌다"이다.
 */
export const shouldSkipResize = (
  file: File,
  skipBelowBytes: number = SKIP_RESIZE_BYTES
): boolean => file.type === 'image/gif' || file.size <= skipBelowBytes;

/**
 * 줄인 결과 대신 원본을 그대로 쓸지 판정한다.
 *
 * 원본이 **이미 원하는 형식**이고 줄인 결과가 더 크면 원본이 낫다(작고 잘 압축된 그림).
 * 형식이 다르면 크기와 상관없이 변환 결과를 쓴다 — 형식이 요구사항이기 때문이다.
 * 2026-12-07: 작은 WebP 프로필 사진은 JPEG 로 바꾸면 오히려 커서 원본 WebP 가 그대로
 * 저장됐고, 공유 이미지(satori)가 WebP 를 못 그려 사진 대신 이니셜이 나왔다.
 */
export const shouldKeepOriginal = (
  original: { size: number; type: string },
  converted: { size: number },
  type: string
): boolean => original.type === type && converted.size >= original.size;

const loadImage = (file: File): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const image = new Image();

    image.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('이미지를 읽지 못했어요.'));
    };

    image.src = objectUrl;
  });

type OutputType = 'image/webp' | 'image/jpeg';

const toBlob = (
  canvas: HTMLCanvasElement,
  type: OutputType
): Promise<Blob | null> =>
  new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), type, AVATAR_QUALITY);
  });

/**
 * 프로필 사진을 최대 512px WebP 로 줄인다. 직접 등록 책 표지도 같은 방식으로
 * 줄이므로 최대 변·파일 이름만 옵션으로 바꿀 수 있다(uploadManualCover).
 *
 * **어떤 이유로든 실패하면 원본을 그대로 돌려준다.** 리사이즈는 최적화지
 * 검증이 아니다 — 여기서 막으면 사용자는 이유를 알 수 없는 채로 프로필 사진을
 * 못 바꾸게 된다. 크기 상한은 서버가 따로 확인한다.
 *
 * 줄인 결과가 원본보다 크면 원본을 쓴다 — 단, 원본이 이미 같은 형식일 때만(shouldKeepOriginal).
 *
 * `type`: 결과 형식(기본 WebP). 책 이야기 대표·공유 그림은 JPEG(uploadStoryImageFile).
 *
 * `skipBelowBytes`: 이 크기 이하면 변환을 건너뛴다(기본 300KB).
 * 프로필 사진처럼 "작으면 그냥 둬도 되는" 곳은 기본값을 쓰고, 화면이 변환 없이
 * 그대로 그리는 그림(홈 띠지 배경)은 0 을 넘겨 **항상** 줄인다.
 * 2026-11-30: 250KB·680px PNG 띠지 그림이 300KB 기준에 걸려 그대로 저장됐고,
 * 홈이 그 PNG 를 163px 칸에 그려 홈 이미지 전송량이 +253KB 늘었다.
 */
export const resizeAvatarFile = async (
  file: File,
  {
    maxEdge = AVATAR_MAX_EDGE,
    name = 'avatar.webp',
    skipBelowBytes = SKIP_RESIZE_BYTES,
    type = 'image/webp',
  }: {
    maxEdge?: number;
    name?: string;
    skipBelowBytes?: number;
    /** 기본 WebP. 공유 미리보기(OG)에 쓰는 그림은 JPEG — satori 가 WebP 를 못 그린다 */
    type?: OutputType;
  } = {}
): Promise<File> => {
  if (shouldSkipResize(file, skipBelowBytes)) return file;

  try {
    const image = await loadImage(file);
    const { width, height } = calcResizedSize(
      image.naturalWidth,
      image.naturalHeight,
      maxEdge
    );

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const context = canvas.getContext('2d');
    if (!context) return file;

    // JPEG 는 투명을 모른다 — 안 칠하면 투명한 곳이 검게 나온다
    if (type === 'image/jpeg') {
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, width, height);
    }
    context.drawImage(image, 0, 0, width, height);

    const blob = await toBlob(canvas, type);
    if (!blob || shouldKeepOriginal(file, blob, type)) return file;

    // 확장자는 서버가 MIME 으로 정한다(updateProfileAction). 이름만 맞춰 둔다.
    return new File([blob], name, {
      type,
      lastModified: Date.now(),
    });
  } catch {
    return file;
  }
};
