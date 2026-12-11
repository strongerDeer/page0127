import { SPINE_TONE_COLORS, spineTone } from '../model/spineTone';

import type { CSSProperties } from 'react';

import styles from './FallbackBookCover.module.css';

type Props = {
  bookId: string;
  title: string;
  author?: string | null;
};

export const FallbackBookCover = ({ bookId, title, author }: Props) => (
  <div
    className={styles.book}
    style={
      { '--cover-tone': SPINE_TONE_COLORS[spineTone(bookId)] } as CSSProperties
    }
  >
    <div className={styles.cover}>
      <span className={styles.title}>{title}</span>
      {author && <span className={styles.author}>{author}</span>}
    </div>
  </div>
);
