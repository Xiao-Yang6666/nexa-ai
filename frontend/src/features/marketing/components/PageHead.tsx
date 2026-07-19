import type { ReactNode } from 'react';
import styles from './PageHead.module.css';

export interface PageHeadProps {
  /** 顶部辅助文案，可选 */
  pill?: ReactNode;
  /** 主标题（支持把强调片段用 accent 包裹后传入） */
  title: ReactNode;
  /** 副标题/导语 */
  lead?: ReactNode;
}

/**
 * PageHead — 公开内容页统一页头。
 *
 * 从 06_prototype/final/web-public 各内容页 .page-head 1:1 工程化抽取，
 * models / ranking 等内容页共用，保证页头视觉与动效一致。
 *
 * @example
 * <PageHead pill="当前模型目录" title={<>模型<Accent>广场</Accent></>} />
 */
export function PageHead({ pill, title, lead }: PageHeadProps) {
  return (
    <section className={styles.head}>
      <div className="wrap">
        {pill ? (
          <div className={styles.pill}>
            <span className={styles.marker} aria-hidden="true" />
            {pill}
          </div>
        ) : null}
        <h1 className={styles.title}>{title}</h1>
        {lead ? <p className={styles.lead}>{lead}</p> : null}
      </div>
    </section>
  );
}

/** 标题强调片段。 */
export function Accent({ children }: { children: ReactNode }) {
  return <span className={styles.accent}>{children}</span>;
}
