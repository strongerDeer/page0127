import styles from './FallbackBookCover.module.css';

type Props = {
  title: string;
  author?: string | null;
};

export const FallbackBookCover = ({ title, author }: Props) => (
  <span data-fallback-cover className={styles.book}>
    <span className={styles.cover}>
      <span className={styles.title}>{title}</span>
      {author && <span className={styles.author}>{author}</span>}
    </span>
  </span>
);
