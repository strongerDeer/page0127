import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';

import { WEBP_DECODER_WASM_BASE64 } from './webpDecoderWasm';

describe('WEBP_DECODER_WASM_BASE64', () => {
  it('설치된 @jsquash/webp 의 wasm 과 같다 — 패키지를 올리면 JS 와 wasm 이 어긋나지 않게', () => {
    const require = createRequire(import.meta.url);
    const installed = readFileSync(
      require.resolve('@jsquash/webp/codec/dec/webp_dec.wasm')
    ).toString('base64');
    // 실패하면: webpDecoderWasm.ts 의 문자열을 위 파일의 base64 로 다시 만든다
    expect(WEBP_DECODER_WASM_BASE64 === installed).toBe(true);
  });
});
