/**
 * features/billing — 计费/价格域：价格页（公开站）+ 控制台账单/充值。
 * 与后端 bounded context「billing」同名。客户端零泄露：均为 self-scope / public 视图。
 */
export { PricingPage } from './components/PricingPage';
export { BillingPage } from './components/BillingPage';
export { usePricing, toPriceRowVM, toPriceRowVMs, toPricingPageVM } from './model/pricing.model';
export type { GroupPriceVM, PriceRowVM, PricingPageVM } from './model/pricing.model';
export {
  useBalance,
  useMonthSpend,
  useRechargeRecords,
  quotaToUsd,
  quotaUsdValue,
} from './model/billing.model';
export type { BalanceVM, RechargeRecordVM } from './model/billing.model';
