'use client';

import { useState, useMemo, useRef, useEffect } from 'react';
import { AppShell } from '@/features/shell';
import { Button } from '@/shared/ui';
import { ApiError } from '@/shared/api';
import {
  useAccounts,
  useCreateAccount,
  useUpdateAccount,
  useDeleteAccount,
  useToggleAccount,
  useProbeModels,
  useAccountGroupOptions,
  type AccountStatus,
  type AccountRowVM,
  toAccountRowVM,
} from '../model/provider-account.model';
import { getAccount, testModelStream } from '../api/provider-account.api';
import styles from './ProviderAccountsAdminPage.module.css';

const ST_MAP: Record<AccountStatus, { cls: string; tone: string; lab: string }> = {
  active: { cls: 'b-suc', tone: '--color-success', lab: '启用' },
  disabled: { cls: 'b-neutral', tone: '--color-text-muted', lab: '禁用' },
  rate_limited: { cls: 'b-dan', tone: '--color-danger', lab: '限流' },
};

function StatusBadge({ st }: { st: AccountStatus }) {
  const s = ST_MAP[st];
  return (
    <span className={`badge ${s.cls}`}>
      <span className="dot" style={{ background: `var(${s.tone})` }} />
      {s.lab}
    </span>
  );
}

/* ── 编辑抽屉表单状态 ── */
interface DrawerForm {
  name: string;
  platform: string;
  /** 账号类型当前不在 UI 开放修改，但覆盖式 PUT 必须保留详情值。 */
  type: string;
  credentials: string;
  baseUrl: string;
  concurrency: string;
  priority: string;
  weight: string;
  tag: string;
  models: string;
  modelMapping: string;
  /** 账号成本倍率文本（受控输入，保存时 parse；空=1.0） */
  costMultiplier: string;
  /** 过期时间当前不在 UI 开放修改，但覆盖式 PUT 必须保留详情值。 */
  expiresAt?: number;
  autoBan: boolean;
  autoPause: boolean;
  /** 可供货价格组及组内账号优先级。 */
  groups: Array<{ code: string; priority: string }>;
}

const INIT_FORM: DrawerForm = {
  name: '',
  platform: 'openai',
  type: 'api_key',
  credentials: '',
  baseUrl: '',
  concurrency: '3',
  priority: '50',
  weight: '0',
  tag: '',
  models: '',
  modelMapping: '',
  costMultiplier: '1',
  autoBan: false,
  autoPause: true,
  groups: [],
};

/** 供应商平台选项（覆盖主流 LLM 供应商）。 */
const PLATFORM_OPTIONS = [
  { value: 'openai', label: 'OpenAI' },
  { value: 'anthropic', label: 'Anthropic' },
  { value: 'azure', label: 'Azure OpenAI' },
  { value: 'google', label: 'Google (Gemini)' },
  { value: 'deepseek', label: 'DeepSeek' },
  { value: 'mistral', label: 'Mistral' },
  { value: 'moonshot', label: 'Moonshot (Kimi)' },
  { value: 'zhipu', label: '智谱 (GLM)' },
  { value: 'baichuan', label: '百川' },
  { value: 'minimax', label: 'MiniMax' },
  { value: 'custom', label: '自定义 (OpenAI 兼容)' },
];

/* ── 模型重定向 A→B 可视化行 ── */
interface MapRow {
  a: string; // 对外模型名
  b: string; // 上游真实模型名
}

/**
 * 把 model_mapping JSON 串解析成可视化行。
 * 解析成功返回行数组；非法 JSON / 非对象返回 null（调用方回退到原始文本编辑）。
 */
function parseMapping(json: string): MapRow[] | null {
  const s = json.trim();
  if (!s) return [];
  try {
    const obj = JSON.parse(s);
    if (obj == null || typeof obj !== 'object' || Array.isArray(obj)) return null;
    return Object.entries(obj as Record<string, unknown>).map(([a, b]) => ({
      a,
      b: typeof b === 'string' ? b : String(b ?? ''),
    }));
  } catch {
    return null;
  }
}

/** 把可视化行序列化回 model_mapping JSON 串（仅纳入 A、B 均非空的行；空映射返回 ''）。 */
function serializeMapping(rows: MapRow[]): string {
  const obj: Record<string, string> = {};
  for (const { a, b } of rows) {
    const ka = a.trim();
    const vb = b.trim();
    if (ka && vb) obj[ka] = vb;
  }
  return Object.keys(obj).length === 0 ? '' : JSON.stringify(obj);
}

function parseIntegerField(value: string, label: string, minimum: number): number {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < minimum) {
    throw new Error(`${label}必须是大于等于 ${minimum} 的整数`);
  }
  return parsed;
}

const PAGE_SIZE = 20;

/**
 * ProviderAccountsAdminPage — 供应商账号管理（AdminAuth，接 /api/admin/accounts）。
 * 筛选栏（platform）+ 表格 + 分页 + 编辑抽屉（CRUD）+ 启停。
 * credentials 仅在新建/编辑时填入（编辑留空=保留原值），列表/视图绝不回显。
 */
