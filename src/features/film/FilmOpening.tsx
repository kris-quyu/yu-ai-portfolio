import { useLayoutEffect, useRef } from 'react';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { craftStill } from '../../content/selectedFilms';
import { resolveMediaUrl } from '../../lib/media';
import styles from './FilmOpening.module.css';

type OpeningProps = {
  reducedMotion: boolean;
  onPlay: (id: string, trigger: HTMLElement) => void;
};

function ease(position: number, start: number, end: number) {
  const t = Math.min(1, Math.max(0, (position - start) / (end - start)));
  return t * t * (3 - 2 * t);
}

export function FilmOpening({ reducedMotion, onPlay }: OpeningProps) {
  const openingRef = useRef<HTMLDivElement>(null);
  const shotRef = useRef<HTMLButtonElement>(null);

  useLayoutEffect(() => {
    const opening = openingRef.current;
    const shot = shotRef.current;
    const cover = document.getElementById('craft-cover');
    if (reducedMotion || !opening || !shot || !cover) return;

    // Measure only on refresh. The picture moves, never the scroll trigger or the intro.
    const measure = () => {
      const source = cover.getBoundingClientRect();
      const target = opening.getBoundingClientRect();
      const lift = target.top - source.top;
      const height = target.height + lift;
      return {
        lift, height, viewport: window.innerHeight,
        side: source.left - target.left,
        bottom: height - source.height,
        // Both images use centered object-fit: cover. The larger of the two
        // cover factors aligns their crops even when the phone tile is portrait.
        scale: Math.max(source.width / 1232, source.height / 570) /
          Math.max(target.width / 1232, height / 570),
      };
    };

    let bounds = measure();
    if (!bounds.height || !bounds.viewport || !bounds.scale) return;

    const paint = ({ progress }: { progress: number }) => {
      const { height, lift, viewport, side, bottom, scale } = bounds;
      const distance = progress * (viewport + height - lift) / viewport;
      const expand = ease(distance, 0.085, 0.66);
      const push = ease(distance, 0.28, 1.5);
      const remaining = 1 - expand;
      const zoom = scale * remaining + expand + 0.15 * push;
      // Move the centre of the image with the aperture, then continue the push
      // after the aperture is fully open. Scrolling back reverses the same cut.
      shot.style.pointerEvents = distance < 0.135 ? 'none' : 'auto';
      shot.style.setProperty('--crop', `inset(0 ${side * remaining}px ${bottom * remaining}px round ${0.65 * remaining}rem)`);
      shot.style.setProperty('--camera', `translateY(${-bottom * remaining / 2 + height * 0.05 * push}px) scale(${zoom})`);
      shot.style.setProperty('--blend', String(ease(distance, 0.055, 0.135)));
      shot.style.setProperty('--shade', String(expand));
      opening.style.setProperty('--line-one', String(ease(distance, 0.28, 0.54)));
      opening.style.setProperty('--line-two', String(ease(distance, 0.36, 0.62)));
      opening.style.setProperty('--details', String(ease(distance, 0.44, 0.69)));
    };

    const refresh = (state: { progress: number }) => {
      bounds = measure();
      shot.style.setProperty('--lift', `${bounds.lift}px`);
      paint(state);
    };
    const trigger = ScrollTrigger.create({
      trigger: opening,
      start: 'top bottom',
      end: 'bottom top',
      onRefresh: refresh,
      onUpdate: paint,
    });
    return () => {
      trigger.kill();
      opening.removeAttribute('style');
      shot.removeAttribute('style');
    };
  }, [reducedMotion]);

  return (
    <div className={styles.opening} ref={openingRef}>
      <button type="button" ref={shotRef} className={styles.shot}
        aria-haspopup="dialog" aria-label="播放 OES 砂锅公开节选"
        onClick={(event) => onPlay('oes-excerpt', event.currentTarget)}>
        <img src={resolveMediaUrl(craftStill)} alt="" draggable={false} />
        <span className={styles.watch}>
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 1 15 8 3 15Z" /></svg>
          OES 砂锅 · 观看节选
        </span>
      </button>
      <div className={styles.copy}>
        <p className={styles.eyebrow}>SELECTED FILMS / 品牌合作与精选成片</p>
        <h2 id="selected-films-title">
          <span><span>MADE WITH AI.</span></span>{' '}
          <span><span>DIRECTED BY ME.</span></span>
        </h2>
        <p className={styles.description}>从品牌内容策划、拍摄、AI 生成到后期剪辑，独立完成。</p>
        <a href="#project-04">企业系统项目 / WEB &amp; DEVICE TESTING</a>
      </div>
    </div>
  );
}
