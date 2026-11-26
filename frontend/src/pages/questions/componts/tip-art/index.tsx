import styles from './tip-art.module.css';

const TipArt = () => {
  return (
    <div className={styles.root} aria-hidden="true">
      <span className={styles.pencil}>✎</span>
      <span className={styles.mark}>?</span>
    </div>
  );
};

export default TipArt;
