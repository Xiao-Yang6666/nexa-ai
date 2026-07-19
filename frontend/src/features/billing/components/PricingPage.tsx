'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import { usePricing } from '../model/pricing.model';
import styles from './PricingPage.module.css';

function formatRatio(value: number | null): string {
  if (value == null) return '未配置';
  return `×${new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 4 }).format(value)}`;
}

function RetryIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 8V4m0 0h4M4 4l3.2 3.2A7 7 0 1 1 5 14" />
    </svg>
  );
}

export function PricingPage() {
  const { data, isLoading, isError, refetch } = usePricing();
  const rows = useMemo(
    () => (data?.rows ?? []).slice().sort((a, b) => a.modelName.localeCompare(b.modelName)),
    [data?.rows],
  );

  return (
    <main className={styles.page}>
      <header className={styles.hero}>
        <div className="wrap">
          <p className={styles.kicker}>计费目录</p>
          <h1>模型计费，一目了然</h1>
          <p className={styles.lead}>
            查看已上架模型的基础倍率与可见分组倍率。倍率用于用量计算，并非美元单价。
          </p>
          <dl className={styles.catalogMeta}>
            <div>
              <dt>当前目录</dt>
              <dd>{isLoading || isError ? '—' : `${rows.length} 个模型`}</dd>
            </div>
          </dl>
        </div>
      </header>

      <section className={styles.catalogSection} aria-labelledby="pricing-catalog-title">
        <div className="wrap">
          <div className={styles.sectionHead}>
            <div>
              <p className={styles.kicker}>实时目录</p>
              <h2 id="pricing-catalog-title">当前公开计费倍率</h2>
            </div>
            <p>实际可用范围仍受 API Key、分组与模型授权约束。</p>
          </div>

          <div className={styles.tableFrame} aria-busy={isLoading}>
            {isLoading ? (
              <div className={styles.skeletonTable} aria-label="正在加载价格目录">
                {Array.from({ length: 6 }, (_, index) => (
                  <span key={index} />
                ))}
              </div>
            ) : isError ? (
              <div className={styles.state}>
                <h3>价格目录加载失败</h3>
                <p>暂时无法读取当前公开倍率，请稍后重试。</p>
                <button type="button" onClick={() => refetch()}>
                  <RetryIcon />
                  重试
                </button>
              </div>
            ) : rows.length === 0 ? (
              <div className={styles.state}>
                <h3>当前没有上架模型</h3>
                <p>管理员上架公开模型后，倍率会显示在这里。</p>
              </div>
            ) : (
              <div className={styles.tableViewport}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>公开模型</th>
                      <th>基础计费倍率</th>
                      <th>可见分组倍率</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr key={row.modelName}>
                        <td>
                          <strong>{row.displayName || row.modelName}</strong>
                          <code>{row.modelName}</code>
                          {row.description ? <small>{row.description}</small> : null}
                        </td>
                        <td className={styles.ratio}>{formatRatio(row.basePriceRatio)}</td>
                        <td>
                          {row.groups.length > 0 ? (
                            <ul className={styles.groupList}>
                              {row.groups.map((group) => (
                                <li key={`${row.modelName}-${group.code || group.name}`}>
                                  <span>{group.name}</span>
                                  <code>{formatRatio(group.ratio)}</code>
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <span className={styles.muted}>暂无公开分组</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <details className={styles.faq}>
            <summary>在哪里核对最终用量与当前倍率？</summary>
            <p>
              当前公开倍率以本页实时目录为准；请求完成后的输入/输出 Token 与计费结果可在登录后的调用日志和用量页面核对。
            </p>
          </details>
        </div>
      </section>

      <section className={styles.ctaBand}>
        <div className={`wrap ${styles.ctaInner}`}>
          <div>
            <p className={styles.kicker}>开始使用</p>
            <h2>先查看目录，再开始调用</h2>
          </div>
          <div className={styles.actions}>
            <Link className={styles.primary} href="/register">创建账号</Link>
            <Link className={styles.secondary} href="/docs">阅读计费与调用文档</Link>
          </div>
        </div>
      </section>
    </main>
  );
}
