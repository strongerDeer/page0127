import { describe, expect, it } from 'vitest';

import { decodeHtmlEntities, htmlToPlainText } from './htmlEntities';

describe('htmlToPlainText', () => {
  it('YES24 책 소개의 <b> 태그를 지우고 글자만 남긴다', () => {
    const html =
      '<b>“매일 조금씩, 그런 내가 된다”</b>\n\n<b>원하는 것을 이뤄 내는 힘을 내 삶에\n들이기 위해</b>';
    expect(htmlToPlainText(html)).toBe(
      '“매일 조금씩, 그런 내가 된다”\n\n원하는 것을 이뤄 내는 힘을 내 삶에\n들이기 위해'
    );
  });

  it('<br>·</p>는 줄바꿈으로 바꾼다', () => {
    expect(htmlToPlainText('첫 줄<br>둘째 줄<br/>셋째<BR />')).toBe(
      '첫 줄\n둘째 줄\n셋째'
    );
    expect(htmlToPlainText('<p>문단 하나</p><p>문단 둘</p>')).toBe(
      '문단 하나\n문단 둘'
    );
  });

  it('속성이 붙은 태그도 지운다', () => {
    expect(htmlToPlainText('<span style="color:red">빨강</span>')).toBe('빨강');
  });

  it('한글 꺾쇠 제목은 태그로 보지 않는다', () => {
    expect(htmlToPlainText('<이동진의 파이아키아> 출간')).toBe(
      '<이동진의 파이아키아> 출간'
    );
  });

  it('엔티티는 태그를 지운 뒤 되돌린다 — 글자로 쓴 꺾쇠는 살아남는다', () => {
    expect(htmlToPlainText('&lt;이동진의 파이아키아&gt;')).toBe(
      '<이동진의 파이아키아>'
    );
    expect(htmlToPlainText('&lt;b&gt;는 굵은 글씨')).toBe('<b>는 굵은 글씨');
  });

  it('&amp;는 한 번만 푼다', () => {
    expect(htmlToPlainText('A &amp; B, &amp;lt;')).toBe('A & B, &lt;');
  });

  it('숫자 엔티티를 되돌린다', () => {
    expect(htmlToPlainText('&#8220;인용&#x201D; &#39;작은&#39;')).toBe(
      "“인용” '작은'"
    );
  });

  it('빈 줄은 최대 하나만 남기고 앞뒤 공백을 다듬는다', () => {
    expect(htmlToPlainText('  가<br><br><br><br>나  \n')).toBe('가\n\n나');
  });

  it('태그 없는 평범한 글은 그대로 둔다', () => {
    const text = '평범한 소개 글.\n\n두 번째 문단.';
    expect(htmlToPlainText(text)).toBe(text);
  });

  it('빈 문자열은 빈 문자열', () => {
    expect(htmlToPlainText('')).toBe('');
  });
});

describe('decodeHtmlEntities', () => {
  it('화면용 디코더는 기존처럼 엔티티만 되돌린다', () => {
    expect(decodeHtmlEntities('&lt;책&gt; &amp; 독자')).toBe('<책> & 독자');
  });
});
