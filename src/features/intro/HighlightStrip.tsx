import { useRef, useState, type PointerEvent } from 'react';
import { craftStill } from '../../content/selectedFilms';
import { resolveMediaUrl } from '../../lib/media';
import { FilmFrame, strips, type StripId } from '../film/FilmFrame';
import styles from './HighlightStrip.module.css';

export type OpenFilm = (id: StripId, trigger: HTMLButtonElement) => void;
type StripProps = { onOpenFilm?: OpenFilm; reducedMotion: boolean };

const films = [
  { id: 'enjitang', name: '恩济堂', caption: '品牌短片', href: '#enjitang' },
  { id: 'oes-excerpt', name: 'OES 砂锅', caption: '广告节选', href: '#oes' },
] as const;

function FilmTile({ film, onOpenFilm, reducedMotion }: StripProps & { film: typeof films[number] }) {
  const { id, name, caption, href } = film;
  const frameCount = strips[id].columns * strips[id].rows;
  const [frame, setFrame] = useState<number | null>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const dragged = useRef(false);
  const preview = !reducedMotion && frame !== null;
  const progress = preview ? frame / (frameCount - 1) : 0;
  const seconds = Math.floor((preview ? frame : frameCount) / 2);

  function scrub(event: PointerEvent<HTMLButtonElement>) {
    if (reducedMotion || !event.isPrimary) return;
    if (start.current && !dragged.current) {
      const dx = Math.abs(event.clientX - start.current.x);
      const dy = Math.abs(event.clientY - start.current.y);
      if (dx < 7 || dx <= dy) return;
      dragged.current = true;
      event.currentTarget.setPointerCapture?.(event.pointerId);
    }
    if (event.pointerType === 'touch' && !dragged.current) return;
    const { left, width } = event.currentTarget.getBoundingClientRect();
    if (!width) return;
    const position = (event.clientX - left) / width;
    setFrame(Math.max(0, Math.min(frameCount - 1, Math.floor(position * frameCount))));
  }

  function reset() {
    start.current = null;
    setFrame(null);
  }

  return (
    <div className={styles.tile}>
      <button
        id={id === 'oes-excerpt' ? 'craft-cover' : undefined}
        className={styles.screen}
        type="button"
        aria-label={`播放${name}${caption}`}
        aria-haspopup="dialog"
        data-scrubbing={preview}
        onPointerDown={(event) => {
          if (!event.isPrimary) return;
          start.current = { x: event.clientX, y: event.clientY };
          dragged.current = false;
        }}
        onPointerMove={scrub}
        onPointerUp={() => { start.current = null; }}
        onPointerLeave={reset}
        onPointerCancel={reset}
        onClick={(event) => {
          if (dragged.current && event.detail !== 0) return;
          if (onOpenFilm) onOpenFilm(id, event.currentTarget);
          else window.location.hash = href;
        }}
      >
        <img src={resolveMediaUrl(id === 'oes-excerpt' ? craftStill : `media/selected/${id}.webp`)} alt="" draggable={false} />
        {preview && <FilmFrame id={id} frame={frame} />}
        <span className={styles.time} aria-hidden="true">
          <svg viewBox="0 0 12 12"><path d="M2 0 12 6 2 12Z" /></svg>
          00:{String(seconds).padStart(2, '0')}
        </span>
        {!reducedMotion && (
          <span className={styles.track} aria-hidden="true">
            <span style={{ width: `${progress * 100}%` }} />
          </span>
        )}
      </button>
      <a className={styles.label} href={href}>
        <strong>{name}</strong><small>{caption}</small>
      </a>
    </div>
  );
}

export function HighlightStrip(props: StripProps) {
  return (
    <div className={styles.strip} onPointerMove={(event) => event.stopPropagation()}>
      {films.map((film) => <FilmTile key={film.id} film={film} {...props} />)}
      <a href="#project-04" className={`${styles.tile} ${styles.dashboard}`}
        onPointerMove={(event) => {
          if (props.reducedMotion || event.pointerType !== 'mouse') return;
          const box = event.currentTarget.getBoundingClientRect();
          event.currentTarget.style.setProperty('--pan-x', `${100 * (event.clientX - box.left) / box.width}%`);
          event.currentTarget.style.setProperty('--pan-y', `${100 * (event.clientY - box.top) / box.height}%`);
        }}
      >
        <img src={resolveMediaUrl('media/projects/project-04/water-monitoring-dashboard.webp')}
          alt="" draggable={false} />
        <span className={styles.time} aria-hidden="true">WEB</span>
        <span className={styles.label}><strong>金梦湾</strong><small>水质监测系统</small></span>
      </a>
    </div>
  );
}
