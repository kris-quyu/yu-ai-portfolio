import { resolveMediaUrl } from '../../lib/media';
import styles from './FilmFrame.module.css';

// Two samples per second, tiled in rows of 384 × 216 frames.
export const strips = {
  enjitang: { columns: 8, rows: 6 },
  'oes-excerpt': { columns: 7, rows: 6 },
} as const;

export type StripId = keyof typeof strips;

export function FilmFrame({ id, frame }: { id: StripId; frame: number }) {
  const { columns, rows } = strips[id];
  const x = (frame % columns) / (columns - 1);
  const y = Math.floor(frame / columns) / (rows - 1);

  return (
    <span className={styles.crop} aria-hidden="true">
      <span className={styles.frame} style={{
        backgroundImage: `url("${resolveMediaUrl(`media/selected/${id}-strip.webp`)}")`,
        backgroundSize: `${columns * 100}% ${rows * 100}%`,
        backgroundPosition: `${x * 100}% ${y * 100}%`,
      }} />
    </span>
  );
}
