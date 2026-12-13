import { createRef } from 'react';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SelectedFilms, type FilmControls } from './SelectedFilms';

describe('selected film viewer', () => {
  beforeEach(() => {
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined);
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('switches via controls and thumbnails while keeping just one player and restoring the launch point', () => {
    const ref = createRef<FilmControls>();
    const { container } = render(<><button>首屏预览</button><SelectedFilms ref={ref} /></>);
    const launch = screen.getByText('首屏预览');
    act(() => ref.current?.open('enjitang', launch));
    const viewer = within(screen.getByRole('dialog', { hidden: true }));
    const next = viewer.getByRole('button', { name: '下一部', hidden: true });
    next.focus();
    fireEvent.click(next);
    expect(next).toHaveFocus();
    expect(viewer.getByLabelText('OES 砂锅｜产品信息流广告 公开节选'))
      .toHaveAttribute('src', '/media/selected/oes-excerpt.mp4');
    expect(viewer.getByRole('link', { name: /打开节选/, hidden: true }))
      .toHaveAttribute('href', '/media/selected/oes-excerpt.mp4');
    expect(container).toHaveAttribute('inert');
    fireEvent.click(viewer.getByRole('button', { name: /珠宝产品短片/, hidden: true }));
    expect(viewer.getByLabelText('珠宝产品短片 完整视频')).toHaveAttribute('src', '/media/selected/jewelry.mp4');
    expect(document.querySelectorAll('video[src]')).toHaveLength(1);
    expect(viewer.queryByRole('link', { name: /打开节选/, hidden: true })).toBeNull();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(launch).toHaveFocus();
    expect(container).not.toHaveAttribute('inert');
  });

  it('wraps around by keyboard, respects native seeking, and recovers from a failed film', () => {
    render(<SelectedFilms />);
    fireEvent.click(screen.getByRole('button', { name: '播放 恩济堂品牌合作短片', hidden: true }));
    const viewer = within(screen.getByRole('dialog', { hidden: true }));
    const film = viewer.getByLabelText('恩济堂品牌合作短片 完整视频');
    fireEvent.keyDown(film, { key: 'ArrowRight' });
    expect(film).toHaveAttribute('src', '/media/selected/enjitang.mp4');
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    fireEvent.error(viewer.getByLabelText('男装穿搭短片 完整视频'));
    expect(viewer.getByRole('status', { hidden: true })).toHaveTextContent('暂时无法播放');
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(viewer.getByLabelText('恩济堂品牌合作短片 完整视频')).toBeInTheDocument();
    fireEvent.click(viewer.getByRole('button', { name: '上一部', hidden: true }));
    expect(viewer.getByLabelText('男装穿搭短片 完整视频')).toBeInTheDocument();
  });
});
