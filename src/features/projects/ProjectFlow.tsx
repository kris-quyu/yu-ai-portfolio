import { useId, useRef, useState, type KeyboardEvent } from 'react';
import { siteContent } from '../../content/siteContent';
import { resolveMediaUrl } from '../../lib/media';
import { FilmFrame } from '../film/FilmFrame';
import { ProjectCaseStudy } from './ProjectCaseStudy';
import styles from './ProjectFlow.module.css';

const statusGroups = [
  { key: 'completed', heading: 'COMPLETED / 已实践', items: siteContent.contentWorkflow.completed },
  { key: 'experimental', heading: 'EXPERIMENTAL / 实验中', items: siteContent.contentWorkflow.experimental },
  { key: 'planned', heading: 'PLANNED / 计划中', items: siteContent.contentWorkflow.planned },
] as const;

// Times refer only to the public product edit, not the commissioned master.
const stages = [
  ['产品资料', '产品简报', 1, '一口 OES 砂锅，既要拍出菜肴的吸引力，也要让人看清锅本身。'],
  ['卖点分析', '场景清单', 12, '用看得见的动作讲卖点：煎蛋展示锅底，端锅上桌展示拿取，水洗展示清洁。'],
  ['内容策划', '选题方向', 5, '从「一口锅能做什么」切入。用不同菜式建立兴趣，再把镜头从灶台转到制陶工艺。'],
  ['广告脚本', '脚本段落', 3, '先展示能做哪些菜，再讲砂锅怎么制成，最后回到端锅上桌和用后清洗。'],
  ['分镜设计', '镜头清单', 0, '煎蛋近景、翻炒动作、炖汤全貌。每个镜头换一道菜，保留锅沿和双耳作为共同的视觉线索。'],
  ['图像生成', '画面参考', 15, '以棕色釉面、双耳轮廓和厨房光线为参考，筛选锅体比例和材质一致的画面。'],
  ['视频生成', '动态素材', 18, '分别处理翻炒、端锅和冲洗动作，检查锅身轮廓、手部接触和水流是否自然。'],
  ['后期剪辑', '广告剪辑版', 10, '开场用快切对比不同菜式，制陶段落放慢节奏，最后用端锅、冲洗串起使用场景。'],
  ['成片交付', '品牌交付版与公开节选', 0, '品牌委托成片已交付。作品集仅展示 21 秒静音节选，保留烹饪、工艺和清洁镜头。'],
] as const;

type WorkflowProps = { onPlayShot?: (trigger: HTMLButtonElement, seconds: number) => void };

function WorkflowExplorer({ onPlayShot }: WorkflowProps) {
  const [current, setCurrent] = useState(0);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const panelId = useId();
  const steps = siteContent.contentWorkflow.steps;
  const [name, deliverable, seconds, description] = stages[current];

  function navigate(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const destinations: Record<string, number> = {
      ArrowRight: (index + 1) % steps.length,
      ArrowLeft: (index + steps.length - 1) % steps.length,
      Home: 0,
      End: steps.length - 1,
    };
    const next = destinations[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setCurrent(next);
    buttons.current[next]?.focus();
  }

  return (
    <div className={styles.workflow} id="oes-workflow">
      <header className={styles.heading}>
        <h3>OES 砂锅 · 制作拆解</h3>
        <span>点选阶段查看产出 · 支持左右键</span>
      </header>
      <ol className={styles.process} role="list" aria-label="AI 内容生产流程">
        {steps.map((step, index) => (
          <li key={step} data-passed={index < current}>
            <button
              ref={(element) => { buttons.current[index] = element; }}
              type="button"
              aria-label={`${stages[index][0]} / ${step}`}
              aria-current={current === index ? 'step' : undefined}
              aria-controls={panelId}
              tabIndex={current === index ? 0 : -1}
              onClick={() => setCurrent(index)}
              onKeyDown={(event) => navigate(event, index)}
            >
              {stages[index][0]}
            </button>
          </li>
        ))}
      </ol>
      <div className={styles.monitor}>
        <div id={panelId} role="status" aria-atomic="true">
          <div key={current} className={styles.readout}>
            <span className={styles.kicker}>{name} / <span lang="en">{steps[current]}</span></span>
            <h4>{deliverable}</h4>
            <p>{description}</p>
          </div>
        </div>
        <div className={styles.preview}>
          {onPlayShot && (
            <button className={styles.shot} type="button" aria-haspopup="dialog"
              onClick={(event) => onPlayShot(event.currentTarget, seconds)}>
              <img src={resolveMediaUrl('media/selected/oes-excerpt.webp')} alt="" loading="lazy" />
              {current !== 0 && <FilmFrame id="oes-excerpt" frame={seconds * 2} />}
              <span className={styles.time}>从 00:{String(seconds).padStart(2, '0')} 播放</span>
            </button>
          )}
          <a href="#oes">查看 OES 节选与案例</a>
        </div>
      </div>
    </div>
  );
}

export function ProjectFlow({ onPlayShot }: WorkflowProps) {
  const project = siteContent.projects[2];

  return (
    <ProjectCaseStudy project={project} className={styles.section} lead={<WorkflowExplorer onPlayShot={onPlayShot} />}>
      <div className={styles.statusGroups} aria-label="AI 内容工作流开发状态">
        {statusGroups.map((group) => (
          <section className={styles.statusGroup} data-status={group.key} key={group.key}>
            <h3>{group.heading}</h3>
            <ul>
              {group.items.map((item) => <li key={item}>{item}</li>)}
            </ul>
          </section>
        ))}
      </div>
    </ProjectCaseStudy>
  );
}
