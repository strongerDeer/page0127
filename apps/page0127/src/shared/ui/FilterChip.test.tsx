import { renderToStaticMarkup } from 'react-dom/server';

import { describe, expect, it } from 'vitest';

import { FilterChip } from './FilterChip';

describe('FilterChip', () => {
  it('켜짐·꺼짐을 aria-pressed 로 알린다', () => {
    const on = renderToStaticMarkup(
      <FilterChip active onClick={() => {}}>
        새해
      </FilterChip>
    );
    const off = renderToStaticMarkup(
      <FilterChip active={false} onClick={() => {}}>
        평소
      </FilterChip>
    );
    expect(on).toContain('aria-pressed="true"');
    expect(on).toContain('type="button"');
    expect(off).toContain('aria-pressed="false"');
  });
});
