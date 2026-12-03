import { existsSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import {
  getPersonalityImage,
  PERSONALITY_TEASER_IMAGE,
} from './personalityImages';
import {
  PERSONALITY_FAMILIES,
  READING_PERSONALITY_TYPES,
} from './personalityTypes';

const publicFile = (src: string) =>
  path.join(__dirname, '../../../../public', src);

describe('getPersonalityImage', () => {
  it('세부 타입 16개 모두 그림이 있고 파일도 있다', () => {
    for (const type of READING_PERSONALITY_TYPES) {
      const src = getPersonalityImage(type.name);
      expect(src, type.name).not.toBeNull();
      expect(existsSync(publicFile(src!)), src!).toBe(true);
    }
  });

  it('계열 이름(첫인상)은 계열 대표 그림을 준다', () => {
    for (const family of PERSONALITY_FAMILIES) {
      expect(getPersonalityImage(family.name), family.name).not.toBeNull();
    }
    expect(getPersonalityImage('내일의 나를 준비하는 사람')).toBe(
      '/images/taste-types/type-work-skills.webp'
    );
  });

  it('모르는 이름은 null', () => {
    expect(getPersonalityImage('없는 성향')).toBeNull();
  });

  it('손님용 한 장도 파일이 있다', () => {
    expect(existsSync(publicFile(PERSONALITY_TEASER_IMAGE))).toBe(true);
  });
});
