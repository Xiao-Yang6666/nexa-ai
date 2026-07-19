'use client';

import { useEffect, useRef, useState, useMemo } from 'react';
import { AppShell } from '@/features/shell';
import { Button } from '@/shared/ui';
import {
  useAdminUsers,
  useUpdateAdminUser,
  type UserRole,
  type UserRowVM,
} from '@/features/account/model/users-admin.model';
import { UserBalanceModal } from './UserBalanceModal';
import { updateBalanceUser } from '@/features/account/model/balance-state';
import {
  useModelGroups,
  useUserModelGroups,
  useSetUserModelGroups,
} from '@/features/modelgroup';
import styles from './UsersAdminPage.module.css';

const ROLE_MAP: Record<UserRole, { cls: string; lab: string }> = {
  root: { cls: styles.bRoot, lab: 'root' },
  admin: { cls: styles.bAdmin, lab: 'admin' },
  common: { cls: 'b-neutral', lab: 'common' },
};

interface UserEditForm {
  displayName: string;
  email: string;
  group: string;
  remark: string;
  status: 'on' | 'ban';
  discountRatio: string;
}

const INIT_USER_EDIT: UserEditForm = {
  displayName: '',
  email: '',
  group: 'default',
  remark: '',
  status: 'on',
  discountRatio: '1',
};

function QuotaCell({ q, used }: { q: number; used: number }) {
  const pct = q > 0 ? Math.min(Math.round((used / q) * 100), 100) : 0;
  const cls = pct >= 95 ? styles.dang : pct >= 80 ? styles.warn : '';
  return (
    <div className={styles.quota}>
      <span className={styles.barMini}>
        <i className={cls} style={{ width: `${pct}%` }} />
      </span>
      <span className={styles.quotaTxt}>
        ${used.toFixed(2)} / ${q.toFixed(2)}
      </span>
    </div>
  );
}

const PAGE_SIZE = 20;

