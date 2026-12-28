import { renderToPipeableStream } from 'react-dom/server';

import { PassThrough } from 'node:stream';
import { expect, it } from 'vitest';

import { DeferredLibrarySection } from './DeferredLibrarySection';

it('지연된 부가 조회보다 책장을 먼저 전송하고 부가 영역을 나중에 채운다', async () => {
  const extra = Promise.withResolvers<string>();
  const shell = Promise.withResolvers<void>();
  const finished = Promise.withResolvers<void>();
  const output = new PassThrough();
  let html = '';
  output.setEncoding('utf8');
  output.on('data', (part: string) => {
    html += part;
    if (html.includes('시험용 책장')) shell.resolve();
  });
  output.on('end', () => finished.resolve());

  const stream = renderToPipeableStream(
    <main>
      <DeferredLibrarySection
        data={extra.promise}
        pending={<p>부가 조회 중</p>}
      >
        {(value) => <p>{value}</p>}
      </DeferredLibrarySection>
      <h1>시험용 책장</h1>
    </main>,
    {
      bootstrapScriptContent: 'window.fixture = true;',
      onShellReady: () => stream.pipe(output),
      onShellError: shell.reject,
    }
  );
  try {
    await shell.promise;
    expect(html).toContain('부가 조회 중');
    expect(html).not.toContain('시험용 부가 데이터');
    extra.resolve('시험용 부가 데이터');
    await finished.promise;
    expect(html).toContain('시험용 부가 데이터');
  } finally {
    stream.abort();
  }
});