export function ProviderAccountsAdminPage() {
  // 筛选
  const [fPlatform, setFPlatform] = useState('');
  const [fStatus, setFStatus] = useState('');
  const [fSearch, setFSearch] = useState('');
  const [fGroup, setFGroup] = useState('');

  // 分页
  const [page, setPage] = useState(1);

  // 抽屉
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerMode, setDrawerMode] = useState<'new' | 'edit'>('new');
  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState<DrawerForm>(INIT_FORM);
  const [saveErr, setSaveErr] = useState<string | null>(null);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [actionErr, setActionErr] = useState<string | null>(null);
  const [openingEditId, setOpeningEditId] = useState<number | null>(null);
  const drawerRef = useRef<HTMLElement>(null);
  const drawerCloseRef = useRef<HTMLButtonElement>(null);

  // 可供货价格组选项（账号组勾选与列表筛选的共同数据源）
  const groupOptsQuery = useAccountGroupOptions();

  // 模型探测：候选列表 + 错误
  const [probeErr, setProbeErr] = useState<string | null>(null);
  const [probeResult, setProbeResult] = useState<string[] | null>(null);

  // 模型重定向 A→B 可视化编辑：mapRows 为 UI 真相源；mappingRaw=true 时
  // 表示 modelMapping 是无法结构化解析的遗留 JSON，回退到原始文本编辑避免丢数据。
  const [mapRows, setMapRows] = useState<MapRow[]>([]);
  const [mappingRaw, setMappingRaw] = useState(false);

  // 模型测试面板：对某账号的指定模型发一次流式 chat 调用，逐 token 显示验证连通性。
  const [testOpen, setTestOpen] = useState(false);
  const [testAccount, setTestAccount] = useState<AccountRowVM | null>(null);
  const [testModelName, setTestModelName] = useState('');
  const [testPrompt, setTestPrompt] = useState('');
  const [testErr, setTestErr] = useState<string | null>(null);
  // 流式：testText 累计逐字显示文本；testRunning 运行中；testLatency 收束后总耗时（ms）。
  const [testText, setTestText] = useState('');
  const [testRunning, setTestRunning] = useState(false);
  const [testLatency, setTestLatency] = useState<number | null>(null);
  const testAbortRef = useRef<AbortController | null>(null);

  /* ── 数据（真实接口） ── */
  const { data, isLoading, isError, error } = useAccounts({
    page,
    pageSize: PAGE_SIZE,
    platform: fPlatform || undefined,
    status: fStatus || undefined,
    search: fSearch.trim() || undefined,
    group: fGroup || undefined,
  });
  const rows: AccountRowVM[] = useMemo(() => data?.rows ?? [], [data]);
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  // 兼容尚未识别下推筛选参数的后端版本；后端支持后该过滤与服务端结果保持幂等。
  const visibleRows = useMemo(() => rows.filter((row) => {
    if (fStatus && row.st !== fStatus) return false;
    if (fGroup && !row.supplyGroups.some((group) => group.code === fGroup)) return false;
    if (fSearch) {
      const query = fSearch.trim().toLowerCase();
      if (!row.name.toLowerCase().includes(query) && !String(row.id).includes(query)) return false;
    }
    return true;
  }), [rows, fStatus, fGroup, fSearch]);

  const createMutation = useCreateAccount();
  const updateMutation = useUpdateAccount();
  const deleteMutation = useDeleteAccount();
  const toggleMutation = useToggleAccount();
  const probeMutation = useProbeModels();

  // 卸载时中止进行中的流式测试请求（防泄漏）。
  useEffect(() => {
    return () => {
      testAbortRef.current?.abort();
    };
  }, []);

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

  /* ── 抽屉 ── */
  function fillDrawer(mode: 'new' | 'edit', row?: AccountRowVM) {
    setDrawerMode(mode);
    setSaveErr(null);
    setProbeErr(null);
    setProbeResult(null);
    if (mode === 'edit' && row) {
      setEditId(row.id);
      const mm = row.modelMapping || '';
      const parsed = parseMapping(mm);
      setMapRows(parsed ?? []);
      setMappingRaw(parsed === null);
      setForm({
        name: row.name,
        platform: row.platform,
        type: row.type,
        credentials: '',
        baseUrl: row.baseUrl || '',
        concurrency: String(row.concurrency),
        priority: String(row.priority),
        weight: String(row.weight || 0),
        tag: row.tag || '',
        models: row.models || '',
        modelMapping: mm,
        costMultiplier: String(row.costMultiplier),
        expiresAt: row.expiresAt,
        autoBan: row.autoBan,
        autoPause: row.autoPause,
        groups: row.supplyGroups.map((g) => ({
          code: g.code,
          priority: String(g.priority),
        })),
      });
    } else {
      setEditId(null);
      setMapRows([]);
      setMappingRaw(false);
      setForm(INIT_FORM);
    }
    setDrawerOpen(true);
  }

  function openNewDrawer() {
    setLoadErr(null);
    setActionErr(null);
    fillDrawer('new');
  }

  /** 覆盖式 PUT 前先拉详情，避免用列表裁剪字段回写导致配置丢失。 */
  async function openEditDrawer(row: AccountRowVM) {
    if (openingEditId != null) return;
    setLoadErr(null);
    setActionErr(null);
    setOpeningEditId(row.id);
    try {
      const detail = await getAccount(row.id);
      fillDrawer('edit', toAccountRowVM(detail));
    } catch (e) {
      setLoadErr(e instanceof ApiError ? e.message : '账号详情加载失败，请稍后重试');
    } finally {
      setOpeningEditId(null);
    }
  }
  function closeDrawer() {
    setDrawerOpen(false);
  }

  /* ── 保存账号（新建 POST / 编辑 PUT，覆盖式；API Key 留空=保留原值） ── */
  async function handleSave() {
    setSaveErr(null);
    const name = form.name.trim();
    const platform = form.platform.trim();
    if (!name) {
      setSaveErr('请填写账号名');
      return;
    }
    if (!platform) {
      setSaveErr('请选择供应商平台');
      return;
    }
    // 新建必填 API Key；编辑留空表示保留原 API Key。
    const apiKey = form.credentials.trim();
    if (drawerMode === 'new' && !apiKey) {
      setSaveErr('请填写 API Key');
      return;
    }
    const modelIds = form.models.split(',').map((model) => model.trim()).filter(Boolean);
    if (modelIds.length === 0) {
      setSaveErr('至少选择一个可路由模型');
      return;
    }
    if (form.groups.length === 0) {
      setSaveErr('至少选择一个价格与供货组');
      return;
    }
    // API Key wrap 成 credentials JSON（后端聚合保留语义：空白=保留原值）。
    const credentials = apiKey ? JSON.stringify({ key: apiKey }) : undefined;
    const costMultiplier = form.costMultiplier.trim() === '' ? 1 : Number(form.costMultiplier);
    if (!Number.isFinite(costMultiplier) || costMultiplier < 0) {
      setSaveErr('账号成本倍率必须是大于等于 0 的数字');
      return;
    }
    let concurrency: number;
    let priority: number;
    let weight: number;
    let groups: Array<{ group: string; priority: number }>;
    try {
      concurrency = parseIntegerField(form.concurrency, '并发度', 1);
      priority = parseIntegerField(form.priority, '账号优先级', 0);
      weight = parseIntegerField(form.weight, '权重', 0);
      groups = form.groups.map((item) => ({
        group: item.code,
        priority: parseIntegerField(item.priority, `${item.code} 组内优先级`, 0),
      }));
    } catch (e) {
      setSaveErr(e instanceof Error ? e.message : '路由参数格式不正确');
      return;
    }
    const base = {
      name,
      platform,
      type: form.type,
      base_url: form.baseUrl.trim() || undefined,
      concurrency,
      priority,
      expires_at: form.expiresAt,
      auto_pause_on_expired: form.autoPause,
      model_mapping: form.modelMapping.trim() || undefined,
      weight,
      tag: form.tag.trim() || undefined,
      auto_ban: form.autoBan,
      models: form.models.trim() || undefined,
      costMultiplier,
      groups,
    };
    try {
      if (drawerMode === 'new') {
        await createMutation.mutateAsync({ ...base, credentials });
      } else if (editId != null) {
        await updateMutation.mutateAsync({
          id: editId,
          req: { ...base, credentials },
        });
      }
      setDrawerOpen(false);
    } catch (e) {
      setSaveErr(e instanceof ApiError ? e.message : '保存失败，请稍后重试');
    }
  }

  async function handleDelete(id: number) {
    const row = rows.find((item) => item.id === id);
    if (!window.confirm(`确认删除供应商账号「${row?.name ?? id}」？该账号将立即退出路由。`)) return;
    setActionErr(null);
    try {
      await deleteMutation.mutateAsync(id);
    } catch (e) {
      setActionErr(e instanceof ApiError ? e.message : '删除失败，请稍后重试');
    }
  }

  async function handleToggle(row: AccountRowVM) {
    const enable = row.st !== 'active';
    const consequence = enable ? '重新参与路由' : '立即退出路由';
    if (!window.confirm(`确认${enable ? '启用' : '禁用'}账号「${row.name}」？账号将${consequence}。`)) return;
    setActionErr(null);
    try {
      await toggleMutation.mutateAsync({ id: row.id, enable });
    } catch (e) {
      setActionErr(e instanceof ApiError ? e.message : `${enable ? '启用' : '禁用'}失败，请稍后重试`);
    }
  }

  /* ── 模型测试：对某账号的指定模型发一次流式 chat 调用，逐字显示验证连通性 ── */
  function openTest(row: AccountRowVM) {
    setTestAccount(row);
    // 默认填该账号「支持的模型」的第一个（逗号分隔），无则留空让用户手填。
    const first = (row.models || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)[0];
    setTestModelName(first || '');
    setTestPrompt('');
    setTestErr(null);
    setTestText('');
    setTestLatency(null);
    setTestRunning(false);
    setTestOpen(true);
  }
  function closeTest() {
    // 关闭时中止进行中的流式请求，避免后台继续读流。
    testAbortRef.current?.abort();
    testAbortRef.current = null;
    setTestOpen(false);
    setTestRunning(false);
  }
  async function handleRunTest() {
    if (!testAccount || testRunning) return;
    const model = testModelName.trim();
    if (!model) {
      setTestErr('请填写要测试的模型');
      return;
    }
    // 复位输出态，开始流式。
    setTestErr(null);
    setTestText('');
    setTestLatency(null);
    setTestRunning(true);

    const ctrl = new AbortController();
    testAbortRef.current = ctrl;
    await testModelStream(
      testAccount.id,
      { model, prompt: testPrompt.trim() || undefined },
      {
        onDelta: (text) => setTestText((prev) => prev + text),
        onDone: (latencyMs) => {
          setTestLatency(latencyMs);
          setTestRunning(false);
        },
        onError: (message) => {
          setTestErr(message);
          setTestRunning(false);
        },
      },
      ctrl.signal,
    );
  }

  /* ── 探测上游模型列表（点"获取模型列表"按钮，用表单当前 platform/baseUrl/apiKey 调上游） ── */
  async function handleProbe() {
    setProbeErr(null);
    setProbeResult(null);
    const platform = form.platform.trim();
    const apiKey = form.credentials.trim();
    if (!platform) {
      setProbeErr('请先选择供应商平台');
      return;
    }
    if (!apiKey) {
      setProbeErr('请先填写 API Key（编辑态留空时无法重新探测）');
      return;
    }
    try {
      const ids = await probeMutation.mutateAsync({
        platform,
        base_url: form.baseUrl.trim() || undefined,
        api_key: apiKey,
      });
      setProbeResult(ids);
      if (ids.length === 0) {
        setProbeErr('上游返回空模型列表');
      }
    } catch (e) {
      setProbeErr(e instanceof ApiError ? e.message : '获取模型列表失败');
    }
  }

  /** 切换勾选某个候选模型（加入 / 移出 models 字段，逗号分隔保序去重）。 */
  function toggleModelPick(modelId: string) {
    const list = form.models
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
    const idx = list.indexOf(modelId);
    if (idx >= 0) {
      list.splice(idx, 1);
    } else {
      list.push(modelId);
    }
    setForm((f) => ({ ...f, models: list.join(',') }));
  }

  /** 一键全选所有探测到的模型。 */
  function selectAllProbed() {
    if (!probeResult || probeResult.length === 0) return;
    setForm((f) => ({ ...f, models: probeResult.join(',') }));
  }

  /* ── 平台模型名到上游模型名的可视化映射 ── */
  function commitMapRows(next: MapRow[]) {
    setMapRows(next);
    setForm((f) => ({ ...f, modelMapping: serializeMapping(next) }));
  }
  function addMapRow() {
    commitMapRows([...mapRows, { a: '', b: '' }]);
  }
  function updateMapRow(idx: number, key: 'a' | 'b', val: string) {
    commitMapRows(mapRows.map((r, i) => (i === idx ? { ...r, [key]: val } : r)));
  }
  function removeMapRow(idx: number) {
    commitMapRows(mapRows.filter((_, i) => i !== idx));
  }
  /** 从可路由模型列表预填同名映射，跳过已存在的平台模型名。 */
  function prefillMapFromModels() {
    const existing = new Set(mapRows.map((r) => r.a.trim()));
    const aList = form.models
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length > 0 && !existing.has(s));
    if (aList.length === 0) return;
    commitMapRows([...mapRows, ...aList.map((a) => ({ a, b: a }))]);
  }
  /** 从遗留 JSON 文本切回可视化编辑（解析成功才切，失败保持原文本态）。 */
  function switchToVisualMapping() {
    const parsed = parseMapping(form.modelMapping);
    if (parsed === null) return;
    setMapRows(parsed);
    setMappingRaw(false);
  }

  const colSpan = 12;
  const saving = createMutation.isPending || updateMutation.isPending;

  return (
    <AppShell
      activeId="provider-accounts"
      title="供应商账号"
      crumb={['管理后台', '资源管理', '供应商账号']}
      actions={
        <Button variant="primary" size="sm" onClick={openNewDrawer}>
          新建账号
        </Button>
      }
    >
      {/* FilterBar */}
      <section className={`${styles.filterbar} nx-fade`}>
        <select
          className={styles.sel}
          aria-label="按供应商平台筛选"
          value={fPlatform}
          onChange={(e) => {
            setFPlatform(e.target.value);
            setPage(1);
          }}
        >
          <option value="">全部平台</option>
          {PLATFORM_OPTIONS.map((p) => (
            <option key={p.value} value={p.value}>
              {p.label}
            </option>
          ))}
        </select>
        <select
          className={styles.sel}
          aria-label="按账号状态筛选"
          value={fStatus}
          onChange={(e) => {
            setFStatus(e.target.value);
            setPage(1);
          }}
        >
          <option value="">全部状态</option>
          <option value="active">启用</option>
          <option value="disabled">禁用</option>
          <option value="rate_limited">限流</option>
        </select>
        <select
          className={styles.sel}
          aria-label="按价格与供货组筛选"
          value={fGroup}
          onChange={(e) => {
            setFGroup(e.target.value);
            setPage(1);
          }}
          disabled={groupOptsQuery.isLoading || groupOptsQuery.isError}
        >
          <option value="">
            {groupOptsQuery.isError ? '价格组加载失败' : '全部可供货价格组'}
          </option>
          {groupOptsQuery.isError && fGroup && <option value={fGroup}>{fGroup}</option>}
          {(groupOptsQuery.data ?? []).map((g) => (
            <option key={g.code} value={g.code}>
              {g.name} ({g.code})
            </option>
          ))}
        </select>
        <input
          className={styles.srch}
          type="search"
          placeholder="搜索账号名 / ID"
          value={fSearch}
          onChange={(e) => {
            setFSearch(e.target.value);
            setPage(1);
          }}
        />
        <span className={styles.grow} />
      </section>

      {loadErr && <div className={styles.inlineError} role="alert">{loadErr}</div>}
      {actionErr && <div className={styles.inlineError} role="alert">{actionErr}</div>}

      {/* 表格 */}
      <section className={`${styles.tableCard} nx-fade`}>
        <div className={styles.tableWrap}>
          <table>
            <thead>
              <tr>
                <th>账号名</th>
                <th className={`${styles.cellmono}`}>ID</th>
                <th>平台</th>
                <th>状态</th>
                <th>并发</th>
                <th>优先级</th>
                <th>权重</th>
                <th>可供货价格组</th>
                <th>账号成本倍率</th>
                <th>标签</th>
                <th>过期</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={colSpan} className={styles.emptyCell}>
                    加载中…
                  </td>
                </tr>
              ) : isError ? (
                <tr>
                  <td colSpan={colSpan} className={styles.emptyCell}>
                    加载失败：{error instanceof ApiError ? error.message : '请稍后重试'}
                  </td>
                </tr>
              ) : visibleRows.length === 0 ? (
                <tr>
                  <td colSpan={colSpan} className={styles.emptyCell}>
                    {total === 0 ? '暂无账号' : '无匹配账号'}
                  </td>
                </tr>
              ) : (
                visibleRows.map((r) => (
                  <tr key={r.id}>
                    <td>{r.name}</td>
                    <td className={`${styles.cellmono} muted`}>{r.id}</td>
                    <td className="muted">{r.platform}</td>
                    <td>
                      <StatusBadge st={r.st} />
                    </td>
                    <td className={styles.cellmono}>{r.concurrency}</td>
                    <td className={styles.cellmono}>{r.priority}</td>
                    <td className={styles.cellmono}>{r.weight || 0}</td>
                    <td>
                      {r.supplyGroups.length === 0 ? (
                        <span className="muted">-</span>
                      ) : (
                        <span className={styles.groupChips}>
                          {r.supplyGroups.slice(0, 2).map((g) => (
                            <span key={g.code} className={styles.groupChip}>
                              {g.code} · 优先级 {g.priority}
                            </span>
                          ))}
                          {r.supplyGroups.length > 2 && (
                            <span className={styles.groupMore}>+{r.supplyGroups.length - 2}</span>
                          )}
                        </span>
                      )}
                    </td>
                    <td className={styles.cellmono}>×{r.costMultiplier.toFixed(2)}</td>
                    <td className={`${styles.cellmono} muted`}>{r.tag || '-'}</td>
                    <td className={`${styles.cellmono} muted`}>{r.exp}</td>
                    <td>
                      <div className={styles.rowActs}>
                        <button
                          type="button"
                          onClick={() => void openEditDrawer(r)}
                          disabled={openingEditId != null}
                        >
                          {openingEditId === r.id ? '加载中…' : '编辑'}
                        </button>
                        <button type="button" onClick={() => openTest(r)}>测试</button>
                        <button
                          type="button"
                          disabled={toggleMutation.isPending}
                          onClick={() => {
                            if (!toggleMutation.isPending) void handleToggle(r);
                          }}
                        >
                          {r.st === 'active' ? '禁用' : '启用'}
                        </button>
                        <button
                          type="button"
                          className={styles.dang}
                          disabled={deleteMutation.isPending}
                          onClick={() => {
                            if (!deleteMutation.isPending) void handleDelete(r.id);
                          }}
                        >
                          删除
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className={styles.pager}>
          <span>共 {total} 个账号</span>
          <div className={styles.pg}>
            <button disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
              ‹
            </button>
            <span className={styles.pgInfo}>
              {page} / {totalPages}
            </span>
            <button
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              ›
            </button>
          </div>
        </div>
      </section>


      {/* 抽屉遮罩 */}
      <div
        className={`${styles.drawerScrim}${drawerOpen ? ' ' + styles.on : ''}`}
        onClick={closeDrawer}
      />

      {/* 编辑抽屉 */}
      <aside
        ref={drawerRef}
        className={`${styles.drawer}${drawerOpen ? ' ' + styles.on : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="provider-account-drawer-title"
        aria-hidden={!drawerOpen}
      >
        <div className={styles.drawerHead}>
          <h2 id="provider-account-drawer-title" className={styles.drawerTitle}>
            {drawerMode === 'new' ? '新建账号' : '编辑账号'}
          </h2>
          <button ref={drawerCloseRef} className={styles.drawerX} onClick={closeDrawer} aria-label="关闭">
            ×
          </button>
        </div>

        <div className={styles.drawerBody}>
          {/* ── 基本信息 ── */}
          <div className={styles.sectionTitle}>基本信息</div>
          <div>
            <label className="field-label">
              账号名 <span className="field-req">*</span>
            </label>
            <input
              className="input"
              placeholder="例如：OpenAI 主账号"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            />
          </div>
          <div>
            <label className="field-label">
              供应商平台 <span className="field-req">*</span>
            </label>
            <select
              className="input"
              aria-label="供应商平台"
              value={form.platform}
              onChange={(e) => setForm((f) => ({ ...f, platform: e.target.value }))}
            >
              {PLATFORM_OPTIONS.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>

          {/* ── 连接配置 ── */}
          <div className={styles.sectionTitle}>连接配置</div>
          <div>
            <label className="field-label">
              API Key {drawerMode === 'new' && <span className="field-req">*</span>}
            </label>
            <input
              className={`input ${styles.cellmono}`}
              type="password"
              autoComplete="new-password"
              placeholder="sk-..."
              value={form.credentials}
              onChange={(e) => setForm((f) => ({ ...f, credentials: e.target.value }))}
            />
            <div className="field-hint">
              敏感凭证，保存后不再回显。
              {drawerMode === 'edit' && '编辑时留空表示保留原 Key；填入则覆盖。'}
            </div>
          </div>
          <div>
            <label className="field-label">Base URL</label>
            <input
              className="input"
              placeholder="https://api.openai.com/v1"
              value={form.baseUrl}
              onChange={(e) => setForm((f) => ({ ...f, baseUrl: e.target.value }))}
            />
          </div>

          {/* ── 路由与调度 ── */}
          <div className={styles.sectionTitle}>路由与调度</div>
          <div className={styles.row2}>
            <div>
              <label className="field-label">账号优先级（越小越优先）</label>
              <input
                className={`input ${styles.cellmono}`}
                value={form.priority}
                inputMode="numeric"
                onChange={(e) => setForm((f) => ({ ...f, priority: e.target.value }))}
              />
            </div>
            <div>
              <label className="field-label">同级权重</label>
              <input
                className={`input ${styles.cellmono}`}
                value={form.weight}
                inputMode="numeric"
                onChange={(e) => setForm((f) => ({ ...f, weight: e.target.value }))}
              />
            </div>
          </div>
          <div>
            <label className="field-label">
              可供货价格组 <span className="muted">（已选 {form.groups.length}）</span>
            </label>
            {groupOptsQuery.isLoading ? (
              <div className="field-hint">加载可供货价格组…</div>
            ) : groupOptsQuery.isError ? (
              <div className={styles.inlineError} role="alert">
                可供货价格组加载失败，暂不能修改账号组配置。
              </div>
            ) : (groupOptsQuery.data ?? []).length === 0 ? (
              <div className="field-hint">暂无价格与供货组</div>
            ) : (
              <div className={styles.groupPicker}>
                {(groupOptsQuery.data ?? []).map((g) => {
                  const selectedGroup = form.groups.find((item) => item.code === g.code);
                  const checked = selectedGroup != null;
                  return (
                    <div key={g.code} className={`${styles.groupOpt}${checked ? ' ' + styles.groupOptOn : ''}`}>
                      <label className={styles.groupOptCheck}>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => setForm((f) => ({
                            ...f,
                            groups: checked
                              ? f.groups.filter((item) => item.code !== g.code)
                              : [...f.groups, { code: g.code, priority: '50' }],
                          }))}
                        />
                        <span>{g.name}</span>
                        <span className={`${styles.cellmono} muted`}>
                          {g.code} ×{Number(g.ratio).toFixed(2)}
                        </span>
                      </label>
                      {selectedGroup && (
                        <label className={styles.groupPriority}>
                          <span>组内优先级</span>
                          <input
                            className={`${styles.cellmono} ${styles.groupPriorityInput}`}
                            type="number"
                            min="0"
                            step="1"
                            value={selectedGroup.priority}
                            onChange={(e) => setForm((f) => ({
                              ...f,
                              groups: f.groups.map((item) =>
                                item.code === g.code ? { ...item, priority: e.target.value } : item,
                              ),
                            }))}
                          />
                        </label>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
          <div className={styles.row2}>
            <div>
              <label className="field-label">并发上限</label>
              <input
                className={`input ${styles.cellmono}`}
                value={form.concurrency}
                inputMode="numeric"
                onChange={(e) => setForm((f) => ({ ...f, concurrency: e.target.value }))}
              />
            </div>
            <div>
              <label className="field-label">标签</label>
              <input
                className="input"
                placeholder="例如：prod"
                value={form.tag}
                onChange={(e) => setForm((f) => ({ ...f, tag: e.target.value }))}
              />
            </div>
          </div>

          {/* ── 模型配置 ── */}
          <div className={styles.sectionTitle}>模型配置</div>
          <div>
            <div className={styles.modelsLabelRow}>
              <label className="field-label" style={{ margin: 0 }}>
                可路由模型
              </label>
              <button
                type="button"
                className={styles.probeBtn}
                onClick={() => void handleProbe()}
                disabled={probeMutation.isPending}
              >
                {probeMutation.isPending ? '获取中…' : '⟳ 获取模型列表'}
              </button>
            </div>
            <input
              className="input"
              placeholder="gpt-5.6, gpt-5.6-sol, gpt-5.6-terra"
              value={form.models}
              onChange={(e) => setForm((f) => ({ ...f, models: e.target.value }))}
            />
            {probeErr && (
              <div className="field-hint" style={{ color: 'var(--color-danger)' }}>
                {probeErr}
              </div>
            )}
            {probeResult && probeResult.length > 0 && (
              <div className={styles.probeBox}>
                <div className={styles.probeBoxHead}>
                  <span>探测到 {probeResult.length} 个模型</span>
                  <a onClick={selectAllProbed}>全选</a>
                </div>
                <div className={styles.probeChips}>
                  {probeResult.map((m) => {
                    const picked = form.models
                      .split(',')
                      .map((s) => s.trim())
                      .includes(m);
                    return (
                      <button
                        type="button"
                        key={m}
                        className={`${styles.probeChip}${picked ? ' ' + styles.probeChipOn : ''}`}
                        onClick={() => toggleModelPick(m)}
                      >
                        {picked ? '✓ ' : ''}
                        {m}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
          <div>
            <div className={styles.modelsLabelRow}>
              <label className="field-label" style={{ margin: 0 }}>
                模型映射（可选）
              </label>
              {!mappingRaw && (
                <button type="button" className={styles.probeBtn} onClick={prefillMapFromModels}>
                  ＋ 从支持模型预填
                </button>
              )}
            </div>

            {mappingRaw ? (
              /* 遗留非结构化 JSON：保留原始文本编辑，避免丢运营已填数据；可一键切回可视化。 */
              <>
                <textarea
                  className={`input ${styles.taArea} ${styles.cellmono}`}
                  placeholder={'{"gpt-5.6":"gpt-5.6-sol"}'}
                  value={form.modelMapping}
                  onChange={(e) => setForm((f) => ({ ...f, modelMapping: e.target.value }))}
                />
                <div className="field-hint">
                  当前为原始 JSON 格式（无法结构化解析）。
                  <button
                    type="button"
                    className={styles.linkBtn}
                    onClick={switchToVisualMapping}
                  >
                    转为可视化编辑
                  </button>
                </div>
              </>
            ) : (
              <>
                {mapRows.length > 0 && (
                  <div className={styles.mapTable}>
                    <div className={styles.mapHeadRow}>
                      <span>平台模型名</span>
                      <span />
                      <span>上游模型名</span>
                      <span />
                    </div>
                    {mapRows.map((r, idx) => (
                      <div className={styles.mapRow} key={idx}>
                        <input
                          className={`input ${styles.cellmono}`}
                          placeholder="gpt-5.6"
                          value={r.a}
                          onChange={(e) => updateMapRow(idx, 'a', e.target.value)}
                        />
                        <span className={styles.mapArrow}>→</span>
                        <input
                          className={`input ${styles.cellmono}`}
                          placeholder="gpt-5.6-sol"
                          value={r.b}
                          onChange={(e) => updateMapRow(idx, 'b', e.target.value)}
                        />
                        <button
                          type="button"
                          className={styles.mapDelBtn}
                          onClick={() => removeMapRow(idx)}
                          aria-label="删除此映射"
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                <button type="button" className={styles.mapAddBtn} onClick={addMapRow}>
                  ＋ 添加映射
                </button>
              </>
            )}
          </div>

          {/* ── 成本核算 ── */}
          <div className={styles.sectionTitle}>成本核算</div>
          <div>
            <label className="field-label">账号成本倍率</label>
            <input
              className={`input ${styles.cellmono}`}
              type="number"
              min="0"
              step="0.01"
              placeholder="1.0"
              value={form.costMultiplier}
              onChange={(e) => setForm((f) => ({ ...f, costMultiplier: e.target.value }))}
            />
          </div>

          {/* ── 高级选项 ── */}
          <div className={styles.sectionTitle}>高级选项</div>
          <div className={styles.swRow}>
            <label className="field-label" style={{ margin: 0 }}>
              失败自动封禁
            </label>
            <label className="switch">
              <input
                type="checkbox"
                checked={form.autoBan}
                onChange={(e) => setForm((f) => ({ ...f, autoBan: e.target.checked }))}
              />
              <span className="track" />
              <span className="thumb" />
            </label>
          </div>
          <div className={styles.swRow}>
            <label className="field-label" style={{ margin: 0 }}>
              过期自动暂停
            </label>
            <label className="switch">
              <input
                type="checkbox"
                checked={form.autoPause}
                onChange={(e) => setForm((f) => ({ ...f, autoPause: e.target.checked }))}
              />
              <span className="track" />
              <span className="thumb" />
            </label>
          </div>
          {saveErr && (
            <div
              className="field-hint"
              style={{ marginTop: 'var(--space-3)', color: 'var(--color-danger)' }}
            >
              {saveErr}
            </div>
          )}
        </div>

        <div className={styles.drawerFoot}>
          <Button variant="ghost" onClick={closeDrawer}>
            取消
          </Button>
          <Button variant="primary" onClick={handleSave} disabled={saving}>
            {saving ? '保存中…' : '保存账号'}
          </Button>
        </div>
      </aside>

      {/* 模型测试面板（中央模态，流式逐字） */}
      {testOpen && testAccount && (
        <div className={styles.modalScrim} onClick={closeTest}>
          <div
            className={styles.modalCard}
            role="dialog"
            aria-label="模型测试"
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.drawerHead}>
              <h2 className={styles.drawerTitle}>模型测试 · {testAccount.name}</h2>
              <button className={styles.drawerX} onClick={closeTest} aria-label="关闭">
                ×
              </button>
            </div>
            <div className={styles.modalBody}>
              <div>
                <label className="field-label">
                  测试模型 <span className="field-req">*</span>
                </label>
                <input
                  className={`input ${styles.cellmono}`}
                  list="test-model-options"
                  placeholder="gpt-5.6"
                  value={testModelName}
                  onChange={(e) => setTestModelName(e.target.value)}
                  disabled={testRunning}
                />
                <datalist id="test-model-options">
                  {(testAccount.models || '')
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean)
                    .map((m) => (
                      <option key={m} value={m} />
                    ))}
                </datalist>
              </div>
              <div style={{ marginTop: 'var(--space-3)' }}>
                <label className="field-label">提示词</label>
                <input
                  className="input"
                  placeholder="留空使用默认：你好，请回复 OK"
                  value={testPrompt}
                  onChange={(e) => setTestPrompt(e.target.value)}
                  disabled={testRunning}
                />
              </div>
              {testErr && (
                <div
                  className="field-hint"
                  style={{ marginTop: 'var(--space-3)', color: 'var(--color-danger)' }}
                >
                  {testErr}
                </div>
              )}
              {(testRunning || testText || testLatency != null) && (
                <div style={{ marginTop: 'var(--space-3)' }}>
                  <div
                    className="field-hint"
                    style={{
                      color: testLatency != null ? 'var(--color-success)' : 'var(--color-text-muted)',
                      marginBottom: 'var(--space-2)',
                    }}
                  >
                    {testLatency != null
                      ? `✓ 调用成功 · 总耗时 ${testLatency} ms`
                      : '⏳ 流式接收中…'}
                  </div>
                  <div
                    className={styles.cellmono}
                    style={{
                      whiteSpace: 'pre-wrap',
                      wordBreak: 'break-word',
                      background: 'var(--color-surface-sunken)',
                      borderRadius: 'var(--radius-sm)',
                      padding: 'var(--space-3)',
                      fontSize: 'var(--text-body-sm)',
                      maxHeight: '240px',
                      overflowY: 'auto',
                      minHeight: '2.5em',
                    }}
                  >
                    {testText}
                    {testRunning && <span className={styles.caret}>▍</span>}
                    {!testRunning && testLatency != null && !testText && '（上游返回空内容）'}
                  </div>
                </div>
              )}
            </div>
            <div className={styles.drawerFoot}>
              <Button variant="ghost" onClick={closeTest}>
                关闭
              </Button>
              <Button variant="primary" onClick={handleRunTest} disabled={testRunning}>
                {testRunning ? '测试中…' : '运行测试'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
