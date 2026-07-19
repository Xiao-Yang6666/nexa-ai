'use client';

import { useEffect, useRef, useState } from 'react';
import { AppShell } from '@/features/shell';
import {
  useTokens,
  useCreateToken,
  useDeleteToken,
  useToggleToken,
  useTokenKey,
  useUserGroups,
  type TokenRowVM,
  type GroupOptionVM,
} from '../model/token.model';
import type { TokenCreateRequest } from '@/shared/api';
import { neutralExampleModel, resolveTokenExpiry, type TokenExpiryOption } from '../model/token-form.model';
import styles from './KeysPage.module.css';

const configuredApiBase = process.env.NEXT_PUBLIC_API_BASE?.trim() || 'http://localhost:8080';
const apiBase = configuredApiBase.replace(/\/+$/, '');
const BASE_URL = apiBase.endsWith('/v1') ? apiBase : `${apiBase}/v1`;

type ChatProtocol = 'openai' | 'anthropic';

const CHAT_PROTOCOLS: ReadonlyArray<{
  id: ChatProtocol;
  label: string;
  endpoint: string;
}> = [
  { id: 'openai', label: 'OpenAI Chat Completions', endpoint: '/chat/completions' },
  { id: 'anthropic', label: 'Claude Messages', endpoint: '/messages' },
];

/** 生成 Chat Completions / Claude Messages cURL 示例文本。 */
function curlText(proto: ChatProtocol, key: string, model: string): string {
  if (proto === 'anthropic') {
    return [
      `curl ${BASE_URL}/messages \\`,
      `  -H "x-api-key: ${key}" \\`,
      `  -H "anthropic-version: 2023-06-01" \\`,
      `  -H "content-type: application/json" \\`,
      `  -d '{"model":"${model}","max_tokens":1024,"messages":[{"role":"user","content":"你好"}]}'`,
    ].join('\n');
  }
  return [
    `curl ${BASE_URL}/chat/completions \\`,
    `  -H "Authorization: Bearer ${key}" \\`,
    `  -H "Content-Type: application/json" \\`,
    `  -d '{"model":"${model}","messages":[{"role":"user","content":"你好"}]}'`,
  ].join('\n');
}

