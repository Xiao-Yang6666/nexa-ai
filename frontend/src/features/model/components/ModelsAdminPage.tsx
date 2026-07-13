'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { AppShell } from '@/features/shell';
import { Button } from '@/shared/ui';
import { ApiError } from '@/shared/api';
import {
  useUnifiedModels,
  useGroupOptions,
  useShelveModel,
  useUnshelveModel,
  type UnifiedModelVM,
} from '../model/model-admin.model';
import styles from './ModelsAdminPage.module.css';

/* ════════════════════════════ 小展示组件 ════════════════════════════ */
function GroupsCell({ groups }: { groups: { name: string; ratio: number }[] }) {
  if (!groups.length) return <span className="muted">—</span>;
  return (
    <div className={styles.caps}>
      {groups.map((g) => (
        <span key={g.name} className={styles.cap}>{g.name} ×{Number(g.ratio).toFixed(2)}</span>
      ))}
    </div>
  );
}

/** 广场上架状态徽章。 */
function SquareBadge({ on, enabled }: { on: boolean; enabled: boolean }) {
  if (!on) {
    return (
      <span className="badge b-dan">
        <span className="dot" style={{ background: 'var(--color-text-muted)' }} />未上架
      </span>
    );
  }
  return enabled ? (
    <span className="badge b-suc">
      <span className="dot" style={{ background: 'var(--color-success)' }} />已上架
    </span>
  ) : (
    <span className="badge b-warn">
      <span className="dot" style={{ background: 'var(--color-warning)' }} />已下架
    </span>
  );
}

/** 统一占位行（加载/错误/空）。 */
function StateRow({ colSpan, loading, error, empty }: {
  colSpan: number;
  loading: boolean;
  error: unknown;
  empty: boolean;
}) {
  let text = '';
  if (loading) text = '加载中…';
  else if (error) text = `加载失败：${error instanceof ApiError ? error.message : '请稍后重试'}`;
  else if (empty) text = '暂无数据';
  if (!text) return null;
  return (
    <tr>
      <td colSpan={colSpan} className={styles.emptyCell}>{text}</td>
    </tr>
  );
}

/* ════════════════════════════ 主组件 ════════════════════════════ */
interface ShelveForm {
  displayName: string;
  basePriceRatio: string;
  description: string;
  enabled: boolean;
  groupIds: number[];
}

/**
 * ModelsAdminPage — 模型广场（以底层真实模型为主体的统一视图）。
 * 一行一个真实模型，显示广场状态、基准价与价格及供货组归属。
 * 上架编排：createPublicModel + 同步该模型在各价格分组的归属（updateModelGroup）。
 */