export function UsersAdminPage() {
  const [fRole, setFRole] = useState('');
  const [fStatus, setFStatus] = useState('');
  const [fGroup, setFGroup] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const drawerRef = useRef<HTMLElement>(null);
  const drawerCloseRef = useRef<HTMLButtonElement>(null);
  const [drawerUser, setDrawerUser] = useState<{ id: number; name: string; mode: 'manage' | 'edit' } | null>(null);
  const [editForm, setEditForm] = useState<UserEditForm>(INIT_USER_EDIT);
  const [editErr, setEditErr] = useState<string | null>(null);
  const [editModelGroupDraft, setEditModelGroupDraft] = useState<Set<string> | null>(null);
  /** 余额管理弹窗目标用户（null=关闭）。 */
  const [balanceUser, setBalanceUser] = useState<{ id: number; name: string; balanceUsd: number } | null>(null);
  const groupCatalogQuery = useModelGroups();
  const editUserId = drawerUser?.mode === 'edit' ? drawerUser.id : null;
  const editUserGroupsQuery = useUserModelGroups(editUserId);
  const setEditUserGroupsMutation = useSetUserModelGroups();
  const editPrivateGroups = useMemo(
    () => (groupCatalogQuery.data ?? []).filter((group) => group.policy === 'PRIVATE'),
    [groupCatalogQuery.data],
  );
  const editAuthorizedCodes = useMemo(
    () => editModelGroupDraft ?? new Set((editUserGroupsQuery.data ?? []).map((group) => group.code)),
    [editModelGroupDraft, editUserGroupsQuery.data],
  );

  useEffect(() => {
    drawerRef.current?.toggleAttribute('inert', !drawerOpen);
    if (!drawerOpen) return;
    drawerCloseRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen]);

  // 真后端：GET /api/user/?page&page_size（分页在服务端）。
  const { data, isLoading, isError, error } = useAdminUsers({ page, page_size: PAGE_SIZE });
  const allRows = useMemo(() => data?.rows ?? [], [data]);
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const updateUserMutation = useUpdateAdminUser();

  // 客户端二次筛选（角色/状态/分组/关键词）——服务端分页之上的本页过滤。
  const filtered = useMemo(() => {
    return allRows.filter((u) => {
      if (fRole && u.role !== fRole) return false;
      if (fStatus === '启用' && u.status !== 'on') return false;
      if (fStatus === '封禁' && u.status !== 'ban') return false;
      if (fGroup && u.group !== fGroup) return false;
      if (search) {
        const q = search.toLowerCase();
        if (
          !u.username.toLowerCase().includes(q) &&
          !u.email.toLowerCase().includes(q) &&
          !String(u.id).includes(q)
        )
          return false;
      }
      return true;
    });
  }, [allRows, fRole, fStatus, fGroup, search]);

  const openDrawer = (mode: 'manage' | 'edit', user: UserRowVM) => {
    setDrawerUser({ id: user?.id ?? 0, name: user?.username ?? '', mode });
    setEditErr(null);
    setEditModelGroupDraft(null);
    if (mode === 'edit' && user) {
      setEditForm({
        displayName: user.displayName,
        email: user.email,
        group: user.group,
        remark: user.remark,
        status: user.status,
        discountRatio: String(user.discountRatio),
      });
    }
    setDrawerOpen(true);
  };
  const closeDrawer = () => setDrawerOpen(false);

  const toggleEditModelGroup = (code: string) => {
    const next = new Set(editAuthorizedCodes);
    if (next.has(code)) next.delete(code);
    else next.add(code);
    setEditModelGroupDraft(next);
  };

  const saveUserEdit = async () => {
    if (!drawerUser || drawerUser.mode !== 'edit') return;
    if (editUserGroupsQuery.isLoading || groupCatalogQuery.isLoading) {
      setEditErr('价格与供货组授权仍在加载，请稍后再保存');
      return;
    }
    if (editUserGroupsQuery.isError || groupCatalogQuery.isError) {
      setEditErr('价格与供货组授权加载失败，无法安全提交完整变更');
      return;
    }
    const discountRatio = Number(editForm.discountRatio);
    if (!Number.isFinite(discountRatio) || discountRatio < 0) {
      setEditErr('用户折扣倍率必须是大于等于 0 的数字');
      return;
    }
    setEditErr(null);
    try {
      await Promise.all([
        updateUserMutation.mutateAsync({
          id: drawerUser.id,
          display_name: editForm.displayName,
          email: editForm.email,
          group: editForm.group,
          remark: editForm.remark,
          status: editForm.status === 'on' ? 1 : 2,
          discount_ratio: discountRatio,
        }),
        setEditUserGroupsMutation.mutateAsync({
          userId: drawerUser.id,
          codes: Array.from(editAuthorizedCodes),
        }),
      ]);
      setDrawerOpen(false);
    } catch (e) {
      setEditErr(
        e instanceof Error
          ? `完整变更保存失败：${e.message}`
          : '完整变更保存失败，请检查资料与价格及供货组授权后重试',
      );
    }
  };

  return (
    <AppShell
      activeId="users"
      title="用户管理"
      crumb={['管理后台', '资源管理', '用户管理']}
    >
      {/* FilterBar */}
      <section className={`${styles.filterbar} nx-fade`}>
        <select
          className={styles.sel}
          aria-label="按用户角色筛选"
          value={fRole}
          onChange={(e) => setFRole(e.target.value)}
        >
          <option value="">全部角色</option>
          <option value="root">root</option>
          <option value="admin">admin</option>
          <option value="common">common</option>
        </select>
        <select
          className={styles.sel}
          aria-label="按用户状态筛选"
          value={fStatus}
          onChange={(e) => setFStatus(e.target.value)}
        >
          <option value="">全部状态</option>
          <option>启用</option>
          <option>封禁</option>
        </select>
        <select
          className={styles.sel}
          aria-label="按价格与供货组筛选"
          value={fGroup}
          onChange={(e) => setFGroup(e.target.value)}
          disabled={groupCatalogQuery.isLoading || groupCatalogQuery.isError}
        >
          <option value="">{groupCatalogQuery.isError ? '价格与供货组加载失败' : '全部价格与供货组'}</option>
          {groupCatalogQuery.isError && fGroup && <option value={fGroup}>{fGroup}</option>}
          {(groupCatalogQuery.data ?? []).map((group) => (
            <option key={group.code} value={group.code}>{group.name} ({group.code})</option>
          ))}
        </select>
        <input
          className={styles.srch}
          type="search"
          placeholder="筛选当前页用户名 / 邮箱 / ID"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <span className={styles.filterScope}>仅筛选当前页</span>
      </section>

      {/* Table */}
      <section className={`${styles.tableCard} nx-fade`}>
        <div className={styles.tableWrap}>
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>用户名</th>
                <th>角色</th>
                <th>状态</th>
                <th>分组</th>
                <th>用户折扣倍率</th>
                <th>额度 / 已用</th>
                <th>邀请数</th>
                <th>注册时间</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={10} style={{ textAlign: 'center', padding: 'var(--space-6)', color: 'var(--color-text-secondary)' }}>
                    加载中…
                  </td>
                </tr>
              ) : isError ? (
                <tr>
                  <td colSpan={10} style={{ textAlign: 'center', padding: 'var(--space-6)', color: 'var(--color-danger)' }}>
                    加载失败：{error instanceof Error ? error.message : '请求出错'}
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={10} style={{ textAlign: 'center', padding: 'var(--space-6)', color: 'var(--color-text-secondary)' }}>
                    无匹配用户
                  </td>
                </tr>
              ) : (
                filtered.map((u) => {
                  const rm = ROLE_MAP[u.role];
                  return (
                    <tr key={u.id}>
                      <td className="mono-num muted">{u.id}</td>
                      <td>{u.username}</td>
                      <td>
                        <span className={`badge ${rm.cls}`}>{rm.lab}</span>
                      </td>
                      <td>
                        {u.status === 'on' ? (
                          <span className="badge b-suc">
                            <span className="dot" style={{ background: 'var(--color-success)' }} />
                            启用
                          </span>
                        ) : (
                          <span className="badge b-dan">
                            <span className="dot" style={{ background: 'var(--color-danger)' }} />
                            封禁
                          </span>
                        )}
                      </td>
                      <td className="muted">{u.group}</td>
                      <td className="mono-num">×{u.discountRatio.toFixed(2)}</td>
                      <td>
                        <QuotaCell q={u.quotaUsd} used={u.usedUsd} />
                      </td>
                      <td className="mono-num">{u.affCount}</td>
                      <td className="mono-num muted">{u.registered}</td>
                      <td>
                        <div className={styles.rowActs}>
                          <a onClick={() => openDrawer('edit', u)}>编辑</a>
                          <a onClick={() => openDrawer('manage', u)}>管理</a>
                          <a onClick={() => setBalanceUser({ id: u.id, name: u.username, balanceUsd: u.quotaUsd })}>充值</a>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <div className={styles.pager}>
          <span>共 {total} 名用户</span>
          <div className={styles.pg}>
            <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1}>
              ‹
            </button>
            <button className={styles.on}>{page}</button>
            <button onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page >= totalPages}>
              ›
            </button>
          </div>
        </div>
      </section>

      {/* Drawer Scrim */}
      {drawerOpen && <div className={styles.drawerScrim} onClick={closeDrawer} />}

      {/* Drawer */}
      <aside
        ref={drawerRef}
        className={`${styles.drawer} ${drawerOpen ? styles.drawerOn : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="user-drawer-title"
        aria-hidden={!drawerOpen}
      >
        <div className={styles.drawerHead}>
          <div>
            <h2 id="user-drawer-title" className={styles.drawerTitle}>
              {drawerUser?.mode === 'edit'
                ? '编辑用户'
                : `管理 · ${drawerUser?.name ?? ''}`}
            </h2>
          </div>
          <button ref={drawerCloseRef} className={styles.drawerX} onClick={closeDrawer} aria-label="关闭">
            ×
          </button>
        </div>
        <div className={styles.drawerBody}>
          {drawerUser?.mode === 'edit' ? (
            <>
              <div>
                <label className="field-label">展示名</label>
                <input
                  className="input"
                  value={editForm.displayName}
                  onChange={(e) => setEditForm((f) => ({ ...f, displayName: e.target.value }))}
                />
              </div>
              <div>
                <label className="field-label">邮箱</label>
                <input
                  className="input"
                  type="email"
                  value={editForm.email}
                  onChange={(e) => setEditForm((f) => ({ ...f, email: e.target.value }))}
                />
              </div>
              <div>
                <label className="field-label">用户价格与供货组</label>
                <select
                  className="input"
                  value={editForm.group}
                  onChange={(e) => setEditForm((f) => ({ ...f, group: e.target.value }))}
                  disabled={groupCatalogQuery.isLoading || groupCatalogQuery.isError}
                >
                  {!groupCatalogQuery.data?.some((group) => group.code === editForm.group) && (
                    <option value={editForm.group}>{editForm.group}</option>
                  )}
                  {(groupCatalogQuery.data ?? []).map((group) => (
                    <option key={group.code} value={group.code}>{group.name} ({group.code})</option>
                  ))}
                </select>
                {groupCatalogQuery.isError && (
                  <div className={styles.formError}>价格与供货组加载失败，暂不能修改。</div>
                )}
              </div>
              <div>
                <label className="field-label">用户折扣倍率</label>
                <input
                  className="input mono-num"
                  type="number"
                  min="0"
                  step="0.01"
                  value={editForm.discountRatio}
                  onChange={(e) => setEditForm((f) => ({ ...f, discountRatio: e.target.value }))}
                />
                <div className="field-hint">
                  1 表示原价，0.9 表示九折。
                </div>
              </div>
              <div>
                <label className="field-label">备注</label>
                <textarea
                  className="input"
                  style={{ height: 72, padding: 'var(--space-2) var(--space-3)' }}
                  placeholder="内部备注，仅管理员可见"
                  value={editForm.remark}
                  onChange={(e) => setEditForm((f) => ({ ...f, remark: e.target.value }))}
                />
              </div>
              <div className={styles.swRow}>
                <div>
                  <div className={styles.lab}>封禁此用户</div>
                  <div className={styles.hint}>封禁后该用户所有 Key 立即失效</div>
                </div>
                <label className="switch">
                  <input
                    type="checkbox"
                    checked={editForm.status === 'ban'}
                    onChange={(e) => setEditForm((f) => ({
                      ...f,
                      status: e.target.checked ? 'ban' : 'on',
                    }))}
                  />
                  <span className="track" />
                  <span className="thumb" />
                </label>
              </div>
              <div>
                <label className="field-label">私有价格与供货组授权</label>
                {editUserGroupsQuery.isLoading || groupCatalogQuery.isLoading ? (
                  <div className="field-hint">加载授权配置中…</div>
                ) : editUserGroupsQuery.isError || groupCatalogQuery.isError ? (
                  <div className={styles.formError}>授权配置加载失败，完整变更暂不能保存。</div>
                ) : editPrivateGroups.length === 0 ? (
                  <div className="field-hint">暂无私有价格与供货组。</div>
                ) : (
                  <div className={styles.mgList}>
                    {editPrivateGroups.map((group) => (
                      <label key={group.id} className={styles.mgItem}>
                        <input
                          type="checkbox"
                          checked={editAuthorizedCodes.has(group.code)}
                          onChange={() => toggleEditModelGroup(group.code)}
                        />
                        <span className={styles.mgName}>{group.name}</span>
                        <span className={styles.mgCode}>{group.code}</span>
                        <span className={styles.mgRatio}>×{group.ratio}</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>
              {editErr && <div className={styles.formError} role="alert">{editErr}</div>}
            </>
          ) : drawerUser?.mode === 'manage' && drawerUser.id > 0 ? (
            <ModelGroupsField userId={drawerUser.id} />
          ) : null}
        </div>
        <div className={styles.drawerFoot}>
          <Button variant="ghost" onClick={closeDrawer}>
            取消
          </Button>
          {drawerUser?.mode === 'edit' && (
            <Button
              onClick={() => void saveUserEdit()}
              disabled={
                updateUserMutation.isPending ||
                setEditUserGroupsMutation.isPending ||
                editUserGroupsQuery.isLoading ||
                editUserGroupsQuery.isError
              }
            >
              {updateUserMutation.isPending || setEditUserGroupsMutation.isPending
                ? '保存中…'
                : '保存完整变更'}
            </Button>
          )}
        </div>
      </aside>

      {/* 余额管理弹窗（居中） */}
      <UserBalanceModal
        user={balanceUser}
        onClose={() => setBalanceUser(null)}
        onBalanceChange={(balanceUsd) => setBalanceUser((current) => updateBalanceUser(current, balanceUsd))}
      />
    </AppShell>
  );
}

/**
 * 抽屉内「私有价格与供货组」配置区：多选勾选 + 覆盖式保存。
 *
 * 拉两份数据：所有模型组（可选项）+ 该用户已授权组（初始选中态）。勾选后整体提交
 * PUT /api/admin/model_group/user/{userId}，后端做 diff 增删。仅展示 PRIVATE 策略组
 * （公开组人人可用、自动组按等级，无需逐用户授权）。
 */
function ModelGroupsField({ userId }: { userId: number }) {
  const { data: allGroups = [], isLoading: loadingAll, isError: errorAll } = useModelGroups();
  const { data: userGroups = [], isLoading: loadingUser, isError: errorUser } = useUserModelGroups(userId);
  const setMut = useSetUserModelGroups();
  const [draft, setDraft] = useState<Set<string> | null>(null);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState(false);

  // 仅私有组可逐用户授权（公开/自动无需）。
  const privateGroups = useMemo(
    () => allGroups.filter((g) => g.policy === 'PRIVATE'),
    [allGroups],
  );

  // 初始选中态来自该用户已授权组的 code 集；draft 为 null 时回退到服务端态。
  const initialCodes = useMemo(
    () => new Set(userGroups.map((g) => g.code)),
    [userGroups],
  );
  const checked = draft ?? initialCodes;

  const toggle = (code: string) => {
    const next = new Set(checked);
    if (next.has(code)) next.delete(code);
    else next.add(code);
    setDraft(next);
    setSaved(false);
    setSaveError(false);
  };

  const onSave = async () => {
    setSaved(false);
    setSaveError(false);
    try {
      await setMut.mutateAsync({ userId, codes: Array.from(checked) });
      setDraft(null); // 提交后回退到服务端最新态
      setSaved(true);
    } catch {
      setSaveError(true);
    }
  };

  const loading = loadingAll || loadingUser;
  const dirty = draft != null;

  return (
    <div>
      <label className="field-label">私有价格与供货组授权</label>
      {loading ? (
        <div className="field-hint">加载中…</div>
      ) : errorAll || errorUser ? (
        <div className={styles.formError} role="alert">
          授权配置加载失败，为避免覆盖现有授权，当前禁止保存。
        </div>
      ) : privateGroups.length === 0 ? (
        <div className="field-hint">
          暂无私有价格与供货组
        </div>
      ) : (
        <>
          <div className={styles.mgList}>
            {privateGroups.map((g) => (
              <label key={g.id} className={styles.mgItem}>
                <input
                  type="checkbox"
                  checked={checked.has(g.code)}
                  onChange={() => toggle(g.code)}
                />
                <span className={styles.mgName}>{g.name}</span>
                <span className={styles.mgCode}>{g.code}</span>
                <span className={styles.mgRatio}>×{g.ratio}</span>
              </label>
            ))}
          </div>
          <div className={styles.mgFoot}>
            <span className="field-hint">
              {saveError ? '保存失败，请重试' : dirty ? '有未保存改动' : saved ? '已保存' : ''}
            </span>
            <Button
              size="sm"
              variant="sec"
              onClick={onSave}
              disabled={setMut.isPending || !dirty}
            >
              {setMut.isPending ? '保存中…' : '保存授权'}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

