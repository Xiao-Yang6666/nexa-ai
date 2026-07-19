'use client';

/**
 * features/billing/model — 价格页域：服务端状态 hook + 价格视图模型。
 *
 * 接 /api/pricing(PublicView)，零泄露：契约本就不含 cost/profit/上游 B/供应商。
 * 页面只展示接口返回的公开计费倍率，不推导美元价格、官方价或营销折扣。
 */
import { useQuery } from '@tanstack/react-query';
import type { PricingModelEntry, PricingPublicView } from '@/shared/api';
import { ApiError } from '@/shared/api';
import { getPricing } from '@/features/model/api/model.api';

/** 价格对比行视图（零泄露白名单）。 */
export interface PriceRowVM {
  modelName: string;
  displayName: string;
  description: string | null;
  /** 公开模型基础计费倍率；不是 USD 单价。 */
  basePriceRatio: number | null;
  groups: GroupPriceVM[];
}

export interface GroupPriceVM {
  name: string;
  code: string;
  ratio: number | null;
}

export interface PricingPageVM {
  rows: PriceRowVM[];
  pricingVersion: string | null;
}

/** DTO → 价格行 VM（白名单挑字段）。 */
export function toPriceRowVM(entry: PricingModelEntry): PriceRowVM {
  const basePriceRatio =
    typeof entry.base_price_ratio === 'number' && Number.isFinite(entry.base_price_ratio)
      ? entry.base_price_ratio
      : null;
  return {
    modelName: entry.model_name ?? '',
    displayName: entry.display_name || entry.model_name || '',
    description: entry.description || null,
    basePriceRatio,
    groups: (entry.groups ?? []).map((group) => ({
      name: group.name || group.code || '公开分组',
      code: group.code || '',
      ratio: typeof group.ratio === 'number' && Number.isFinite(group.ratio) ? group.ratio : null,
    })),
  };
}

export function toPriceRowVMs(view: PricingPublicView): PriceRowVM[] {
  return (view.models ?? []).map(toPriceRowVM);
}

export function toPricingPageVM(view: PricingPublicView): PricingPageVM {
  return {
    rows: toPriceRowVMs(view),
    pricingVersion: view.pricing_version || null,
  };
}

/** 价格页数据 hook：拉 /api/pricing → 实时公开倍率目录。 */
export function usePricing() {
  return useQuery<PricingPageVM, ApiError>({
    queryKey: ['pricing', 'rows'],
    queryFn: async () => toPricingPageVM(await getPricing()),
    staleTime: 5 * 60 * 1000,
  });
}
