import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadMediaManifest, resolveMediaUrl } from '../../lib/media';
import { loadPortraitSequenceCached } from './portraitSequenceCache';
import { HeroScrollSequence } from './HeroScrollSequence';
import heroCss from './HeroScrollSequence.module.css?raw';

const scrollTrigger = vi.hoisted(() => ({
  create: vi.fn(),
}));

vi.mock('gsap', () => ({
  default: { registerPlugin: vi.fn() },
}));

vi.mock('gsap/ScrollTrigger', () => ({
  ScrollTrigger: scrollTrigger,
}));

vi.mock('../../lib/media', async (importOriginal) => {
  const media = await importOriginal<typeof import('../../lib/media')>();
  return { ...media, loadMediaManifest: vi.fn() };
});

vi.mock('./portraitSequenceCache', () => ({
  loadPortraitSequenceCached: vi.fn(),
}));

const manifest = {
  portrait: {
    poster: '/portfolio/media/portrait/poster.webp',
    desktop: {
      pattern: '/portfolio/media/portrait/desktop/frame-%04d.webp',
      count: 120,
    },
    mobile: {
      pattern: '/portfolio/media/portrait/mobile/frame-%04d.webp',
      count: 96,
    },
  },
  film: {
    src: '/portfolio/media/film/ai-product-film.mp4',
    poster: '/portfolio/media/film/poster.webp',
  },
  workflow: {
    src: '/portfolio/media/workflow/comfyui-workflow.webp',
  },
};

const initialPosterUrl = resolveMediaUrl('media/portrait/poster.webp');

const createMediaQuery = (matches = false) => {
  let listener: ((event: MediaQueryListEvent) => void) | undefined;
  const mediaQuery = {
    matches,
    media: '(prefers-reduced-motion: reduce)',
    onchange: null,
    addEventListener: vi.fn((_type: string, next: (event: MediaQueryListEvent) => void) => {
      listener = next;
    }),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  } as unknown as MediaQueryList;

  return {
    mediaQuery,
    update(next: boolean) {
      Object.defineProperty(mediaQuery, 'matches', { configurable: true, value: next });
      listener?.({ matches: next } as MediaQueryListEvent);
    },
  };
};

const getScrollUpdate = () => {
  const config = (scrollTrigger.create.mock.calls[0] as unknown[] | undefined)?.[0] as
    | { onUpdate: (self: { progress: number }) => void }
    | undefined;

  if (!config) throw new Error('ScrollTrigger configuration was not captured');
  return config.onUpdate;
};

