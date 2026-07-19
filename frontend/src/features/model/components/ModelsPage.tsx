'use client';

import { useMemo, useState } from 'react';
import { PageHead, Accent } from '@/features/marketing';
import { useModelCatalog, type ModelCardVM } from '../model/model.model';
import { ModelCard } from './ModelCard';
import { ModelDetailDrawer } from './ModelDetailDrawer';
import styles from './ModelsPage.module.css';

type SortKey = 'default' | 'ratio';

/**
 * ModelsPage — 模型广场（web-public/models.html 工程化）。
 *
 * 接 /api/pricing（mock 起桩，公开 PublicView 零泄露）→ 卡片 VM 列表，
 * 搜索 + 排序，一模型一卡，详情抽屉查看计费倍率。
 * loading/empty/error 各态完备。
 */
export function ModelsPage() {
  const { data, isLoading, isError, refetch } = useModelCatalog();

  const [sort, setSort] = useState<SortKey>('default');
  const [query, setQuery] = useState('');
  const [active, setActive] = useState<ModelCardVM | null>(null);

  const total = data?.length ?? 0;

  const list = useMemo(() => {
    const models = data ?? [];
    const q = query.trim().toLowerCase();
    let filtered = models.filter((m) => {
      if (!q) return true;
      return [
        m.modelName,
        m.displayName,
        ...m.groups.flatMap((group) => [group.name, group.code]),
      ].some((value) => value.toLowerCase().includes(q));
    });
    if (sort === 'ratio') {
      filtered = filtered.slice().sort((a, b) => {
        if (a.basePriceRatio == null) return b.basePriceRatio == null ? 0 : 1;
        if (b.basePriceRatio == null) return -1;
        return a.basePriceRatio - b.basePriceRatio;
      });
    }
    return filtered;
  }, [data, sort, query]);

  const resetFilters = () => {
    setSort('default');
    setQuery('');
  };

  return (
    <main className={styles.page}>
      <PageHead
        pill="公开模型目录 · 计费倍率"
        title={<>模型<Accent>广场</Accent></>}
        lead={
          <>
            当前已加载 <b>{isLoading || isError ? '—' : total}</b> 个模型，通过统一入口调用并按实际用量计费。
          </>
        }
      />

      <div className="wrap">
        <div className={styles.toolbar}>
          <div className={styles.filterBar}>
            <div className={styles.search}>
              <span className={styles.si} aria-hidden="true">
                <svg viewBox="0 0 24 24">
                  <circle cx="11" cy="11" r="7" />
                  <path d="m20 20-3.5-3.5" />
                </svg>
              </span>
              <input
                className={styles.ctrlInp}
                placeholder="搜索模型名、展示名或分组…"
                aria-label="搜索模型"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <div className={styles.selw}>
              <select
                className={styles.ctrlInp}
                aria-label="排序方式"
                value={sort}
                onChange={(e) => setSort(e.target.value as SortKey)}
              >
                <option value="default">默认排序</option>
                <option value="ratio">基础倍率从低到高</option>
              </select>
              <span className={styles.chev} aria-hidden="true">
                <svg viewBox="0 0 24 24">
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </span>
            </div>
          </div>

          {!isLoading && !isError ? (
            <div className={styles.count}>
              共 <b>{list.length}</b> 个模型
            </div>
          ) : null}
        </div>

        {isLoading ? (
          <div className={styles.skeletonGrid}>
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className={styles.skeletonCard} />
            ))}
          </div>
        ) : isError ? (
          <div className={styles.errorBox}>
            <div className={styles.t}>模型数据加载失败</div>
            <div>网络或服务异常，请稍后重试。</div>
            <button type="button" className={styles.btnGlass} onClick={() => refetch()}>
              重试
            </button>
          </div>
        ) : list.length === 0 ? (
          <div className={styles.empty}>
            <span className={styles.ic} aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
                <path d="M8.5 11h5" />
              </svg>
            </span>
            <div className={styles.t}>没有匹配的模型</div>
            <div className={styles.s}>当前筛选条件下暂无模型。</div>
            <button type="button" className={styles.btnGlass} onClick={resetFilters}>
              重置筛选
            </button>
          </div>
        ) : (
          <div className={styles.grid}>
            {list.map((m) => (
              <ModelCard key={m.modelName} model={m} onOpen={setActive} />
            ))}
          </div>
        )}
      </div>

      <ModelDetailDrawer model={active} onClose={() => setActive(null)} />
    </main>
  );
}
