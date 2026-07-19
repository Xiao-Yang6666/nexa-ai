/**
 * shared/api/mock-pricing — 开发期 /api/pricing 桩数据。
 *
 * 严格对齐 openapi PricingPublicView（components.schemas.PricingPublicView）：
 * models[] 仅含 { model_name, base_price_ratio, display_name, description,
 * groups[], supported_endpoint, cache_ratio }，外加 group_ratio / auto_groups / pricing_version。
 *
 * 客户端零泄露（产品铁律）：本桩绝不含成本(quota_cost)/利润(quota_profit)/
 * 上游真实模型 B(upstream_name)/供应商——契约 PublicView 本就裁掉了这些，桩亦不臆造。
 *
 * 一个公开模型对应一条记录；base_price_ratio 与 groups[].ratio 都是计费倍率，
 * mock 统一使用 ×1 的中性值，不推导 USD 单价或折扣承诺。
 */
import type { PricingPublicView } from './pricing.types';

export const MOCK_PRICING: PricingPublicView = {
  pricing_version: '2026-07-15',
  auto_groups: ['default'],
  group_ratio: {
    default: 1,
  },
  models: [
    { model_name: 'gpt-5.6', display_name: 'GPT-5.6', base_price_ratio: 1, groups: [{ name: '默认组', code: 'default', ratio: 1 }], supported_endpoint: 'chat' },
    { model_name: 'gpt-5.6-sol', display_name: 'GPT-5.6 Sol', base_price_ratio: 1, groups: [{ name: '默认组', code: 'default', ratio: 1 }], supported_endpoint: 'chat' },
    { model_name: 'gpt-5.6-terra', display_name: 'GPT-5.6 Terra', base_price_ratio: 1, groups: [{ name: '默认组', code: 'default', ratio: 1 }], supported_endpoint: 'chat' },
    { model_name: 'gpt-5.6-luna', display_name: 'GPT-5.6 Luna', base_price_ratio: 1, groups: [{ name: '默认组', code: 'default', ratio: 1 }], supported_endpoint: 'chat' },
  ],
};
