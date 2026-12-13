import { useCallback, useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import { createPortal } from 'react-dom';
import { selectedFilms, type SelectedFilm } from '../../content/selectedFilms';
import { resolveMediaUrl } from '../../lib/media';
import { useReducedMotion } from '../../lib/useReducedMotion';
import styles from './SelectedFilms.module.css';

const filmAsset = (film: SelectedFilm, suffix: string) =>
  resolveMediaUrl(`media/selected/${film.id}${suffix}`);

export type FilmControls = { open: (id: string, trigger: HTMLElement, startAt?: number) => void };

export function SelectedFilms({ ref }: { ref?: Ref<FilmControls> }) {
  const [active, setActive] = useState<SelectedFilm | null>(null);
  const [startAt, setStartAt] = useState(0);
  const isOpen = active !== null;
  const [preview, setPreview] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const reducedMotion = useReducedMotion();
  const overlayRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const playerRef = useRef<HTMLVideoElement>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const previews = useRef(new Map<string, HTMLVideoElement>());
  const close = useCallback(() => {
    playerRef.current?.pause();
    setActive(null);
  }, []);

  const selectFilm = useCallback((film: SelectedFilm, seconds = 0) => {
    playerRef.current?.pause();
    setStartAt(seconds);
    setPreview(null);
    setReady(false);
    setFailed(false);
    setActive(film);
  }, []);

  const open = useCallback((id: string, trigger: HTMLElement, seconds?: number) => {
    const film = selectedFilms.find((item) => item.id === id);
    if (!film) return;
    triggerRef.current = trigger;
    selectFilm(film, seconds);
  }, [selectFilm]);
  useImperativeHandle(ref, () => ({ open }), [open]);

  const step = useCallback((offset: number) => {
    if (!active) return;
    const count = selectedFilms.length;
    selectFilm(selectedFilms[(selectedFilms.indexOf(active) + offset + count) % count]);
  }, [active, selectFilm]);

  useEffect(() => {
    if (!isOpen) return;
    const navigate = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey ||
          event.shiftKey || document.fullscreenElement || event.target instanceof HTMLVideoElement ||
          document.activeElement === playerRef.current) return;
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      if (!event.repeat) step(event.key === 'ArrowLeft' ? -1 : 1);
    };
    window.addEventListener('keydown', navigate);
    return () => window.removeEventListener('keydown', navigate);
  }, [isOpen, step]);

  useEffect(() => {
    previews.current.forEach((video, id) => {
      if (id === preview && !active && !reducedMotion) {
        void video.play().catch(() => undefined);
      } else if (!video.paused) {
        video.pause();
      }
    });
  }, [preview, active, reducedMotion]);

  useEffect(() => {
    if (!isOpen) return;
    const previousOverflow = document.body.style.overflow;
    const siblings = [...document.body.children]
      .filter((item): item is HTMLElement => item instanceof HTMLElement && item !== overlayRef.current)
      .map((item) => ({ item, wasInert: item.hasAttribute('inert') }));
    document.body.style.overflow = 'hidden';
    siblings.forEach(({ item }) => item.setAttribute('inert', ''));
    closeRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        close();
      }
      if (event.key === 'Tab') {
        const controls = overlayRef.current?.querySelectorAll<HTMLElement>(
          'button, a[href], video[controls]',
        );
        if (!controls?.length) return;
        const first = controls[0];
        const last = controls[controls.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      siblings.forEach(({ item, wasInert }) => { if (!wasInert) item.removeAttribute('inert'); });
      window.removeEventListener('keydown', onKeyDown);
      triggerRef.current?.focus({ preventScroll: true });
    };
  }, [isOpen, close]);

  return (
    <section id="work" className={styles.section} aria-labelledby="selected-films-title">
      <div className={styles.heading}>
        <div>
          <p className={styles.eyebrow}>SELECTED FILMS / 品牌合作与精选成片</p>
          <h2 id="selected-films-title">MADE WITH AI.<br /><span>DIRECTED BY ME.</span></h2>
        </div>
        <div className={styles.introduction}>
          <p>从品牌内容策划、拍摄、AI 生成到后期剪辑，独立完成。<br />CONCEPT · PRODUCTION · DELIVERY</p>
          <a href="#project-04">企业系统项目 / WEB & DEVICE TESTING ↗</a>
        </div>
      </div>
      <div className={styles.grid}>
        {selectedFilms.map((film, index) => (
          <article key={film.id} className={`${styles.film} ${film.client ? styles.featured : ''}`}
            id={film.id === 'oes-excerpt' ? 'oes' : film.id} data-format={film.format}
            aria-labelledby={`film-${film.id}-title`}
            onMouseEnter={() => { if (!reducedMotion && !active && window.matchMedia?.('(hover: hover)').matches) setPreview(film.id); }}
            onMouseLeave={() => setPreview(null)}>
            <button type="button" className={styles.poster} aria-label={`播放 ${film.titleZh}`}
              aria-haspopup="dialog" onClick={(event) => open(film.id, event.currentTarget)}>
              <video ref={(video) => { if (video) previews.current.set(film.id, video); else previews.current.delete(film.id); }}
                data-film-preview={film.id}
                src={preview === film.id && !active && !reducedMotion ? filmAsset(film, '-preview.mp4') : undefined}
                poster={filmAsset(film, '.webp')} muted loop playsInline preload="none" aria-hidden="true"
                onError={() => setPreview((current) => current === film.id ? null : current)} />
              <span className={styles.topline} aria-hidden="true"><span>0{index + 1} / {film.client ? 'BRAND FILM' : 'AI FILM'}</span><span>{film.duration}</span></span>
              <span className={styles.play} aria-hidden="true">▶</span>
              <span className={styles.watch} aria-hidden="true">{film.excerpt ? '观看节选 / WATCH EXCERPT' : '观看成片 / WATCH FILM'}</span>
            </button>
            <div className={styles.filmCopy}>
              <p className={styles.focus}>{film.focus}</p>
              <h3 id={`film-${film.id}-title`}>{film.title}<span lang="zh-CN">{film.titleZh}</span></h3>
              {film.delivery && <p className={styles.delivery}>{film.client} · {film.delivery}</p>}
              <p className={styles.summary}>{film.summary}</p>
              {film.roleLabel && <p className={styles.role}>{film.roleLabel}</p>}
              <p className={styles.tags}>{film.tags?.join(' · ') ?? 'AI IMAGE · AI VIDEO · EDITING'}</p>
              {film.disclosure && <p className={styles.disclosure}>{film.disclosure}</p>}
              {film.process && <details className={styles.process}>
                <summary>制作过程 / PRODUCTION PROCESS ↘</summary>
                <ol>{film.process.map((step) => <li key={step.title}><h4>{step.title}</h4><p>{step.description}</p></li>)}</ol>
              </details>}
              {film.id === 'oes-excerpt' && <a className={styles.caseLink} href="#oes-workflow">按制作步骤看镜头 / SHOT BREAKDOWN</a>}
              {film.excerpt && <a className={styles.caseLink} href="#contact">微信联系 · 了解完整案例 / CONTACT VIA WECHAT ↗</a>}
            </div>
          </article>
        ))}
      </div>
      <a className={styles.caseLink} href="#case-studies">查看制作方法与项目案例 / EXPLORE THE PROCESS ↘</a>
      {active && createPortal(
        <div ref={overlayRef} className={styles.overlay} onClick={(event) => {
          if (event.target === event.currentTarget) close();
        }}>
          <div className={styles.dialog} data-format={active.format} role="dialog" aria-modal="true" aria-labelledby="selected-film-dialog-title">
            <header className={styles.dialogHeader}>
              <div aria-live="polite" aria-atomic="true">
                <p>{String(selectedFilms.indexOf(active) + 1).padStart(2, '0')} / {String(selectedFilms.length).padStart(2, '0')} · {active.title}</p>
                <h2 id="selected-film-dialog-title">{active.titleZh}</h2>
              </div>
              <button ref={closeRef} type="button" onClick={close} aria-label="关闭视频">×</button>
            </header>
            <div key={active.id} className={styles.stage}>
              <img alt="" className={styles.ambient} src={filmAsset(active, '.webp')} />
              {failed ? <img className={styles.player} alt="" src={filmAsset(active, '.webp')} /> :
                <video ref={playerRef} className={styles.player}
                  src={filmAsset(active, '.mp4') + (startAt ? `#t=${startAt}` : '')} poster={filmAsset(active, '.webp')}
                  aria-label={`${active.titleZh} ${active.excerpt ? '公开节选' : '完整视频'}`} controls autoPlay playsInline preload="metadata"
                  onLoadedData={() => setReady(true)} onCanPlay={() => setReady(true)}
                  onWaiting={() => setReady(false)} onError={() => { setFailed(true); setReady(false); }} />}
            </div>
            <div className={styles.reel} role="group" aria-label="切换作品">
              <button type="button" onClick={() => step(-1)} aria-label="上一部" aria-keyshortcuts="ArrowLeft">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5h2v14H5zM19 5 8 12l11 7z" /></svg>
              </button>
              <div className={styles.frames}>
                {selectedFilms.map((film) => (
                  <button key={film.id} type="button" aria-label={`切换至 ${film.titleZh}`}
                    aria-current={active === film ? 'true' : undefined} title={film.titleZh}
                    onClick={() => { if (film !== active) selectFilm(film); }}>
                    <img alt="" src={filmAsset(film, '.webp')} />
                  </button>
                ))}
              </div>
              <button type="button" onClick={() => step(1)} aria-label="下一部" aria-keyshortcuts="ArrowRight">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17 5h2v14h-2zM5 5l11 7-11 7z" /></svg>
              </button>
            </div>
            <footer className={styles.dialogFooter}>
              <div>
                {active.delivery && <p className={styles.delivery}>{active.delivery}</p>}
                <p role="status">{failed ? '视频暂时无法播放，可直接打开视频文件。' : !ready ? '视频加载中，可稍候、直接打开或关闭返回。' : active.roleLabel ?? '独立完成 / CONCEPT · AI GENERATION · EDITING'}</p>
              </div>
              <a href={filmAsset(active, '.mp4')} target="_blank" rel="noreferrer">{active.excerpt ? '打开节选 / OPEN EXCERPT' : '直接打开 / OPEN VIDEO'}</a>
              {active.disclosure && <p>{active.disclosure}</p>}
              {active.id === 'oes-excerpt' && <a href="#oes-workflow" onClick={close}>按制作步骤看镜头</a>}
              {active.excerpt && <a href="#contact" onClick={close}>微信联系 · 了解完整案例</a>}
            </footer>
          </div>
        </div>, document.body,
      )}
    </section>
  );
}
