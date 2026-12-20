import styles from './VerticalBookTitle.module.css';

export const VerticalBookTitle = ({ title }: { title: string }) =>
  title.split(/([가-힣][,，] *|[0-9]+)/).map((part, index) =>
    index % 2 === 0 ? (
      part
    ) : /^[0-9]/.test(part) ? (
      <span
        key={index}
        className={part.length === 2 ? styles.numberPair : styles.digits}
      >
        {part}
      </span>
    ) : (
      <span key={index} className={styles.character}>
        {part[0]}
        <span className={styles.comma}>{part[1]}</span>
        <span className={styles.space}>{part.slice(2)}</span>
      </span>
    )
  );
