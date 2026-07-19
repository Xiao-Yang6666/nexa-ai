'use client';

/**
 * features/model/model — 模型广场域：服务端状态 hooks + DTO→视图模型转换。
 *
 * 视图模型层兜底「客户端零泄露」（产品铁律）：
 * /api/pricing 是 PublicView，契约本就不含 cost/profit/上游模型 B/供应商；
 * 这里再用「显式白名单」从 DTO 挑字段构造 VM——即便后端误返敏感字段，也绝不进 VM、不渲染。
 *
 * 计费模型：一个真实模型一条记录；同一模型可以加入多个可见分组，各组配置独立倍率。
 * base_price_ratio 与 groups[].ratio 都是公开计费倍率，不在客户端推导或展示货币单价。
 * 成本 B 对客户不可见，也不会进入视图模型。
 */
import { useQuery } from '@tanstack/react-query';
import type { PricingModelEntry, PricingPublicView } from '@/shared/api';
import { ApiError } from '@/shared/api';
import { getPricing } from '../api/model.api';

/**
 * 模型在某个可见分组中的计费倍率（零泄露白名单）。
 */
export interface ModelGroupPriceVM {
  /** 分组展示名（如「经济组」） */
  name: string;
  /** 分组编码 */
  code: string;
  /** 分组计费倍率 */
  ratio: number;
}

/**
 * 模型广场卡片视图模型（零泄露白名单）。
 * 只含对外可见字段——无 quota_cost / quota_profit / upstream_name / 供应商。
 */
export interface ModelCardVM {
  /** 对外模型名 A */
  modelName: string;
  /** 展示名（display_name 优先，回退 modelName） */
  displayName: string;
  /** 公开基础计费倍率（base_price_ratio）；缺失时为 null */
  basePriceRatio: number | null;
  /** 该模型所在的可见分组及其倍率（无则空数组） */
  groups: ModelGroupPriceVM[];
  /** 缓存命中倍率（cache_ratio），可选展示 */
  cacheRatio: number | null;
  /** 平台公开配置的模型描述；无则空串 */
  description: string;
  /** 公开支持端点；无则空串 */
  supportedEndpoint: string;
}

/**
 * DTO（PricingModelEntry）→ 卡片视图模型。
 * 显式白名单：只挑允许字段，杜绝敏感字段透传到 UI。
 */
export function toModelCardVM(entry: PricingModelEntry): ModelCardVM {
  const modelName = (entry.model_name ?? '').trim();
  const basePriceRatio =
    typeof entry.base_price_ratio === 'number' && Number.isFinite(entry.base_price_ratio)
      ? entry.base_price_ratio
      : null;
  const groups: ModelGroupPriceVM[] = (entry.groups ?? [])
    .map((g) => ({
      name: (g.name ?? '').trim(),
      code: (g.code ?? '').trim(),
      ratio: typeof g.ratio === 'number' && Number.isFinite(g.ratio) ? g.ratio : 1,
    }))
    .filter((group) => group.name || group.code);

  return {
    modelName,
    displayName: entry.display_name?.trim() || modelName,
    basePriceRatio,
    groups,
    cacheRatio:
      typeof entry.cache_ratio === 'number' && Number.isFinite(entry.cache_ratio)
        ? entry.cache_ratio
        : null,
    description: entry.description?.trim() || '',
    supportedEndpoint: entry.supported_endpoint?.trim() || '',
  };
}

/** 把 PricingPublicView 整体映射成卡片 VM 列表。 */
export function toModelCardVMs(view: PricingPublicView): ModelCardVM[] {
  return (view.models ?? []).map(toModelCardVM).filter((model) => model.modelName);
}

/**
 * 模型广场数据 hook：拉 /api/pricing 并映射成零泄露的卡片 VM 列表。
 * 公开接口，无需鉴权；React Query 管缓存/loading/error。
 */
export function useModelCatalog() {
  return useQuery<ModelCardVM[], ApiError>({
    queryKey: ['pricing', 'models'],
    queryFn: async () => toModelCardVMs(await getPricing()),
    staleTime: 5 * 60 * 1000,
  });
}
