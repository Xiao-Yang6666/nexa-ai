import Link from 'next/link';
import styles from './HomeProductScene.module.css';

const PLAN = [
  ['01', '锁定上线边界', '确认必须交付的能力、已知风险与唯一负责人。'],
  ['02', '验收关键路径', '用真实账号走完登录、调用与核心任务。'],
  ['03', '准备发布与回滚', '同步公告、监控指标和一键回滚条件。'],
] as const;

function ArrowIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M14 7l5 5-5 5" /></svg>;
}

/**
 * Web Chat 的非交互产品预览。首页不匿名调用模型，也不把示例内容伪装成用户提交后的回答。
 */
export function HomeProductScene() {
  return (
    <section className={styles.conversationPane} aria-label="Web Chat 产品界面预览">
      <div className={styles.signatureRail} aria-hidden="true"><span className={styles.railPulse} /></div>
      <header className={styles.toolbar}>
        <div className={styles.conversationMeta}>
          <span className={styles.conversationKicker}>Web Chat</span>
          <span className={styles.metaDivider} aria-hidden="true" />
          <span className={styles.conversationStatus}>统一的多模型工作台</span>
        </div>
        <span className={styles.previewBadge}>界面预览</span>
      </header>

      <div className={styles.stage}>
        <article className={styles.seedTurn}>
          <p className={styles.userMessage}>把产品上线前的工作整理成今天可以执行的计划。</p>
          <div className={styles.assistantResponse}>
            <header className={styles.assistantHeading}>
              <span className={styles.assistantMonogram} aria-hidden="true">N</span>
              <div>
                <div className={styles.assistantName}>Nexa</div>
                <div className={styles.assistantCapability}>回答示例</div>
              </div>
              <span className={styles.routeStatus}>预览</span>
            </header>
            <p className={styles.answerLead}>先锁定范围，再按时间顺序验证关键路径，并提前准备回滚条件。</p>
            <div className={styles.planList}>
              {PLAN.map(([number, title, detail]) => (
                <div className={styles.planRow} key={number}>
                  <span className={styles.planNumber}>{number}</span>
                  <div><p className={styles.planTitle}>{title}</p><p className={styles.planDetail}>{detail}</p></div>
                  <span className={styles.planTime}>{number === '01' ? '09:30' : number === '02' ? '14:00' : '17:00'}</span>
                </div>
              ))}
            </div>
          </div>
        </article>
      </div>

      <div className={styles.composerWrap}>
        <div className={styles.previewComposer}>
          <div className={styles.previewCopy}>
            <strong>在 Web Chat 中开始真实对话</strong>
            <span>登录后选择可用模型并保留你的对话记录</span>
          </div>
          <Link className={styles.startChat} href="/chat">
            <span>开始对话</span>
            <ArrowIcon />
          </Link>
        </div>
      </div>
    </section>
  );
}