export function ModelsAdminPage() {
  const modelsQuery = useUnifiedModels();
  const shelveMut = useShelveModel();
  const unshelveMut = useUnshelveModel();

  /* 模型筛选 */
  const [fVendor, setFVendor] = useState('');
  const [fState, setFState] = useState('');
  const [fSearch, setFSearch] = useState('');

  /* 上架/管理抽屉 */
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<UnifiedModelVM | null>(null);
  const [form, setForm] = useState<ShelveForm>({
    displayName: '', basePriceRatio: '1', description: '', enabled: true, groupIds: [],
  });
  const [formErr, setFormErr] = useState<string | null>(null);
  const [actionErr, setActionErr] = useState<string | null>(null);
  const drawerRef = useRef<HTMLElement>(null);
  const groupOptsQuery = useGroupOptions(drawerOpen ? (editing?.name ?? null) : null);

  useEffect(() => {
    drawerRef.current?.toggleAttribute('inert', !drawerOpen);
  }, [drawerOpen]);

  const models: UnifiedModelVM[] = useMemo(() => modelsQuery.data ?? [], [modelsQuery.data]);

  const vendorOptions = useMemo(
    () => Array.from(new Set(models.map((m) => m.vendor).filter((v) => v !== '—'))),
    [models],
  );

  const filteredModels = useMemo(() => {
    return models.filter((m) => {
      if (fVendor && m.vendor !== fVendor) return false;
      if (fState) {
        const lab = !m.onSquare ? '未上架' : m.enabled ? '已上架' : '已下架';
        if (lab !== fState) return false;
      }
      if (fSearch) {
        const query = fSearch.toLowerCase();
        if (!m.name.toLowerCase().includes(query) && !m.displayName?.toLowerCase().includes(query)) return false;
      }
      return true;
    });
  }, [models, fVendor, fState, fSearch]);

  /* ── 抽屉开关 ── */
  function openShelve(m: UnifiedModelVM) {
    setEditing(m);
    setFormErr(null);
    setActionErr(null);
    setForm({
      displayName: m.displayName ?? '',
      basePriceRatio: m.basePriceRatio != null ? String(m.basePriceRatio) : '1',
      description: m.description ?? '',
      enabled: m.onSquare ? m.enabled : true,
      groupIds: m.groups.map((g) => g.id),
    });
    setDrawerOpen(true);
  }
  function closeDrawer() { setDrawerOpen(false); }

  function toggleGroup(id: number) {
    setForm((f) => ({
      ...f,
      groupIds: f.groupIds.includes(id) ? f.groupIds.filter((x) => x !== id) : [...f.groupIds, id],
    }));
  }

  async function handleSave() {
    setFormErr(null);
    if (!editing) return;
    const name = editing.name;
    const ratio = Number(form.basePriceRatio);
    if (Number.isNaN(ratio) || ratio < 0) { setFormErr('基准价倍率非法'); return; }
    if (form.groupIds.length === 0) { setFormErr('至少选择一个价格与供货组'); return; }
    try {
      await shelveMut.mutateAsync({
        modelName: name,
        displayName: form.displayName.trim() || undefined,
        basePriceRatio: ratio,
        description: form.description.trim() || undefined,
        enabled: form.enabled,
        groupIds: form.groupIds,
      });
      setDrawerOpen(false);
    } catch (e) {
      setFormErr(e instanceof Error ? e.message : '保存失败，请稍后重试');
    }
  }

  async function handleUnshelve(m: UnifiedModelVM) {
    if (m.publicModelId == null) return;
    if (!window.confirm(`确认下架模型「${m.name}」？下架后客户将无法继续调用。`)) return;
    setActionErr(null);
    try {
      await unshelveMut.mutateAsync(m.publicModelId);
    } catch (e) {
      setActionErr(e instanceof ApiError ? e.message : '下架失败，请稍后重试');
    }
  }

  const saving = shelveMut.isPending;

  return (
    <AppShell
      activeId="models"
      title="模型广场"
      crumb={['管理后台', '资源管理', '模型广场']}
    >
      <section className={`${styles.toolbar} nx-fade`}>
        <select
          className={styles.sel}
          aria-label="按供应商筛选"
          value={fVendor}
          onChange={(e) => setFVendor(e.target.value)}
        >
          <option value="">全部供应商</option>
          {vendorOptions.map((vendor) => <option key={vendor}>{vendor}</option>)}
        </select>
        <select
          className={styles.sel}
          aria-label="按广场状态筛选"
          value={fState}
          onChange={(e) => setFState(e.target.value)}
        >
          <option value="">全部状态</option>
          <option>已上架</option>
          <option>已下架</option>
          <option>未上架</option>
        </select>
        <input
          className={styles.srch}
          type="search"
          placeholder="搜索模型 ID / 展示名"
          value={fSearch}
          onChange={(e) => setFSearch(e.target.value)}
        />
      </section>

      {actionErr ? <div className={styles.actionError} role="alert">{actionErr}</div> : null}

      <section className={`${styles.tableCard} nx-fade`}>
        <div className={`${styles.tableWrap} ${styles.tableWrapWide}`}>
          <table>
            <thead>
              <tr>
                <th>模型 ID</th>
                <th>供应商</th>
                <th>广场状态</th>
                <th>基准价倍率</th>
                <th>价格与供货组</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              <StateRow
                colSpan={6}
                loading={modelsQuery.isLoading}
                error={modelsQuery.error}
                empty={filteredModels.length === 0}
              />
              {filteredModels.map((model) => (
                <tr key={model.name}>
                  <td className={styles.cellmono}>
                    {model.name}
                    {model.displayName ? (
                      <div className={`muted ${styles.dispSub}`}>{model.displayName}</div>
                    ) : null}
                    <div className={styles.mobileSquareStatus}>
                      <SquareBadge on={model.onSquare} enabled={model.enabled} />
                    </div>
                  </td>
                  <td className="muted">{model.vendor}</td>
                  <td><SquareBadge on={model.onSquare} enabled={model.enabled} /></td>
                  <td className={styles.cellmono}>
                    {model.basePriceRatio != null ? `×${model.basePriceRatio.toFixed(2)}` : '—'}
                  </td>
                  <td><GroupsCell groups={model.groups} /></td>
                  <td>
                    <div className={styles.rowActs}>
                      {model.onSquare ? (
                        <>
                          <button type="button" onClick={() => openShelve(model)}>配置</button>
                          {model.enabled ? (
                            <button
                              type="button"
                              className={styles.dang}
                              onClick={() => void handleUnshelve(model)}
                              disabled={unshelveMut.isPending}
                            >
                              下架
                            </button>
                          ) : null}
                        </>
                      ) : (
                        <button type="button" onClick={() => openShelve(model)}>上架</button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className={styles.pager}>
          <span>
            共 {filteredModels.length} 个模型 · 已上架 {models.filter((model) => model.onSquare && model.enabled).length}
          </span>
        </div>
      </section>

      <div className={`${styles.drawerScrim}${drawerOpen ? ' ' + styles.on : ''}`} onClick={closeDrawer} />
      <aside
        ref={drawerRef}
        className={`${styles.drawer}${drawerOpen ? ' ' + styles.on : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="model-marketplace-drawer-title"
        aria-hidden={!drawerOpen}
      >
        <div className={styles.drawerHead}>
          <h2 id="model-marketplace-drawer-title" className={styles.drawerTitle}>
            {editing?.onSquare ? '配置模型商品' : '上架模型'}
          </h2>
          <button type="button" className={styles.drawerX} onClick={closeDrawer} aria-label="关闭">×</button>
        </div>
        <div className={styles.drawerBody}>
          <div>
            <label className="field-label">模型 ID</label>
            <input
              className={`input ${styles.cellmono}`}
              value={editing?.name ?? ''}
              disabled
            />
          </div>
          <div style={{ marginTop: 'var(--space-3)' }}>
            <label className="field-label">展示名</label>
            <input
              className="input"
              placeholder="留空使用模型 ID"
              value={form.displayName}
              onChange={(e) => setForm((f) => ({ ...f, displayName: e.target.value }))}
            />
          </div>
          <div style={{ marginTop: 'var(--space-3)' }}>
            <label className="field-label">基准价倍率</label>
            <input
              className={`input ${styles.cellmono}`}
              value={form.basePriceRatio}
              inputMode="decimal"
              onChange={(e) => setForm((f) => ({ ...f, basePriceRatio: e.target.value }))}
            />
          </div>
          <div style={{ marginTop: 'var(--space-3)' }}>
            <label className="field-label">描述</label>
            <input
              className="input"
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            />
          </div>
          <div style={{ marginTop: 'var(--space-4)' }}>
            <label className="field-label">
              价格与供货组 <span className="muted">（已选 {form.groupIds.length}）</span>
            </label>
            {groupOptsQuery.isLoading ? (
              <div className={styles.fieldHint}>加载中…</div>
            ) : groupOptsQuery.isError ? (
              <div className={styles.actionError} role="alert">价格与供货组加载失败，请关闭后重试</div>
            ) : (groupOptsQuery.data ?? []).length === 0 ? (
              <div className={styles.fieldHint}>暂无价格与供货组</div>
            ) : (
              <div className={styles.groupPicker}>
                {(groupOptsQuery.data ?? []).map((g) => {
                  const checked = form.groupIds.includes(g.id);
                  return (
                    <label key={g.id} className={`${styles.groupOpt}${checked ? ' ' + styles.groupOptOn : ''}`}>
                      <input type="checkbox" checked={checked} onChange={() => toggleGroup(g.id)} />
                      <span>{g.name}</span>
                      <span className={`${styles.cellmono} muted`}>×{Number(g.ratio).toFixed(2)}</span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>
          <div className={styles.swRow} style={{ marginTop: 'var(--space-4)' }}>
            <label className="field-label" style={{ margin: 0 }}>启用模型商品</label>
            <label className="switch">
              <input
                type="checkbox"
                checked={form.enabled}
                onChange={(e) => setForm((f) => ({ ...f, enabled: e.target.checked }))}
              />
              <span className="track" />
              <span className="thumb" />
            </label>
          </div>
          {formErr && (
            <div className={styles.actionError} role="alert">
              {formErr}
            </div>
          )}
        </div>
        <div className={styles.drawerFoot}>
          <Button variant="ghost" onClick={closeDrawer}>取消</Button>
          <Button variant="primary" onClick={handleSave} disabled={saving}>
            {saving ? '保存中…' : (editing?.onSquare ? '保存' : '确认上架')}
          </Button>
        </div>
      </aside>
    </AppShell>
  );
}
