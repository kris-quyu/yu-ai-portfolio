import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { FilmOpening } from './FilmOpening';
import { HighlightStrip } from '../intro/HighlightStrip';

vi.mock('gsap/ScrollTrigger', () => ({ ScrollTrigger: { create: vi.fn() } }));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe('cover-to-film transition', () => {
  it.each([
    { width: 1440, left: 508, tileHeight: 162, lift: 220, height: 666 },
    { width: 390, left: 138, tileHeight: 148, lift: 172, height: 570 },
  ])('matches the source crop, unfolds and reverses at $width px', ({ width, left, tileHeight, lift, height }) => {
    const viewport = 900;
    vi.stubGlobal('innerHeight', viewport);
    const kill = vi.fn();
    vi.mocked(ScrollTrigger.create).mockReturnValue({ kill } as unknown as ScrollTrigger);
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      return this.id === 'craft-cover'
        ? new DOMRect(left, viewport - lift, width - 2 * left, tileHeight)
        : new DOMRect(0, viewport, width, height);
    });
    const renderScene = (reducedMotion: boolean) => (
      <>
        <HighlightStrip reducedMotion={reducedMotion} />
        <FilmOpening reducedMotion={reducedMotion} onPlay={vi.fn()} />
      </>
    );
    const { rerender } = render(renderScene(false));
    const shot = screen.getByRole('button', { name: '播放 OES 砂锅公开节选', hidden: true });
    const source = document.querySelector('#craft-cover img');
    expect(source).toHaveAttribute('src', '/media/selected/oes-craft.webp');
    expect(shot.querySelector('img')).toHaveAttribute('src', source!.getAttribute('src'));
    const config = vi.mocked(ScrollTrigger.create).mock.calls[0][0];
    const scrollTo = (fraction: number) => {
      config.onUpdate?.({ progress: fraction * viewport / (viewport + height) } as ScrollTrigger);
    };
    config.onRefresh?.({ progress: 0 } as ScrollTrigger);
    expect(shot.style.getPropertyValue('--lift')).toBe(`${lift}px`);
    expect(shot.style.getPropertyValue('--crop')).toBe(`inset(0 ${left}px ${height + lift - tileHeight}px round 0.65rem)`);
    expect(shot.style.pointerEvents).toBe('none');
    const firstFrame = shot.style.getPropertyValue('--camera');
    scrollTo(0.4);
    const middleFrame = shot.style.getPropertyValue('--camera');
    expect(middleFrame).not.toBe(firstFrame);
    expect(shot.style.pointerEvents).toBe('auto');
    const opening = shot.parentElement!;
    expect(Number(opening.style.getPropertyValue('--line-one'))).toBeGreaterThan(
      Number(opening.style.getPropertyValue('--line-two')),
    );
    scrollTo(0.9);
    expect(shot.style.getPropertyValue('--crop')).toBe('inset(0 0px 0px round 0rem)');
    expect(opening.style.getPropertyValue('--details')).toBe('1');
    scrollTo(0.4);
    expect(shot.style.getPropertyValue('--camera')).toBe(middleFrame);
    scrollTo(0);
    expect(shot.style.getPropertyValue('--camera')).toBe(firstFrame);
    expect(shot.style.pointerEvents).toBe('none');
    rerender(renderScene(true));
    expect(kill).toHaveBeenCalledOnce();
    expect(shot).not.toHaveAttribute('style');
    expect(opening).not.toHaveAttribute('style');
  });

  it('keeps the static scene and product-only playback available without motion', () => {
    const onPlay = vi.fn();
    render(<FilmOpening reducedMotion onPlay={onPlay} />);
    expect(ScrollTrigger.create).not.toHaveBeenCalled();
    const trigger = screen.getByRole('button', { name: '播放 OES 砂锅公开节选', hidden: true });
    fireEvent.click(trigger);
    expect(onPlay).toHaveBeenCalledWith('oes-excerpt', trigger);
    expect(screen.getByRole('link', { name: /企业系统/, hidden: true })).toHaveAttribute('href', '#project-04');
  });
});
