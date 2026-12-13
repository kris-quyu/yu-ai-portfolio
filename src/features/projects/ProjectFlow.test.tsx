import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { ProjectFlow } from './ProjectFlow';

describe('ProjectFlow', () => {
  afterEach(cleanup);

  it('renders the workflow in production order and distinguishes truthful statuses', () => {
    render(<ProjectFlow />);

    expect(screen.getByRole('heading', { name: /AI CONTENT WORKFLOW/ })).toBeInTheDocument();
    expect(screen.getByText('IN DEVELOPMENT')).toBeInTheDocument();
    const timeline = within(screen.getByRole('list', { name: 'AI 内容生产流程' }));
    const controls = timeline.getAllByRole('button');
    const stages = ['Product Input', 'AI Analysis', 'Content Strategy', 'Script', 'Storyboard', 'AI Image', 'AI Video', 'Editing', 'Output'];
    expect(timeline.getAllByRole('listitem')).toHaveLength(stages.length);
    stages.forEach((name, index) => {
      expect(controls[index]).toHaveAccessibleName(new RegExp(name));
    });
    expect(screen.getByRole('heading', { name: 'COMPLETED / 已实践' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'EXPERIMENTAL / 实验中' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'PLANNED / 计划中' })).toBeInTheDocument();
    expect(screen.getByText(/FFmpeg.*尚未达到稳定、可复用/)).toBeInTheDocument();
    expect(screen.getByText('API 接入')).toBeInTheDocument();
  });

  it('lets visitors inspect an OES deliverable and return to the public excerpt', async () => {
    const user = userEvent.setup();
    render(<ProjectFlow />);
    const original = screen.getByRole('button', { name: /产品资料/ });
    expect(original).toHaveAttribute('aria-current', 'step');
    const camera = screen.getByRole('button', { name: /分镜/ });
    await user.click(camera);
    expect(original).not.toHaveAttribute('aria-current');
    expect(camera).toHaveAttribute('aria-current', 'step');
    const panel = document.getElementById(camera.getAttribute('aria-controls')!);
    expect(panel).toHaveTextContent('镜头清单');
    expect(panel).toHaveTextContent('Storyboard');
    expect(screen.getByRole('link', { name: /查看 OES 节选/ })).toHaveAttribute('href', '#oes');
  });

  it('moves the active step and focus together, leaving Tab free to exit', async () => {
    const user = userEvent.setup();
    render(<ProjectFlow />);
    const steps = within(screen.getByRole('list', { name: 'AI 内容生产流程' })).getAllByRole('button');
    steps[0].focus();
    await user.keyboard('{ArrowRight}');
    expect(steps[1]).toHaveFocus();
    expect(steps[1]).toHaveAttribute('aria-current', 'step');
    await user.keyboard('{End}');
    expect(steps[8]).toHaveFocus();
    expect(screen.getByRole('status')).toHaveTextContent('静音节选');
    await user.keyboard('{ArrowLeft}');
    expect(steps[7]).toHaveFocus();
    await user.keyboard('{Home}');
    expect(steps[0]).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('link', { name: /查看 OES 节选/ })).toHaveFocus();
  });
});
