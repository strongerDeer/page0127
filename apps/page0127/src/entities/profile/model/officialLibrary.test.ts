import { describe, expect, it } from 'vitest';

import { isOfficialUsername } from './officialLibrary';

describe('isOfficialUsername', () => {
  it('공식 아이디만 true', () => {
    expect(isOfficialUsername('page0127')).toBe(true);
  });

  it('비슷한 아이디·빈 값은 false — 정확히 같을 때만 예외', () => {
    expect(isOfficialUsername('Page0127')).toBe(false);
    expect(isOfficialUsername('page0127_')).toBe(false);
    expect(isOfficialUsername(' page0127')).toBe(false);
    expect(isOfficialUsername('')).toBe(false);
    expect(isOfficialUsername(null)).toBe(false);
    expect(isOfficialUsername(undefined)).toBe(false);
  });
});
