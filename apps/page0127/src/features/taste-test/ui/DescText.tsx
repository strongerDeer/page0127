import { toDescPieces } from '@/entities/taste-test';

import styles from './TasteBook.module.css';

/**
 * 결과 본문 — **굵게**는 연필 밑줄, ==형광펜==은 민트 형광펜으로(책에 그어 둔 줄처럼).
 * 표시는 results.ts 글에 적어 두고, 여기선 조각을 나눠 그리기만 한다(dangerouslySetInnerHTML 없이).
 */
export const DescText = ({ desc }: { desc: string }) => (
  <>
    {toDescPieces(desc).map((piece, i) =>
      piece.kind === 'plain' ? (
        piece.text
      ) : piece.kind === 'mark' ? (
        <mark key={i} className={`bg-transparent ${styles.mark}`}>
          {piece.text}
        </mark>
      ) : (
        <strong key={i} className={styles.bold}>
          {piece.text}
        </strong>
      )
    )}
  </>
);
