import styles from './VerticalBookTitle.module.css';

export const VerticalBookTitle = ({ title }: { title: string }) =>
  title.split(/([가-힣][,，] *)/).map((part, index) =>
    index % 2 === 0 ? (
      part
    ) : (
      <span key={index} className={styles.character}>
        {part[0]}
        <span className={styles.comma}>{part[1]}</span>
        <span className={styles.space}>{part.slice(2)}</span>
      </span>
    )
  );
