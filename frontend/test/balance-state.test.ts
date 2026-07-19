import assert from 'node:assert/strict';
import { updateBalanceUser } from '../src/features/account/model/balance-state';

const current = { id: 7, name: 'alice', balanceUsd: 10 };
assert.deepEqual(updateBalanceUser(current, 12.5), { id: 7, name: 'alice', balanceUsd: 12.5 });
assert.deepEqual(updateBalanceUser(current, 0), { id: 7, name: 'alice', balanceUsd: 0 });
assert.equal(updateBalanceUser(null, 12.5), null);
assert.deepEqual(updateBalanceUser(current, Number.NaN), current);

console.log('balance state tests passed');
