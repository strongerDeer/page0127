import { describe, expect, it } from 'vitest';

import { findManualDuplicate } from './manualDuplicate';

const book = (title: string, author: string, id = '1') => ({
  id,
  title,
  author,
});

describe('findManualDuplicate', () => {
  it('제목·저자가 같으면 서재에 있는 책을 돌려준다 (단순성의 기독교 2건 중복)', () => {
    const found = findManualDuplicate(
      { title: '단순성의 기독교', author: '홍길동' },
      [book('단순성의 기독교', '홍길동', 'a')]
    );
    expect(found?.id).toBe('a');
  });

  it('띄어쓰기·대소문자 차이는 같은 책으로 본다', () => {
    expect(
      findManualDuplicate(
        { title: ' Mere  Christianity ', author: 'C.S. Lewis' },
        [book('mere christianity', 'c.s.lewis')]
      )
    ).not.toBeNull();
  });

  it('제목이 같아도 저자가 다르면 다른 책이다', () => {
    expect(
      findManualDuplicate({ title: '사랑', author: '김가' }, [
        book('사랑', '이나'),
      ])
    ).toBeNull();
  });

  it('저자를 비워 두면 제목만으로 본다', () => {
    expect(
      findManualDuplicate({ title: '사랑', author: '' }, [book('사랑', '이나')])
    ).not.toBeNull();
  });

  it('후보가 없으면 null', () => {
    expect(findManualDuplicate({ title: '사랑', author: '' }, [])).toBeNull();
  });
});
