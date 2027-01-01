import styles from './spaces.module.css';

/** A little moon for the corner of a housemate's picture. Its container has to be positioned. */
export function HousemateMoon() {
  return (
    <span className={styles.moon} role="img" aria-label="Housemate" title="Housemate">
      <svg viewBox="0 0 16 16" aria-hidden="true">
        <path d="M10.5 3a5.5 5.5 0 1 0 0 10a6.5 6.5 0 0 1 0-10z" fill="currentColor" />
      </svg>
    </span>
  );
}
