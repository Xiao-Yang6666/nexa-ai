export const QUOTA_PER_USD = 500_000;

interface QuotaDataLike {
  date?: string;
  count?: number;
  model_name?: string;
  quota?: number;
}

interface ProfitDashboardLike {
  dimension_key?: string;
  sum_quota_sell?: number;
  sum_quota_cost?: number;
  sum_quota_profit?: number;
}

export interface KpiCardVM {
  label: string;
  val: string;
}

export interface TrendPoint {
  date: string;
  count: number;
}

export interface ModelDistItem {
  name: string;
  val: number;
}

export interface TopChannelItem {
  name: string;
  sellUsd: number;
}

export interface AdminDashboardVM {
  kpis: KpiCardVM[];
  trend: TrendPoint[];
  modelDist: ModelDistItem[];
  topChannels: TopChannelItem[];
}

function quotaToUsd(quota: number): number {
  return quota / QUOTA_PER_USD;
}

function isValidProfitRow(item: ProfitDashboardLike): boolean {
  const name = item.dimension_key?.trim() ?? '';
  if (!name || name.toLowerCase() === 'unknown') return false;
  return [item.sum_quota_sell, item.sum_quota_cost, item.sum_quota_profit]
    .some((value) => (value ?? 0) !== 0);
}

export function assembleAdminDashboard(
  quotaData: QuotaDataLike[],
  profit: ProfitDashboardLike[],
): AdminDashboardVM {
  const byDate = new Map<string, number>();
  const byModel = new Map<string, number>();
  let totalCount = 0;
  let totalQuota = 0;
  for (const item of quotaData) {
    const date = item.date ?? '';
    const count = item.count ?? 0;
    byDate.set(date, (byDate.get(date) ?? 0) + count);
    if (item.model_name) {
      byModel.set(item.model_name, (byModel.get(item.model_name) ?? 0) + count);
    }
    totalCount += count;
    totalQuota += item.quota ?? 0;
  }

  const trend: TrendPoint[] = Array.from(byDate.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, count]) => ({ date, count }));
  const todayCount = trend.length ? trend[trend.length - 1].count : 0;

  const modelSorted = Array.from(byModel.entries()).sort((a, b) => b[1] - a[1]);
  const top5 = modelSorted.slice(0, 5);
  const restSum = modelSorted.slice(5).reduce((sum, [, value]) => sum + value, 0);
  const modelTotal = totalCount || 1;
  const modelDist: ModelDistItem[] = top5.map(([name, value]) => ({
    name,
    val: Math.round((value / modelTotal) * 100),
  }));
  if (restSum > 0) {
    modelDist.push({ name: '其他', val: Math.round((restSum / modelTotal) * 100) });
  }

  const validProfit = profit.filter(isValidProfitRow);
  const topChannels: TopChannelItem[] = validProfit
    .slice()
    .sort((a, b) => (b.sum_quota_sell ?? 0) - (a.sum_quota_sell ?? 0))
    .slice(0, 6)
    .map((item) => ({
      name: item.dimension_key?.trim() ?? '',
      sellUsd: quotaToUsd(item.sum_quota_sell ?? 0),
    }));
  const totalSellUsd = validProfit.reduce(
    (sum, item) => sum + quotaToUsd(item.sum_quota_sell ?? 0),
    0,
  );

  const kpis: KpiCardVM[] = [
    { label: '今日请求量', val: todayCount.toLocaleString('en-US') },
    { label: '区间总请求', val: totalCount.toLocaleString('en-US') },
    { label: '区间消费额', val: `$${quotaToUsd(totalQuota).toFixed(2)}` },
    { label: '区间售出额', val: `$${totalSellUsd.toFixed(2)}` },
  ];

  return { kpis, trend, modelDist, topChannels };
}
