'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import type { ModelCardVM } from '../model/model.model';
import { fmtRatio } from './ModelCard';
import styles from './ModelsPage.module.css';

export interface ModelDetailDrawerProps {
  /** 当前打开的模型；null 表示关闭 */
  model: ModelCardVM | null;
  onClose: () => void;
}

/**
 * ModelDetailDrawer — 模型详情右侧抽屉。
 * 可见分组计费倍率与公开接口字段。
 * Esc 关闭、遮罩点击关闭。零泄露：只渲染 VM 白名单字段。
 */
export function ModelDetailDrawer({ model, onClose }: ModelDetailDrawerProps) {
  const open = model != null;
  const dialogRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusFrame = requestAnimationFrame(() => closeRef.current?.focus());

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCloseRef.current();
        return;
      }
      if (e.key !== 'Tab' || !dialogRef.current) return;

      const focusable = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && (document.activeElement === first || !dialogRef.current.contains(document.activeElement))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      cancelAnimationFrame(focusFrame);
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus({ preventScroll: true });
    };
  }, [open]);

  return (
    <div
      className={`${styles.scrim} ${open ? styles.scrimOpen : ''}`}
      aria-hidden={!open}
      onClick={onClose}
    >
      <aside
        ref={dialogRef}
        className={`${styles.drawer} ${open ? styles.drawerOpen : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={model ? `${model.modelName} 详情` : '模型详情'}
        onClick={(e) => e.stopPropagation()}
      >
        {model ? (
          <>
            <div className={styles.dwHead}>
              <span className={`${styles.modelGlyph} ${styles.modelGlyphLg}`} aria-hidden="true">AI</span>
              <div className={styles.dwTtl}>
                <h2>{model.displayName || model.modelName}</h2>
                <div className={styles.vd}>
                  <span className={styles.dwModelId}>{model.modelName}</span>
                </div>
              </div>
              <button
                ref={closeRef}
                type="button"
                className={styles.dwClose}
                aria-label="关闭详情"
                onClick={onClose}
              >
                <svg viewBox="0 0 24 24">
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className={styles.dwBody}>
              {model.description ? (
                <section>
                  <h3 className={styles.dwSecT}>简介</h3>
                  <p className={styles.dwDesc}>{model.description}</p>
                </section>
              ) : null}
              <section>
                <h3 className={styles.dwSecT}>计费倍率</h3>
                {model.groups.length > 0 ? (
                  <div className={styles.groupTable}>
                    <div className={`${styles.gtRow} ${styles.gtHead}`}>
                      <span className={styles.gtName}>分组</span>
                      <span className={styles.gtRatio}>倍率</span>
                    </div>
                    {model.groups.map((g) => (
                      <div key={g.code || g.name} className={styles.gtRow}>
                        <span className={styles.gtName}>{g.name || g.code}</span>
                        <span className={styles.gtRatio}>×{fmtRatio(g.ratio)}</span>
                      </div>
                    ))}
                  </div>
                ) : model.basePriceRatio != null ? (
                  <div className={styles.ratioCard}>
                    <div className={styles.pcRow}>
                      <span className={styles.lab}>基础倍率</span>
                      <span className={styles.nexa}>×{fmtRatio(model.basePriceRatio)}</span>
                    </div>
                  </div>
                ) : (
                  <div className={`${styles.ratioCard} ${styles.ratioCardNa}`}>
                    <div className={styles.pcNa}>
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <circle cx="12" cy="12" r="9" />
                        <path d="M12 8v5" />
                        <path d="M12 16h.01" />
                      </svg>
                      暂无公开计费倍率。
                    </div>
                  </div>
                )}
                <div className={styles.pcUnit}>
                  倍率不是 USD 单价，最终用量与计费结果以调用日志为准。
                </div>
              </section>

              <section>
                <h3 className={styles.dwSecT}>公开信息</h3>
                <div>
                  <div className={styles.specRow}>
                    <span className={styles.sk}>对外模型名</span>
                    <span className={styles.sv}>{model.modelName}</span>
                  </div>
                  {model.supportedEndpoint ? (
                    <div className={styles.specRow}>
                      <span className={styles.sk}>支持端点</span>
                      <span className={styles.sv}>{model.supportedEndpoint}</span>
                    </div>
                  ) : null}
                  {model.basePriceRatio != null ? (
                    <div className={styles.specRow}>
                      <span className={styles.sk}>基础倍率</span>
                      <span className={styles.sv}>×{fmtRatio(model.basePriceRatio)}</span>
                    </div>
                  ) : null}
                  {model.cacheRatio != null ? (
                    <div className={styles.specRow}>
                      <span className={styles.sk}>缓存命中倍率</span>
                      <span className={styles.sv}>×{model.cacheRatio}</span>
                    </div>
                  ) : null}
                </div>
              </section>

            </div>

            <div className={styles.dwFoot}>
              <Link className={styles.dwCta} href="/register">
                <svg viewBox="0 0 24 24">
                  <path d="M5 12h14" />
                  <path d="m12 5 7 7-7 7" />
                </svg>
                在控制台调用
              </Link>
            </div>
          </>
        ) : null}
      </aside>
    </div>
  );
}
