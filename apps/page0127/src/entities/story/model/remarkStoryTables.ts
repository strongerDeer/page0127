import { gfmTableFromMarkdown } from 'mdast-util-gfm-table';
import { gfmTable } from 'micromark-extension-gfm-table';

import type {} from 'remark-parse';
import type { Plugin } from 'unified';

// 표 문법만 추가해 이미 발행한 글의 나머지 마크다운 해석을 유지한다.
export const remarkStoryTables: Plugin = function () {
  const data = this.data();
  (data.micromarkExtensions ??= []).push(gfmTable());
  (data.fromMarkdownExtensions ??= []).push(gfmTableFromMarkdown());
};
