'use client';

import { useQuery } from '@tanstack/react-query';
import type { QuotaDataItem, UserLogView } from '@/shared/api';
import { getSelfAccount } from '@/features/billing/api/billing.api';
import { getSelfLogs, getSelfLogStat } from '@/features/log/api/log.api';
import { quotaToUsd } from '@/features/log/model/log.model';
import { getSelfQuotaData } from '../api/dashboard.api';

const DAY_SECONDS = 86_400;
const PERIOD_DAYS = 30;
const CHART_COLORS = [
  '--chart-1',
  '--chart-2',
  '--chart-3',
  '--chart-4',
  '--chart-5',
] as const;

export interface DashboardTrendPoint {
  date: string;
  label: string;
  calls: number;
}

export interface DashboardModelSlice {
  name: string;
  calls: number;
  share: number;
  color: string;
}

export interface DashboardLatencySample {
  model: string;
  averageMs: number;
  samples: number;
}

export interface DashboardRecentCall {
  id: number;
  time: string;
  model: string;
  tokens: number;
  feeUsd: string;
  latencyMs: number | null;
  ok: boolean;
}

export interface DashboardVM {
  periodLabel: string;
  periodCalls: number;
  periodSpendUsd: string;
  balanceUsd: string;
  totalRequests: number;
  trend: DashboardTrendPoint[];
  modelDistribution: DashboardModelSlice[];
  latencySamples: DashboardLatencySample[];
  recentCalls: DashboardRecentCall[];
}

function localDateKey(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function normalizeDateKey(value: string | undefined): string {
  if (!value) return '';
  const matched = value.match(/\d{4}-\d{2}-\d{2}/);
  return matched?.[0] ?? '';
}

function formatTimestamp(timestamp: number | undefined): string {
  if (!timestamp) return '—';
  const date = new Date(timestamp * 1000);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function buildTrend(rows: QuotaDataItem[], endDate: Date): DashboardTrendPoint[] {
  const totals = new Map<string, number>();
  rows.forEach((row) => {
    const key = normalizeDateKey(row.date);
    if (key) totals.set(key, (totals.get(key) ?? 0) + (row.count ?? 0));
  });

  return Array.from({ length: PERIOD_DAYS }, (_, index) => {
    const date = new Date(endDate);
    date.setHours(12, 0, 0, 0);
    date.setDate(date.getDate() - (PERIOD_DAYS - 1 - index));
    const key = localDateKey(date);
    return {
      date: key,
      label: `${date.getMonth() + 1}/${date.getDate()}`,
      calls: totals.get(key) ?? 0,
    };
  });
}

function buildDistribution(rows: QuotaDataItem[]): DashboardModelSlice[] {
  const totals = new Map<string, number>();
  rows.forEach((row) => {
    const name = row.model_name?.trim();
    if (!name) return;
    totals.set(name, (totals.get(name) ?? 0) + (row.count ?? 0));
  });

  const ranked = [...totals.entries()].sort((a, b) => b[1] - a[1]);
  const primary = ranked.slice(0, 4);
  const remaining = ranked.slice(4).reduce((sum, [, calls]) => sum + calls, 0);
  const slices = remaining > 0 ? [...primary, ['其他', remaining] as [string, number]] : primary;
  const total = slices.reduce((sum, [, calls]) => sum + calls, 0);

  return slices.map(([name, calls], index) => ({
    name,
    calls,
    share: total > 0 ? Math.round((calls / total) * 1000) / 10 : 0,
    color: CHART_COLORS[index] ?? '--chart-8',
  }));
}

function isCallLog(log: UserLogView): boolean {
  return log.type === 2 || log.type === 5;
}

function publicModelName(log: UserLogView): string {
  return log.resolved_public_model || log.model_name || log.requested_model || '未知模型';
}

function buildLatencySamples(logs: UserLogView[]): DashboardLatencySample[] {
  const grouped = new Map<string, { total: number; count: number }>();
  logs.filter((log) => isCallLog(log) && (log.use_time ?? 0) > 0).forEach((log) => {
    const model = publicModelName(log);
    const current = grouped.get(model) ?? { total: 0, count: 0 };
    current.total += log.use_time ?? 0;
    current.count += 1;
    grouped.set(model, current);
  });

  return [...grouped.entries()]
    .map(([model, sample]) => ({
      model,
      averageMs: Math.round(sample.total / sample.count),
      samples: sample.count,
    }))
    .sort((a, b) => b.samples - a.samples || b.averageMs - a.averageMs)
    .slice(0, 6);
}

function buildRecentCalls(logs: UserLogView[]): DashboardRecentCall[] {
  return logs.filter(isCallLog).slice(0, 8).map((log) => ({
    id: log.id ?? 0,
    time: formatTimestamp(log.created_at),
    model: publicModelName(log),
    tokens: (log.prompt_tokens ?? 0) + (log.completion_tokens ?? 0),
    feeUsd: quotaToUsd(log.quota, 4),
    latencyMs: (log.use_time ?? 0) > 0 ? (log.use_time ?? 0) : null,
    ok: log.type !== 5,
  }));
}

export function useDashboard() {
  return useQuery({
    queryKey: ['dashboard', 'self', PERIOD_DAYS],
    queryFn: async (): Promise<DashboardVM> => {
      const now = new Date();
      const end = Math.floor(now.getTime() / 1000);
      const start = end - (PERIOD_DAYS - 1) * DAY_SECONDS;
      const [self, stat, quotaRows, logPage] = await Promise.all([
        getSelfAccount(),
        getSelfLogStat(start, end),
        getSelfQuotaData(start, end),
        getSelfLogs({ page: 1, page_size: 50 }),
      ]);

      const trend = buildTrend(quotaRows ?? [], now);
      const logs = logPage.items ?? [];
      return {
        periodLabel: `近 ${PERIOD_DAYS} 天`,
        periodCalls: trend.reduce((sum, point) => sum + point.calls, 0),
        periodSpendUsd: quotaToUsd(stat?.quota, 4),
        balanceUsd: quotaToUsd(self.quota, 2),
        totalRequests: self.request_count ?? 0,
        trend,
        modelDistribution: buildDistribution(quotaRows ?? []),
        latencySamples: buildLatencySamples(logs),
        recentCalls: buildRecentCalls(logs),
      };
    },
  });
}