/** 单行 + 接入信息展开。 */
function KeyRow({
  row,
  groupOption,
  onToggle,
  onDelete,
}: {
  row: TokenRowVM;
  groupOption?: GroupOptionVM;
  onToggle: (id: number, enable: boolean) => void;
  onDelete: (id: number) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [keyCopied, setKeyCopied] = useState(false);
  const [copiedProtocol, setCopiedProtocol] = useState<ChatProtocol | null>(null);
  const [revealed, setRevealed] = useState<string | null>(null);
  const [rowError, setRowError] = useState('');
  const reveal = useTokenKey();
  const exampleModel = neutralExampleModel(groupOption?.models);

  const displayKey = revealed ?? row.keyMasked;

  const doReveal = async () => {
    if (revealed) {
      setRevealed(null);
      return;
    }
    try {
      setRowError('');
      const plain = await reveal.mutateAsync(row.id);
      setRevealed(plain);
    } catch (error) {
      setRowError(error instanceof Error ? error.message : '读取密钥失败，请重试');
    }
  };

  const copyKey = async () => {
    try {
      setRowError('');
      // 复制必须是明文：未揭示时先拉明文再写剪贴板（旧实现会复制脱敏值，等于复制了错的 key）。
      let k = revealed;
      if (!k) {
        k = await reveal.mutateAsync(row.id);
        setRevealed(k);
      }
      await navigator.clipboard.writeText(k);
      setKeyCopied(true);
      setTimeout(() => setKeyCopied(false), 1200);
    } catch (error) {
      setRowError(error instanceof Error ? error.message : '复制密钥失败，请重试');
    }
  };

  const totalLabel = row.unlimited
    ? '不限'
    : `$${(row.totalUsd ?? 0).toFixed(2)}`;
  const usedLabel = `$${row.usedUsd.toFixed(2)}/${totalLabel}`;

  const copyCurl = async (protocol: ChatProtocol) => {
    try {
      setRowError('');
      // 同样确保 cURL 里嵌的是明文 key（否则示例不可用）。
      let k = revealed;
      if (!k) {
        k = await reveal.mutateAsync(row.id);
        setRevealed(k);
      }
      await navigator.clipboard.writeText(curlText(protocol, k, exampleModel));
      setCopiedProtocol(protocol);
      setTimeout(() => {
        setCopiedProtocol((current) => current === protocol ? null : current);
      }, 1200);
    } catch (error) {
      setRowError(error instanceof Error ? error.message : '复制接入示例失败，请重试');
    }
  };

  return (
    <>
      <tr className={styles.rowExpandable} onClick={() => setExpanded((v) => !v)}>
        <td style={{ color: 'var(--color-text)', fontWeight: 'var(--fw-medium)' }}>{row.name}</td>
        <td className={styles.keyprefix}>
          <span className={styles.mobileLabel}>Key</span>
          <code className={styles.keycell}>{displayKey}</code>
        </td>
        <td>
          <span className={`badge ${row.badgeClass}`}>
            <span className="dot" style={{ background: `var(${row.dotVar})` }} />
            {row.stateLabel}
          </span>
        </td>
        <td>
          <span className={`${styles.grpPill} ${styles.free}`}>
            {groupOption?.name || row.group}
            <span className={styles.disc}>
              {groupOption ? `×${groupOption.ratio.toFixed(2)}` : row.group}
            </span>
          </span>
        </td>
        <td>
          <div className={styles.prog}>
            <div className={styles.progTrack}>
              <div
                className={`${styles.progFill} ${row.progTone ? styles[row.progTone] : ''}`}
                style={{ width: `${row.unlimited ? 0 : row.pct}%` }}
              />
            </div>
            <span className={styles.progTxt}>{usedLabel}</span>
          </div>
        </td>
        <td className="mono-num">{row.createdAt}</td>
        <td className="muted">{row.accessedAt}</td>
        <td onClick={(e) => e.stopPropagation()}>
          <div className={styles.rowacts}>
            <button
              className={styles.iconact}
              type="button"
              title={revealed ? '隐藏明文' : '显示明文'}
              aria-label={revealed ? '隐藏密钥明文' : '显示密钥明文'}
              onClick={doReveal}
              disabled={reveal.isPending}
            >
              {revealed ? (
                <svg viewBox="0 0 24 24" width={16} height={16} fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
                  <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                  <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                  <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
                  <line x1="1" y1="1" x2="23" y2="23" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" width={16} height={16} fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
                  <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                  <circle cx="12" cy="12" r="3" />
                </svg>
              )}
            </button>
            <button
              className={styles.iconact}
              type="button"
              title="复制密钥"
              aria-label="复制密钥"
              onClick={copyKey}
            >
              {keyCopied ? (
                <svg viewBox="0 0 24 24" width={16} height={16} fill="none" stroke="var(--color-success)" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" width={16} height={16} fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
                  <rect x="9" y="9" width="13" height="13" rx="2" />
                  <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                </svg>
              )}
            </button>
            <button
              className={styles.iconact}
              type="button"
              title={row.enabled ? '禁用' : '启用'}
              aria-label={row.enabled ? '禁用密钥' : '启用密钥'}
              onClick={() => onToggle(row.id, !row.enabled)}
            >
              {row.enabled ? (
                <svg viewBox="0 0 24 24" width={16} height={16} fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="8" />
                  <path d="M6 6l12 12" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" width={16} height={16} fill="none" stroke="var(--color-success)" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="8" />
                  <path d="M8 12l3 3 5-6" />
                </svg>
              )}
            </button>
            <button className={`${styles.iconact} ${styles.dan}`} type="button" title="删除" aria-label="删除密钥" onClick={() => onDelete(row.id)}>
              <svg viewBox="0 0 24 24" width={16} height={16} fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 7h14" />
                <path d="M9 7V5h6v2" />
                <path d="M7 7l1 13h8l1-13" />
              </svg>
            </button>
            <button
              className={`${styles.iconact} ${styles.detailsAction}`}
              type="button"
              title={expanded ? '收起接入信息' : '展开接入信息'}
              aria-label={expanded ? '收起接入信息' : '展开接入信息'}
              aria-expanded={expanded}
              onClick={() => setExpanded((current) => !current)}
            >
              <svg viewBox="0 0 24 24" width={16} height={16} fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d={expanded ? 'm6 15 6-6 6 6' : 'm6 9 6 6 6-6'} />
              </svg>
            </button>
          </div>
        </td>
      </tr>
      {expanded ? (
        <tr className={styles.expandRow}>
          <td colSpan={8}>
            <div className={styles.access}>
              <div className={styles.accessLine}>
                <span className={styles.lbl}>base_url</span>
                <span className={styles.codepill}>{BASE_URL}</span>
                <span className={styles.lbl}>密钥</span>
                <span className={styles.codepill} style={{ fontFamily: 'var(--ff-mono)' }}>{displayKey}</span>
                {revealed ? (
                  <button className="btn btn-sec btn-sm" type="button" onClick={() => setRevealed(null)}>
                    隐藏明文
                  </button>
                ) : null}
              </div>
              <div className={styles.accessLine}>
                <span className={styles.lbl}>支持端点</span>
              </div>
              <div className={styles.epts}>
                {CHAT_PROTOCOLS.map((protocol) => (
                  <div className={styles.ept} key={protocol.id}>
                    <span className="badge b-suc">
                      <span className="dot" style={{ background: 'var(--color-success)' }} />
                      {protocol.label}
                    </span>
                    <span className={styles.epPath}>POST {BASE_URL}{protocol.endpoint}</span>
                  </div>
                ))}
              </div>
              <div className={styles.universal}>
                <svg viewBox="0 0 24 24" width={14} height={14} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                  <path d="M5 12l5 5L20 7" />
                </svg>
                一个 key 两种协议通用，按你客户端 SDK 的协议选端点即可。
              </div>
              <div className={styles.curlGrid} aria-label="多协议接入示例">
                {CHAT_PROTOCOLS.map((protocol) => (
                  <section className={styles.curlExample} key={protocol.id}>
                    <h4>{protocol.label}</h4>
                    <div className={styles.curlBlock}>
                      <button
                        className={styles.copybtn}
                        type="button"
                        onClick={() => copyCurl(protocol.id)}
                        aria-label={`复制 ${protocol.label} cURL`}
                      >
                        {copiedProtocol === protocol.id ? '已复制' : '复制'}
                      </button>
                      <pre>{curlText(protocol.id, displayKey, exampleModel)}</pre>
                    </div>
                  </section>
                ))}
              </div>
            </div>
          </td>
        </tr>
      ) : null}
      {rowError ? (
        <tr className={styles.expandRow}>
          <td colSpan={8}><div className={styles.mutationError} role="alert">{rowError}</div></td>
        </tr>
      ) : null}
    </>
  );
}

/** 创建抽屉表单。 */
function CreateDrawer({
  open,
  onClose,
  onSubmit,
  isSubmitting,
  groups,
  groupsLoading,
  groupsError,
  onRetryGroups,
}: {
  open: boolean;
  onClose: () => void;
  onSubmit: (req: TokenCreateRequest) => void;
  isSubmitting: boolean;
  groups: GroupOptionVM[];
  groupsLoading: boolean;
  groupsError: boolean;
  onRetryGroups: () => void;
}) {
  const [name, setName] = useState('');
  const [limit, setLimit] = useState('500');
  const [unlimited, setUnlimited] = useState(false);
  const [expired, setExpired] = useState<TokenExpiryOption>('never');
  const [group, setGroup] = useState('');
  const drawerRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    drawerRef.current?.toggleAttribute('inert', !open);
  }, [open]);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusFrame = requestAnimationFrame(() => closeRef.current?.focus());

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab' || !drawerRef.current) return;

      const focusable = Array.from(
        drawerRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || !drawerRef.current.contains(document.activeElement))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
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

  useEffect(() => {
    if (!group && groups.length > 0) setGroup(groups[0].code);
  }, [group, groups]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !group) return;
    const req: TokenCreateRequest = {
      name: name.trim(),
      group,
      unlimited_quota: unlimited,
      remain_quota: unlimited ? undefined : Math.max(0, Math.round(Number(limit) || 0)) * 500_000,
      expired_time: resolveTokenExpiry(expired),
    };
    onSubmit(req);
  };

  return (
    <>
      <div
        className={`${styles.drawerScrim} ${open ? styles.open : ''}`}
        aria-hidden="true"
        onClick={onClose}
      />
      <aside
        ref={drawerRef}
        className={`${styles.drawer} ${open ? styles.open : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-key-title"
        aria-hidden={!open}
      >
        <form onSubmit={submit} className={styles.drawerForm}>
          <div className={styles.drawerHead}>
            <h3 id="create-key-title">创建 API 密钥</h3>
            <button
              ref={closeRef}
              className={styles.iconact}
              type="button"
              aria-label="关闭"
              onClick={onClose}
            >
              <svg viewBox="0 0 24 24" width={18} height={18} fill="none" stroke="currentColor" strokeWidth={1.8}>
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>
          <div className={styles.drawerBody}>
            <div className={styles.fld}>
              <label className="field-label">
                密钥名称 <span className="field-req">*</span>
              </label>
              <input
                className="input"
                placeholder="如：生产环境-后端服务"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            <div className={styles.fld}>
              <label className="field-label">
                模型方案 <span className="field-req">*</span>
              </label>
              <select
                className="input"
                value={group}
                onChange={(e) => setGroup(e.target.value)}
                disabled={groupsLoading || groupsError || groups.length === 0}
                required
              >
                {groupsLoading ? (
                  <option value="">加载模型方案中…</option>
                ) : groupsError ? (
                  <option value="">模型方案加载失败</option>
                ) : groups.length === 0 ? (
                  <option value="">暂无可用模型方案</option>
                ) : (
                  groups.map((g) => (
                    <option key={g.code} value={g.code}>
                      {g.name}（{g.code} · ×{g.ratio.toFixed(2)}）
                    </option>
                  ))
                )}
              </select>
              {groupsError ? (
                <div className={styles.mutationError} role="alert">
                  模型方案加载失败。<button type="button" onClick={onRetryGroups}>重试</button>
                </div>
              ) : <div className="field-hint">模型方案决定可用模型与计费倍率</div>}
            </div>
            <div className={styles.fld}>
              <label className="field-label">额度上限（USD）</label>
              <div className={styles.chiprow}>
                <label className={styles.chk}>
                  <input
                    type="checkbox"
                    checked={unlimited}
                    onChange={(e) => setUnlimited(e.target.checked)}
                  />
                  不限额度
                </label>
              </div>
              <input
                className="input mono-num"
                type="number"
                min="0"
                step="1"
                value={limit}
                onChange={(e) => setLimit(e.target.value)}
                disabled={unlimited}
                style={{ marginTop: 'var(--space-2)' }}
              />
              <div className="field-hint">达到额度上限后，密钥将自动暂停。</div>
            </div>
            <div className={styles.fld}>
              <label className="field-label">过期时间</label>
              <select
                className="input"
                value={expired}
                onChange={(e) => setExpired(e.target.value as TokenExpiryOption)}
              >
                <option value="never">永不过期</option>
                <option value="30d">30 天后</option>
                <option value="90d">90 天后</option>
              </select>
            </div>
            <div className={styles.noticeBox}>
              密钥明文仅在主动揭示时显示，请勿通过不可信渠道分享。
            </div>
          </div>
          <div className={styles.drawerFoot}>
            <button className="btn btn-sec" type="button" onClick={onClose}>
              取消
            </button>
            <button className="btn btn-primary" type="submit" disabled={isSubmitting || !name.trim() || !group}>
              {isSubmitting ? '生成中…' : '生成密钥'}
            </button>
          </div>
        </form>
      </aside>
    </>
  );
}

/**
 * KeysPage — API 密钥（S6 console/keys.html 工程化）。
 *
 * 接 GET /api/token/（F-3002）拉令牌列表（key 已脱敏），创建走 POST /api/token/（F-3001），
 * 删除/启用/禁用走 DELETE /api/token/{id} / PUT /api/token/，明文走 POST /api/token/{id}/key。
 * 客户端零泄露：TokenUserView 无成本/利润/上游字段；本页仅展示用量额度（USD 换算）。
 * 含 loading/empty/error 各态 + 接入信息展开 + 协议 cURL 切换 + 二次确认弹窗 + 明文受控显示。
 */
export function KeysPage() {
  const { data, isLoading, isError, refetch } = useTokens(1, 50);
  const create = useCreateToken();
  const toggle = useToggleToken();
  const del = useDeleteToken();
  const { data: groups, isLoading: groupsLoading, isError: groupsError, refetch: refetchGroups } = useUserGroups();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [confirm, setConfirm] = useState<{ kind: 'delete' | 'toggle'; id: number; name: string; enable?: boolean } | null>(null);
  const [actionError, setActionError] = useState('');

  const onCreate = async (req: TokenCreateRequest) => {
    setActionError('');
    try {
      await create.mutateAsync(req);
      setDrawerOpen(false);
      await refetch();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : '创建密钥失败，请重试');
    }
  };

  const onConfirm = async () => {
    if (!confirm) return;
    setActionError('');
    try {
      if (confirm.kind === 'delete') await del.mutateAsync(confirm.id);
      if (confirm.kind === 'toggle') await toggle.mutateAsync({ id: confirm.id, enable: !!confirm.enable });
      setConfirm(null);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : '密钥操作失败，请重试');
    }
  };

  const actions = (
    <button className="btn btn-primary" type="button" onClick={() => setDrawerOpen(true)}>
      创建密钥
    </button>
  );

  return (
    <AppShell activeId="keys" title="API 密钥" crumb={['控制台', 'API 密钥']} actions={actions}>
      {actionError ? <div className={styles.mutationError} role="alert">{actionError}</div> : null}
      <div className={`${styles.tableCard} nx-fade`}>
        <div className={styles.tableWrap}>
          <table>
            <thead>
              <tr>
                <th>密钥名</th>
                <th>Key</th>
                <th>状态</th>
                <th>模型方案</th>
                <th>已用额度</th>
                <th>创建时间</th>
                <th>最后使用</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={8} className={styles.stateCell}>
                    加载中…
                  </td>
                </tr>
              ) : isError ? (
                <tr>
                  <td colSpan={8} className={styles.stateCell}>
                    密钥列表加载失败，
                    <a className={styles.errLink} onClick={() => refetch()}>
                      重试
                    </a>
                  </td>
                </tr>
              ) : !data?.rows?.length ? (
                <tr>
                  <td colSpan={8} className={styles.stateCell}>
                    暂无 API 密钥。
                  </td>
                </tr>
              ) : (
                data.rows.map((r) => (
                  <KeyRow
                    key={r.id}
                    row={r}
                    groupOption={(groups ?? []).find((group) => group.code === r.group)}
                    onToggle={(id, enable) =>
                      setConfirm({ kind: 'toggle', id, name: r.name, enable })
                    }
                    onDelete={(id) =>
                      setConfirm({ kind: 'delete', id, name: r.name })
                    }
                  />
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className={styles.pager}>
          <span>
            共 <b style={{ color: 'var(--color-text)' }}>{data?.total ?? 0}</b> 个密钥
          </span>
        </div>
      </div>

      <CreateDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        onSubmit={onCreate}
        isSubmitting={create.isPending}
        groups={groups ?? []}
        groupsLoading={groupsLoading}
        groupsError={groupsError}
        onRetryGroups={() => void refetchGroups()}
      />

      {confirm ? (
        <div className={`${styles.modalScrim} ${styles.open}`} onClick={() => setConfirm(null)}>
          <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
            <h3>
              {confirm.kind === 'delete'
                ? '删除密钥？'
                : confirm.enable
                ? '启用密钥？'
                : '禁用密钥？'}
            </h3>
            <p>
              {confirm.kind === 'delete'
                ? `删除「${confirm.name}」后无法恢复，使用此密钥的所有请求将立即失败。`
                : confirm.enable
                ? `启用「${confirm.name}」后该密钥可立即用于调用 API。`
                : `禁用「${confirm.name}」后使用此密钥的请求将立即返回 401，可随时重新启用。`}
            </p>
            <div className={styles.modalActs}>
              <button className="btn btn-sec" type="button" onClick={() => setConfirm(null)}>
                取消
              </button>
              <button
                className={confirm.kind === 'delete' || !confirm.enable ? 'btn btn-danger' : 'btn btn-primary'}
                type="button"
                onClick={() => void onConfirm()}
                disabled={del.isPending || toggle.isPending}
              >
                确认
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </AppShell>
  );
}
