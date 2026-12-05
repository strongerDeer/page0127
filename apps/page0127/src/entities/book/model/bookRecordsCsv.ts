export const BOOK_RECORDS_CSV_HEADER = [
  '제목',
  '저자',
  'ISBN',
  '상태',
  '읽은 날짜',
  '별점',
  '한줄평',
  '출판사',
  '시작한 날',
  '회독',
  '인생책',
  '메모',
  '태그',
  '공개',
  '등록일',
] as const;

// 수식으로 읽힐 수 있는 시작 문자와 원래 있던 작은따옴표를 구분해 왕복한다.
export const protectBookCsvText = (value: string) =>
  /^'*[=+\-@\t\r]/.test(value) ? `'${value}` : value;

export const restoreBookCsvText = (value: string) =>
  /^'+[=+\-@\t\r]/.test(value) ? value.slice(1) : value;
