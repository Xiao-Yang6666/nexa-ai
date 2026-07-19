/**
 * 利润分析看板数据 hook。
 * 纯数据组装位于 profit-assembly，方便测试并保证管理页面只消费真实有效金额。
 */
import { useQuery } from '@tanstack/react-query';
import type { ProfitDashboardItem, QuotaDataItem } from '@/shared/api';
import { getProfitDashboard, getQuotaData } from '../api/profit.api';
import {
  assembleProfit,
  DAY,
} from './profit-assembly';
import type { ProfitVM } from './profit-assembly';

export { assembleProfit } from './profit-assembly';
export type {
  ProfitBarItem,
  ProfitKpiVM,
  ProfitRow,
  ProfitVM,
  RevCostPoint,
} from './profit-assembly';

/** 利润看板查询 hook（按区间天数，默认近 30 天）。 */
export function useProfitDashboard(days = 30) {
  return useQuery<ProfitVM>({
    queryKey: ['profit', 'dashboard', days],
    queryFn: async () => {
      const end = Math.floor(Date.now() / 1000);
      const start = end - days * DAY;
      const [models, channels, groups, quotaData] = await Promise.all([
        getProfitDashboard('model', start, end),
        getProfitDashboard('channel', start, end),
        getProfitDashboard('group', start, end),
        getQuotaData(start, end),
      ]);
      return assembleProfit(
        models.items ?? ([] as ProfitDashboardItem[]),
        channels.items ?? ([] as ProfitDashboardItem[]),
        groups.items ?? ([] as ProfitDashboardItem[]),
        quotaData ?? ([] as QuotaDataItem[]),
      );
    },
  });
}
