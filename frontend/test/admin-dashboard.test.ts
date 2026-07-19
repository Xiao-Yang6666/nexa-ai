import assert from 'node:assert/strict';
import { assembleAdminDashboard, QUOTA_PER_USD } from '../src/features/dashboard/model/admin-dashboard-assembly';

const view = assembleAdminDashboard(
  [{ date: '2026-07-18', count: 3, quota: QUOTA_PER_USD, model_name: 'model-a' }],
  [
    { dimension_key: ' channel-b ', sum_quota_sell: QUOTA_PER_USD * 2, sum_quota_cost: 1 },
    { dimension_key: 'channel-a', sum_quota_sell: QUOTA_PER_USD, sum_quota_profit: 1 },
    { dimension_key: 'unknown', sum_quota_sell: QUOTA_PER_USD * 100 },
    { dimension_key: ' UNKNOWN ', sum_quota_sell: QUOTA_PER_USD * 100 },
    { dimension_key: '   ', sum_quota_sell: QUOTA_PER_USD * 100 },
    { dimension_key: 'zero-channel', sum_quota_sell: 0, sum_quota_cost: 0, sum_quota_profit: 0 },
  ],
);

assert.deepEqual(view.topChannels, [
  { name: 'channel-b', sellUsd: 2 },
  { name: 'channel-a', sellUsd: 1 },
]);
assert.equal(view.kpis.find((item) => item.label === '区间售出额')?.val, '$3.00');

const emptyProfit = assembleAdminDashboard([], [
  { dimension_key: 'unknown', sum_quota_sell: QUOTA_PER_USD },
  { dimension_key: 'empty', sum_quota_sell: 0, sum_quota_cost: 0, sum_quota_profit: 0 },
]);
assert.deepEqual(emptyProfit.topChannels, []);
assert.equal(emptyProfit.kpis.find((item) => item.label === '区间售出额')?.val, '$0.00');

console.log('admin dashboard assembly tests passed');
