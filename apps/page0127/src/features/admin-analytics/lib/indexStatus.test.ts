import { describe, expect, it } from 'vitest';

import { indexLabel } from './indexStatus';

describe('indexLabel', () => {
  it('verdict 를 화면 말로', () => {
    expect(indexLabel('PASS')).toEqual({ label: '색인됨', tone: 'good' });
    expect(indexLabel('NEUTRAL').tone).toBe('warn');
    expect(indexLabel('FAIL').tone).toBe('bad');
    expect(indexLabel(undefined).label).toBe('검사 전');
    expect(indexLabel('VERDICT_UNSPECIFIED').tone).toBe('unknown');
  });
});
