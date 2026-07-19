export const QUOTA_PER_USD = 500_000;

const DAY = 86_400;

export interface ProfitDashboardItemLike {
  dimension_key?: string;
  sum_quota_sell?: number;
  sum_quota_cost?: number;
  sum_quota_profit?: number;
  profit_rate?: number;
}

export interface QuotaDataItemLike {
  date?: string;
  quota?: number;
  count?: number;
}

export interface ProfitKpiVM {
  label: string;
  val: string;
  valCls?: 'profit' | 'rateOk' | 'rateLow';
}

export interface RevCostPoint {
  date: string;
  rev: number;
  cost: number;
}

export interface ProfitBarItem {
  name: string;
  val: number;
}

export interface ProfitRow {
  name: string;
  sell: number;
  cost: number;
  profit: number;
  rate: number;
}

export interface ProfitVM {
  hasData: boolean;
  kpis: ProfitKpiVM[];
  trend: RevCostPoint[];
  byModelBars: ProfitBarItem[];
  byChannelBars: ProfitBarItem[];
  modelRows: ProfitRow[];
  channelRows: ProfitRow[];
  groupRows: ProfitRow[];
}

function quotaToUsd(quota: number): number {
  return quota / QUOTA_PER_USD;
}

function toRow(item: ProfitDashboardItemLike): ProfitRow {
  const sell = quotaToUsd(item.sum_quota_sell ?? 0);
  const cost = quotaToUsd(item.sum_quota_cost ?? 0);
  const profit = quotaToUsd(item.sum_quota_profit ?? 0);
  const rate =
    (typeof item.profit_rate === 'number' ? item.profit_rate : sell > 0 ? profit / sell : 0) * 100;
  return { name: item.dimension_key?.trim() || '—', sell, cost, profit, rate };
}

/** 只保留至少有一项会显示为 0.01 美元的真实数据。 */
function isMeaningfulRow(row: ProfitRow): boolean {
  const key = row.name.trim().toLowerCase();
  if (!key || key === '—' || key === 'unknown') return false;
  return [row.sell, row.cost, row.profit].some(
    (value) => Math.round(Math.abs(value) * 100) !== 0,
  );
}

function toTrend(quotaData: QuotaDataItemLike[]): RevCostPoint[] {
  const byDate = new Map<string, number>();
  for (const item of quotaData) {
    const date = item.date ?? '';
    byDate.set(date, (byDate.get(date) ?? 0) + (item.quota ?? 0));
  }
  return Array.from(byDate.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, quota]) => ({ date, rev: quotaToUsd(quota), cost: 0 }));
}

export function assembleProfit(
  models: ProfitDashboardItemLike[],
  channels: ProfitDashboardItemLike[],
  groups: ProfitDashboardItemLike[],
  quotaData: QuotaDataItemLike[],
): ProfitVM {
  const modelRows = models.map(toRow).filter(isMeaningfulRow).sort((a, b) => b.profit - a.profit);
  const channelRows = channels.map(toRow).filter(isMeaningfulRow).sort((a, b) => b.profit - a.profit);
  const groupRows = groups.map(toRow).filter(isMeaningfulRow).sort((a, b) => b.profit - a.profit);

  const totSell = channelRows.reduce((sum, row) => sum + row.sell, 0);
  const totCost = channelRows.reduce((sum, row) => sum + row.cost, 0);
  const totProfit = channelRows.reduce((sum, row) => sum + row.profit, 0);
  const overallRate = totSell > 0 ? (totProfit / totSell) * 100 : 0;

  const kpis: ProfitKpiVM[] = [
    { label: '总营收（售价合计）', val: `$${totSell.toFixed(2)}` },
    { label: '总成本（进货合计）', val: `$${totCost.toFixed(2)}` },
    { label: '总利润', val: `$${totProfit.toFixed(2)}`, valCls: 'profit' },
    {
      label: '整体利润率',
      val: `${overallRate.toFixed(1)}%`,
      valCls: overallRate < 20 ? 'rateLow' : 'rateOk',
    },
  ];

  return {
    hasData: modelRows.length > 0 || channelRows.length > 0 || groupRows.length > 0,
    kpis,
    trend: toTrend(quotaData),
    byModelBars: modelRows.slice(0, 6).map((row) => ({ name: row.name, val: Math.round(row.profit) })),
    byChannelBars: channelRows.slice(0, 6).map((row) => ({ name: row.name, val: Math.round(row.profit) })),
    modelRows,
    channelRows,
    groupRows,
  };
}

export { DAY };
