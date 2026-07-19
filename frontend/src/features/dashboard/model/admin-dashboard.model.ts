/**
 * features/dashboard/model/admin-dashboard — 管理后台全局概览视图模型 + hook（AdminAuth）。
 *
 * 区别于本目录 dashboard.model（用户 self-scope KPI）：本文件是 admin 全站维度，
 * 含成本/利润，仅管理后台 AdminDashboardPage 使用。
 *
 * 后端无单一聚合接口，hook 并发拉取两源（按日配额 / 利润看板）并在前端组装：
 *   - KPI、近 N 天趋势、模型分布、Top 渠道。
 * quota（积分）→ USD：new-api 惯例 $1 = 500000 quota。
 */
import { useQuery } from '@tanstack/react-query';
import { getQuotaData, getProfitDashboard } from '../api/dashboard.api';
import { assembleAdminDashboard } from './admin-dashboard-assembly';
export {
  assembleAdminDashboard,
  QUOTA_PER_USD,
  type KpiCardVM,
  type TrendPoint,
  type ModelDistItem,
  type TopChannelItem,
  type AdminDashboardVM,
} from './admin-dashboard-assembly';

const DAY = 86_400;

/** 管理后台全局概览查询 hook（默认近 30 天）。 */
export function useAdminDashboard(days = 30) {
  const end = Math.floor(Date.now() / 1000);
  const start = end - days * DAY;
  return useQuery({
    queryKey: ['admin-dashboard', 'overview', days],
    queryFn: async () => {
      const [quotaData, profit] = await Promise.all([
        getQuotaData(start, end),
        getProfitDashboard('channel', start, end),
      ]);
      return assembleAdminDashboard(quotaData ?? [], profit.items ?? []);
    },
  });
}
