'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { http, type StatusAggregateView } from '@/shared/api';
import { getOptions, updateOption, type OptionItem } from '../api/system.api';
import {
  clearDiskCache,
  getPerformanceStats,
  resetStats,
  type CacheCleanupResult,
} from '../api/ops.api';

const QUOTA_PER_USD = 500_000;

export interface SysSettingsVM {
  registerEnabled: boolean;
  emailVerification: boolean;
  newUserQuotaUsd: string;
}

function find(items: OptionItem[], key: string): string | undefined {
  return items.find((option) => option.key === key)?.value;
}

function asBool(value: string | undefined, fallback: boolean): boolean {
  if (value === 'true' || value === '1') return true;
  if (value === 'false' || value === '0') return false;
  return fallback;
}

export function toSysSettings(
  items: OptionItem[],
  status: StatusAggregateView,
): SysSettingsVM {
  const quota = Number(find(items, 'QuotaForNewUser') ?? '0');
  return {
    registerEnabled: asBool(find(items, 'RegisterEnabled'), status.register_enabled === true),
    emailVerification: asBool(
      find(items, 'EmailVerificationEnabled'),
      status.email_verification === true,
    ),
    newUserQuotaUsd: Number.isFinite(quota) && quota >= 0
      ? (quota / QUOTA_PER_USD).toFixed(2)
      : '0.00',
  };
}

export function usdToQuotaStr(usd: string): string {
  return String(Math.round(Number(usd) * QUOTA_PER_USD));
}

export function validateSysSettings(vm: SysSettingsVM): string | null {
  const quota = Number(vm.newUserQuotaUsd);
  if (!vm.newUserQuotaUsd.trim() || !Number.isFinite(quota) || quota < 0) {
    return '新用户额度必须为不小于 0 的数字';
  }
  if (!Number.isSafeInteger(Math.round(quota * QUOTA_PER_USD))) {
    return '新用户额度超出可保存范围';
  }
  return null;
}

export function useSysSettings() {
  return useQuery({
    queryKey: ['system', 'options'],
    queryFn: async () => {
      const [options, status] = await Promise.all([
        getOptions(),
        http.get<StatusAggregateView>('/api/status'),
      ]);
      return { options, status };
    },
    select: ({ options, status }) => toSysSettings(options, status),
  });
}

export function useSaveOption() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ key, value }: { key: string; value: string }) => updateOption(key, value),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['system', 'options'] });
      queryClient.invalidateQueries({ queryKey: ['public', 'status'] });
    },
  });
}

const BYTES_PER_MB = 1024 * 1024;

export function formatCacheBytes(bytes: number | undefined): string {
  if (bytes === undefined || !Number.isFinite(bytes) || bytes <= 0) return '0 MB';
  return `${Math.round(bytes / BYTES_PER_MB)} MB`;
}

export function usePerformanceStats() {
  return useQuery({
    queryKey: ['system', 'performance'],
    queryFn: getPerformanceStats,
    select: (stats) => stats.disk_cache_info?.total_bytes,
  });
}

export function useClearCache() {
  const queryClient = useQueryClient();
  return useMutation<CacheCleanupResult, unknown, void>({
    mutationFn: clearDiskCache,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['system', 'performance'] });
    },
  });
}

export function useResetStats() {
  const queryClient = useQueryClient();
  return useMutation<void, unknown, void>({
    mutationFn: resetStats,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['system', 'performance'] });
    },
  });
}
