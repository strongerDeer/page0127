import { describe, expect, it } from 'vitest';

import {
  emphasizeBookTitles,
  toDescriptionParagraphs,
} from './descriptionParagraphs';

const S =
  '가나다라마바사아자차카타파하 가나다라마바사아자차카타파하 가나다라마바사.'; // 약 40자

describe('toDescriptionParagraphs', () => {
  it('빈 글은 빈 배열', () => {
    expect(toDescriptionParagraphs('  ')).toEqual([]);
  });

  it('AI 가 빈 줄로 나눈 문단은 그대로 따른다', () => {
    expect(toDescriptionParagraphs('첫 문단.\n\n둘째\n문단.')).toEqual([
      '첫 문단.',
      '둘째 문단.',
    ]);
  });

  it('한 덩어리 글은 110자쯤에서 문장 끝으로 나눈다', () => {
    const text = Array.from({ length: 9 }, () => S).join(' ');
    const paragraphs = toDescriptionParagraphs(text);
    expect(paragraphs.length).toBe(3);
    expect(paragraphs.join(' ')).toBe(text);
    paragraphs.forEach((p) => expect(p.endsWith('.')).toBe(true));
  });

  it('짧은 꼬리는 앞 문단에 붙인다', () => {
    const paragraphs = toDescriptionParagraphs(`${S} ${S} ${S} 끝.`);
    expect(paragraphs).toHaveLength(1);
  });

  it('강조 표시가 열린 채로는 끊지 않는다', () => {
    const text = `${S} ${S} ==${S} ${S}== ${S}`;
    const paragraphs = toDescriptionParagraphs(text);
    paragraphs.forEach((p) => {
      expect((p.match(/==/g)?.length ?? 0) % 2).toBe(0);
    });
    expect(paragraphs.join(' ')).toContain('==');
  });

  it('짝이 안 맞는 표시는 지운다', () => {
    expect(toDescriptionParagraphs('하나 **둘.\n\n셋.')).toEqual([
      '하나 둘.',
      '셋.',
    ]);
  });
});

describe('emphasizeBookTitles', () => {
  it('표시 없는 글은 『책 제목』을 굵게', () => {
    expect(emphasizeBookTitles('『모순』과 『데미안』을 좋아해요')).toBe(
      '**『모순』**과 **『데미안』**을 좋아해요'
    );
  });

  it('AI 가 표시를 넣은 글은 건드리지 않는다', () => {
    const text = '**일**을 좋아하고 『모순』도 읽어요';
    expect(emphasizeBookTitles(text)).toBe(text);
  });
});
