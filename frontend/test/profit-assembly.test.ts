import assert from 'node:assert/strict';
import { assembleProfit, QUOTA_PER_USD } from '../src/features/profit/model/profit-assembly';

const tinyQuota = 2_499;
const oneCentQuota = 2_500;

const withCent = assembleProfit(
  [{ dimension_key: 'tiny-model', sum_quota_sell: tinyQuota }],
  [
    { dimension_key: 'tiny-channel', sum_quota_sell: tinyQuota },
    { dimension_key: 'cent-channel', sum_quota_sell: oneCentQuota },
    { dimension_key: 'unknown', sum_quota_sell: QUOTA_PER_USD },
  ],
  [{ dimension_key: 'tiny-group', sum_quota_profit: -tinyQuota }],
  [],
);

assert.equal(withCent.hasData, true);
assert.deepEqual(withCent.modelRows, []);
assert.deepEqual(withCent.groupRows, []);
assert.deepEqual(withCent.channelRows.map((row) => row.name), ['cent-channel']);
assert.equal(withCent.kpis.find((item) => item.label === '总营收（售价合计）')?.val, '$0.01');

const withoutMeaningfulData = assembleProfit(
  [{ dimension_key: 'tiny-model', sum_quota_profit: tinyQuota }],
  [{ dimension_key: 'tiny-channel', sum_quota_cost: -tinyQuota }],
  [{ dimension_key: 'unknown', sum_quota_sell: QUOTA_PER_USD }],
  [{ date: '2026-07-18', quota: QUOTA_PER_USD }],
);

assert.equal(withoutMeaningfulData.hasData, false);
assert.deepEqual(withoutMeaningfulData.modelRows, []);
assert.deepEqual(withoutMeaningfulData.channelRows, []);
assert.deepEqual(withoutMeaningfulData.groupRows, []);

console.log('profit assembly tests passed');
