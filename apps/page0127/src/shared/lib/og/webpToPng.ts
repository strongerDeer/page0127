import decode, { init } from '@jsquash/webp/decode.js';
import { encode } from 'fast-png';

import { WEBP_DECODER_WASM_BASE64 } from './webpDecoderWasm';

/**
 * WebP 바이트를 PNG 바이트로 바꾼다. 못 바꾸면 null(던지지 않는다).
 *
 * 왜 필요한가:
 * 공유 이미지(satori)는 PNG·JPEG·GIF 만 그리고 WebP 는 에러 없이 빈칸으로 둔다.
 * 프로필 사진은 예전 업로드 코드가 WebP 로 저장한 것이 남아 있고, 회원에게
 * "JPG 로 올려 주세요"라고 할 수는 없다. 그래서 **그리는 쪽에서** 형식을 맞춘다.
 *
 * 왜 sharp 가 아니라 WASM 인가(2026-12-07 HJ 결정):
 * sharp(libvips 약 40MB)는 Functions Storage 때문에 서버 함수 묶음에서 일부러 뺐다
 * (next.config.ts outputFileTracingExcludes). @jsquash/webp 디코더는 wasm 138KB,
 * PNG 인코딩은 순수 JS(fast-png). 256px 한 장 약 30ms.
 */

let ready: Promise<void> | null = null;

/** wasm 은 함수 인스턴스마다 한 번만 컴파일한다 */
const ensureDecoder = (): Promise<void> => {
  ready ??= (async () => {
    // wasm 바이트는 코드에 넣어 둔다(webpDecoderWasm.ts 주석 참고)
    const wasm = Buffer.from(WEBP_DECODER_WASM_BASE64, 'base64');
    await init(await WebAssembly.compile(wasm));
  })().catch((error: unknown) => {
    ready = null; // 다음 요청에서 다시 시도
    throw error;
  });
  return ready;
};

export const webpToPng = async (
  buffer: ArrayBuffer
): Promise<Uint8Array | null> => {
  try {
    await ensureDecoder();
    const image = await decode(buffer);
    return encode({
      width: image.width,
      height: image.height,
      data: new Uint8Array(image.data.buffer),
      channels: 4,
    });
  } catch {
    return null;
  }
};
