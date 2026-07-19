/**
 * features/growth — 增长域 public API（每日签到）。
 * 与后端 growth bounded context 同名对齐；仅触达 self-scope 客户视图，零泄露。
 */
export { CheckinPage } from './components/CheckinPage';
export {
  useCheckinStatus,
  useCheckinMutation,
  toCheckinVM,
  quotaToUsd,
} from './model/growth.model';
export type { CheckinVM, CheckinRecordVM } from './model/growth.model';