describe('HeroScrollSequence', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(loadMediaManifest).mockResolvedValue(manifest);
    vi.mocked(loadPortraitSequenceCached).mockImplementation(() => new Promise(() => undefined));
    vi.stubGlobal('innerWidth', 1440);
    vi.stubGlobal('devicePixelRatio', 1);
    vi.stubGlobal('matchMedia', vi.fn(() => createMediaQuery().mediaQuery));
    vi.stubGlobal('requestAnimationFrame', vi.fn(() => 41));
    vi.stubGlobal('cancelAnimationFrame', vi.fn());
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      clearRect: vi.fn(),
      drawImage: vi.fn(),
    } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, 'getBoundingClientRect').mockReturnValue({
      width: 720,
      height: 450,
      x: 0,
      y: 0,
      top: 0,
      right: 720,
      bottom: 450,
      left: 0,
      toJSON: () => undefined,
    });
    scrollTrigger.create.mockReturnValue({ kill: vi.fn() });
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('renders the first approved stage, canvas, and base-safe poster while frames load', async () => {
    render(<HeroScrollSequence />);

    expect(screen.getByText(/使用 ComfyUI、AI 图像与视频模型/)).toBeInTheDocument();
    expect(screen.getByRole('list', { name: '核心能力关键词' })).toHaveTextContent(
      'AI VIDEOCOMFYUIAI WORKFLOWAUTOMATIONAI IMAGEPYTHON / API',
    );
    expect(screen.getByRole('heading', { name: 'UNDERSTAND THE BRIEF.', hidden: true })).toBeInTheDocument();
    expect(screen.getAllByText('产品资料分析与内容方向').length).toBeGreaterThan(0);
    expect(screen.getByText('01 / UNDERSTAND')).toBeInTheDocument();
    expect(screen.getByText('01 / 04')).toBeInTheDocument();
    expect(document.querySelector('#profile')).toHaveAttribute('aria-labelledby', 'hero-title');
    expect(screen.getByLabelText('滚动控制的动画人物')).toBeInTheDocument();
    expect(await screen.findByAltText('瞿先生动画人物')).toHaveAttribute(
      'src',
      manifest.portrait.poster,
    );
    expect(screen.getByRole('status')).toHaveTextContent('LOADING 0%');
  });

  it('renders a base-safe poster before the manifest resolves', () => {
    vi.mocked(loadMediaManifest).mockImplementation(() => new Promise(() => undefined));

    render(<HeroScrollSequence />);

    expect(screen.getByAltText('瞿先生动画人物')).toHaveAttribute('src', initialPosterUrl);
    expect(screen.getByAltText('瞿先生动画人物')).not.toHaveAttribute('aria-hidden');
  });

  it('keeps the initial poster accessible when the manifest request fails', async () => {
    vi.mocked(loadMediaManifest).mockRejectedValue(new Error('Media manifest failed: 500'));

    render(<HeroScrollSequence />);

    const poster = screen.getByAltText('瞿先生动画人物');
    expect(poster).toHaveAttribute('src', initialPosterUrl);
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('STATIC PORTRAIT'));
    expect(poster).not.toHaveAttribute('aria-hidden');
  });

  it('loads the desktop sequence with the manifest poster URL', async () => {
    render(<HeroScrollSequence />);

    await waitFor(() => {
      expect(loadPortraitSequenceCached).toHaveBeenCalledWith(
        expect.objectContaining({
          posterUrl: manifest.portrait.poster,
          pattern: manifest.portrait.desktop.pattern,
          count: 120,
        }),
      );
    });
  });

  it('renders active stage copy in eyebrow, translation, title, summary order', () => {
    render(<HeroScrollSequence />);

    const title = screen.getByRole('heading', { name: 'UNDERSTAND THE BRIEF.', hidden: true });
    const stage = title.parentElement;

    expect(stage?.children[0]).toHaveTextContent('01 / UNDERSTAND');
    expect(stage?.children[1]).toHaveTextContent('产品资料分析与内容方向');
    expect(stage?.children[2]).toBe(title);
    expect(stage?.children[3]).toHaveTextContent(
      '从产品资料、用户需求和内容目标建立方向。',
    );
  });

  it('synchronizes capability copy and stage count with forward scroll phases', async () => {
    vi.mocked(loadPortraitSequenceCached).mockResolvedValue([
      { width: 1600, height: 900 } as HTMLImageElement,
    ]);
    render(<HeroScrollSequence />);
    await waitFor(() => expect(scrollTrigger.create).toHaveBeenCalled());
    const onUpdate = getScrollUpdate();

    act(() => onUpdate({ progress: 0.56 }));
    expect(
      screen.getByRole('heading', { name: 'GENERATE THE VISUALS.', hidden: true }),
    ).toBeInTheDocument();
    expect(screen.getAllByText('AI 图像与视频生成').length).toBeGreaterThan(0);
    expect(screen.getByText('03 / 04')).toBeInTheDocument();

    act(() => onUpdate({ progress: 0.9 }));
    expect(
      screen.getByRole('heading', { name: 'CONNECT THE WORKFLOW.', hidden: true }),
    ).toBeInTheDocument();
    expect(screen.getAllByText('剪辑、处理与工作流交付').length).toBeGreaterThan(0);
    expect(screen.getByText('04 / 04')).toBeInTheDocument();
  });

  it('keeps scroll-driven copy working while the portrait sequence is still loading', async () => {
    render(<HeroScrollSequence />);
    await waitFor(() => expect(scrollTrigger.create).toHaveBeenCalled());
    act(() => getScrollUpdate()({ progress: 0.56 }));
    expect(screen.getByRole('heading', { name: 'GENERATE THE VISUALS.', hidden: true })).toBeInTheDocument();
    expect(screen.getByText('03 / 04')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('LOADING 0%');
  });

  it('returns capability copy to the matching earlier phase when scroll reverses', async () => {
    vi.mocked(loadPortraitSequenceCached).mockResolvedValue([
      { width: 1600, height: 900 } as HTMLImageElement,
    ]);
    render(<HeroScrollSequence />);
    await waitFor(() => expect(scrollTrigger.create).toHaveBeenCalled());
    const onUpdate = getScrollUpdate();

    act(() => onUpdate({ progress: 0.9 }));
    act(() => onUpdate({ progress: 0.3 }));

    expect(
      screen.getByRole('heading', { name: 'DESIGN THE STORY.', hidden: true }),
    ).toBeInTheDocument();
    expect(screen.getByText('02 / 04')).toBeInTheDocument();
  });

  it('updates one persistent concise live region across phase changes', async () => {
    vi.mocked(loadPortraitSequenceCached).mockResolvedValue([
      { width: 1600, height: 900 } as HTMLImageElement,
    ]);
    render(<HeroScrollSequence />);
    await waitFor(() => expect(scrollTrigger.create).toHaveBeenCalled());
    const onUpdate = getScrollUpdate();
    const liveRegion = document.querySelector<HTMLElement>('[aria-live="polite"]');

    expect(document.querySelectorAll('[aria-live="polite"]')).toHaveLength(1);
    expect(liveRegion).toHaveTextContent('产品资料分析与内容方向');

    act(() => onUpdate({ progress: 0.56 }));
    expect(document.querySelector('[aria-live="polite"]')).toBe(liveRegion);
    expect(liveRegion).toHaveTextContent('AI 图像与视频生成');

    act(() => onUpdate({ progress: 0.9 }));
    expect(document.querySelector('[aria-live="polite"]')).toBe(liveRegion);
    expect(liveRegion).toHaveTextContent('剪辑、处理与工作流交付');
  });

  it('loads the composed mobile sequence below 768px', async () => {
    vi.stubGlobal('innerWidth', 390);

    render(<HeroScrollSequence />);

    await waitFor(() => {
      expect(loadPortraitSequenceCached).toHaveBeenCalledWith(
        expect.objectContaining({
          posterUrl: manifest.portrait.poster,
          pattern: manifest.portrait.mobile.pattern,
          count: 96,
        }),
      );
    });
  });

  it('uses only the static poster for reduced motion and removes its listener', async () => {
    const reduced = createMediaQuery(true);
    vi.stubGlobal('matchMedia', vi.fn(() => reduced.mediaQuery));

    const { unmount } = render(<HeroScrollSequence />);

    expect(await screen.findByAltText('瞿先生动画人物')).toHaveAttribute(
      'src',
      manifest.portrait.poster,
    );
    expect(screen.queryByLabelText('滚动控制的动画人物')).not.toBeInTheDocument();
    expect(loadPortraitSequenceCached).not.toHaveBeenCalled();
    expect(
      screen.getByRole('heading', { name: 'CONNECT THE WORKFLOW.', hidden: true }),
    ).toBeInTheDocument();
    expect(screen.getByText('04 / 04')).toBeInTheDocument();

    const stageList = screen.getByRole('list', { name: '能力阶段概览', hidden: true });
    expect(within(stageList).getAllByRole('listitem', { hidden: true })).toHaveLength(4);
    expect(stageList).toHaveTextContent('UNDERSTAND THE BRIEF.');
    expect(stageList).toHaveTextContent('产品资料分析与内容方向');
    expect(stageList).toHaveTextContent('DESIGN THE STORY.');
    expect(stageList).toHaveTextContent('GENERATE THE VISUALS.');
    expect(stageList).toHaveTextContent('CONNECT THE WORKFLOW.');
    expect(stageList).toHaveTextContent('剪辑、处理与工作流交付');

    unmount();
    expect(reduced.mediaQuery.removeEventListener).toHaveBeenCalledWith(
      'change',
      expect.any(Function),
    );
  });

  it('keeps the reduced-motion stage list visibly readable', () => {
    const listRule = heroCss.match(/\.reducedStageList\s*{([^}]*)}/s)?.[1] ?? '';

    expect(listRule).toMatch(/display:\s*grid;/);
    expect(listRule).not.toMatch(/width:\s*1px;/);
    expect(listRule).not.toMatch(/height:\s*1px;/);
    expect(listRule).not.toMatch(/clip:/);
  });

  it('shows every stage in a readable auto-height overview when critical loading degrades', () => {
    const { container } = render(<HeroScrollSequence sequenceState="degraded" />);

    expect(screen.getByAltText('瞿先生动画人物')).toBeInTheDocument();
    expect(screen.queryByLabelText('滚动控制的动画人物')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', {
      name: 'CONNECT THE WORKFLOW.',
      hidden: true,
    })).toBeInTheDocument();
    const stageList = screen.getByRole('list', { name: '能力阶段概览' });
    expect(within(stageList).getAllByRole('listitem')).toHaveLength(4);
    expect(stageList).toHaveTextContent('UNDERSTAND THE BRIEF.');
    expect(stageList).toHaveTextContent('DESIGN THE STORY.');
    expect(stageList).toHaveTextContent('GENERATE THE VISUALS.');
    expect(stageList).toHaveTextContent('CONNECT THE WORKFLOW.');
    expect(container.querySelector('#profile')).toHaveAttribute('data-layout', 'static-overview');
    expect(heroCss).toMatch(/\.staticHero\s*{[^}]*height:\s*auto;/s);
    expect(heroCss).toMatch(/\.staticHero\s+\.stage\s*{[^}]*height:\s*auto;/s);
  });

  it('keeps the mobile static overview auto-height after the mobile cascade', () => {
    const mobileCss = heroCss.slice(
      heroCss.indexOf('@media (max-width: 767px)'),
      heroCss.indexOf('@media (max-width: 390px)'),
    );
    const staticHeroRule = mobileCss.match(/\.staticHero\s*{([^}]*)}/s)?.[1] ?? '';

    expect(staticHeroRule).toMatch(/height:\s*auto;/);
    expect(staticHeroRule).toMatch(/min-height:\s*100svh;/);
    expect(staticHeroRule).not.toMatch(/(?:^|[;\s])height:\s*100svh;/);
    expect(mobileCss).not.toMatch(/\.hero\s*{[^}]*height:\s*auto;/s);
  });

  it('falls back to the poster when the frame failure threshold is exceeded', async () => {
    vi.mocked(loadPortraitSequenceCached).mockRejectedValue(new Error('Portrait frame loading failed'));

    render(<HeroScrollSequence />);

    expect(await screen.findByAltText('瞿先生动画人物')).toHaveAttribute(
      'src',
      manifest.portrait.poster,
    );
    await waitFor(() => {
      expect(screen.queryByLabelText('滚动控制的动画人物')).not.toBeInTheDocument();
    });
    expect(screen.getByRole('status')).toHaveTextContent('STATIC PORTRAIT');
  });

  it('releases the sticky loading layout when animation frames never finish loading', async () => {
    vi.useFakeTimers();
    let loadingSignal: AbortSignal | undefined;
    vi.mocked(loadPortraitSequenceCached).mockImplementation(({ signal }) => {
      loadingSignal = signal;
      return new Promise(() => undefined);
    });
    render(<HeroScrollSequence />);
    await act(() => vi.advanceTimersByTimeAsync(0));
    await act(() => vi.advanceTimersByTimeAsync(12000));

    expect(document.querySelector('#profile')).toHaveAttribute('data-layout', 'static-overview');
    expect(screen.getByRole('list', { name: '能力阶段概览' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('STATIC PORTRAIT');
    expect(loadingSignal?.aborted).toBe(true);
  });

  it('aborts loading on unmount and ignores stale asynchronous work', async () => {
    let signal: AbortSignal | undefined;
    let settle: ((frames: HTMLImageElement[]) => void) | undefined;
    vi.mocked(loadPortraitSequenceCached).mockImplementation((options) => {
      signal = options.signal;
      return new Promise((resolve) => {
        settle = resolve;
      });
    });

    const { unmount } = render(<HeroScrollSequence />);
    await waitFor(() => expect(loadPortraitSequenceCached).toHaveBeenCalled());

    const triggerCount = scrollTrigger.create.mock.calls.length;
    unmount();
    expect(signal?.aborted).toBe(true);
    await act(async () => settle?.([{ width: 1600, height: 900 } as HTMLImageElement]));
    expect(scrollTrigger.create).toHaveBeenCalledTimes(triggerCount);
  });

  it('sizes the canvas for DPR and cleans up ScrollTrigger and RAF', async () => {
    const kill = vi.fn();
    scrollTrigger.create.mockReturnValue({ kill });
    vi.stubGlobal('devicePixelRatio', 2);
    vi.mocked(loadPortraitSequenceCached).mockResolvedValue([
      { width: 1600, height: 900 } as HTMLImageElement,
    ]);

    const { unmount } = render(<HeroScrollSequence />);
    const canvas = await screen.findByLabelText('滚动控制的动画人物');

    // ScrollTrigger mounts before the async portrait frames start the render loop.
    await waitFor(() => expect(requestAnimationFrame).toHaveBeenCalled());
    expect(scrollTrigger.create).toHaveBeenCalled();
    expect(canvas).toHaveAttribute('width', '1440');
    expect(canvas).toHaveAttribute('height', '900');

    unmount();
    expect(kill).toHaveBeenCalledTimes(1);
    expect(cancelAnimationFrame).toHaveBeenCalledWith(41);
  });

  it('exposes the poster until the first Canvas frame has been drawn', async () => {
    let nextFrame: FrameRequestCallback | undefined;
    vi.stubGlobal(
      'requestAnimationFrame',
      vi.fn((callback: FrameRequestCallback) => {
        nextFrame = callback;
        return 41;
      }),
    );
    vi.mocked(loadPortraitSequenceCached).mockResolvedValue([
      { width: 1600, height: 900 } as HTMLImageElement,
    ]);

    render(<HeroScrollSequence />);
    const poster = await screen.findByAltText('瞿先生动画人物');
    const canvas = screen.getByLabelText('滚动控制的动画人物');

    await waitFor(() => expect(nextFrame).toBeTypeOf('function'));
    expect(canvas).toHaveAttribute('aria-hidden', 'true');
    expect(poster).not.toHaveAttribute('aria-hidden');

    act(() => nextFrame?.(16));
    expect(canvas).not.toHaveAttribute('aria-hidden');
    expect(poster).toHaveAttribute('aria-hidden', 'true');
  });

  it('restores the poster when reduced motion turns on after a Canvas frame', async () => {
    const reduced = createMediaQuery(false);
    let nextFrame: FrameRequestCallback | undefined;
    vi.stubGlobal('matchMedia', vi.fn(() => reduced.mediaQuery));
    vi.stubGlobal(
      'requestAnimationFrame',
      vi.fn((callback: FrameRequestCallback) => {
        nextFrame = callback;
        return 41;
      }),
    );
    vi.mocked(loadPortraitSequenceCached).mockResolvedValue([
      { width: 1600, height: 900 } as HTMLImageElement,
    ]);

    render(<HeroScrollSequence />);
    const poster = await screen.findByAltText('瞿先生动画人物');
    await waitFor(() => expect(nextFrame).toBeTypeOf('function'));

    act(() => nextFrame?.(16));
    expect(poster).toHaveAttribute('aria-hidden', 'true');

    act(() => reduced.update(true));
    expect(poster).not.toHaveAttribute('aria-hidden');
    expect(screen.queryByLabelText('滚动控制的动画人物')).not.toBeInTheDocument();
  });

  it('switches to the poster when Canvas is unavailable', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    vi.mocked(loadPortraitSequenceCached).mockResolvedValue([
      { width: 1600, height: 900 } as HTMLImageElement,
    ]);

    render(<HeroScrollSequence />);

    expect(await screen.findByAltText('瞿先生动画人物')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.queryByLabelText('滚动控制的动画人物')).not.toBeInTheDocument();
    });
  });

  it('keeps identical 250vh scroll geometry and a 100svh sticky stage at every width', () => {
    expect(heroCss).toMatch(/\.hero\s*{[^}]*height:\s*250vh;/s);
    expect(heroCss).not.toContain('250svh');
    expect(heroCss).not.toContain('260svh');
    expect(heroCss).toMatch(/\.stage\s*{[^}]*height:\s*100svh;/s);
  });

  it('limits 390px copy to a compact face-safe left column', () => {
    const mobileCss = heroCss.slice(
      heroCss.indexOf('@media (max-width: 767px)'),
      heroCss.indexOf('@media (min-width: 1700px)'),
    );
    const copyRule = mobileCss.match(/\.copy\s*{([^}]*)}/s)?.[1] ?? '';
    const titleRule = mobileCss.match(/\.title\s*{([^}]*)}/s)?.[1] ?? '';

    expect(copyRule).toMatch(/width:\s*min\(54vw,\s*13rem\);/);
    expect(copyRule).toMatch(/max-width:\s*none;/);
    expect(titleRule).toMatch(/font-size:\s*clamp\(2rem,\s*9\.5vw,\s*2\.45rem\);/);
  });
});
