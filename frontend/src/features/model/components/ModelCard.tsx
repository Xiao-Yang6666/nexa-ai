'use client';

import type { ModelCardVM } from '../model/model.model';
import styles from './ModelsPage.module.css';

/** 倍率格式化：<1 保 3 位、≥1 保 2 位，去尾零。 */
export function fmtRatio(v: number): string {
  const s = v < 1 ? v.toFixed(3) : v.toFixed(2);
  return s.replace(/\.?0+$/, '');
}

export interface ModelCardProps {
  model: ModelCardVM;
  onOpen: (model: ModelCardVM) => void;
}

/**
 * ModelCard — 模型广场卡片。
 * 名称 + 公开描述 + 基础倍率 + 可见分组数。
 * 点击/回车打开详情抽屉查看计费倍率。
 *
 * 零泄露：只展示 VM 白名单字段——无成本/利润/上游模型 B/供应商。
 */
export function ModelCard({ model, onOpen }: ModelCardProps) {
  return (
    <button
      type="button"
      className={styles.mcard}
      onClick={() => onOpen(model)}
      aria-label={`查看 ${model.modelName} 详情`}
    >
      <span className={styles.openHint} aria-hidden="true">
        <svg viewBox="0 0 24 24">
          <path d="M7 17 17 7" />
          <path d="M8 7h9v9" />
        </svg>
      </span>
      <div className={styles.top}>
        <span className={styles.modelGlyph} aria-hidden="true">AI</span>
        <div>
          <p className={styles.nmRow}>
            <span className={styles.nm}>{model.displayName || model.modelName}</span>
          </p>
          <div className={styles.vd}>{model.modelName}</div>
        </div>
      </div>
      {model.description ? (
        <p className={styles.desc}>{model.description}</p>
      ) : null}
      <div className={styles.meta}>
        <span className={styles.endpoint}>{model.supportedEndpoint || '公开模型'}</span>
        <div className={styles.billingMeta}>
          <span className={styles.groupCount}>{model.groups.length} 个可见分组</span>
          <span className={styles.baseRatio}>
            <span className={styles.ratioLabel}>基础倍率 </span>
            {model.basePriceRatio != null ? `×${fmtRatio(model.basePriceRatio)}` : '—'}
          </span>
        </div>
      </div>
    </button>
  );
}
