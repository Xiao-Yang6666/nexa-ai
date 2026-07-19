import assert from 'node:assert/strict';
import { formatUsd } from '../src/features/billing/model/billing-format';

assert.equal(formatUsd(-0), '$0.00');
assert.equal(formatUsd(-0.0049), '$0.00');
assert.equal(formatUsd(0.0049), '$0.00');
assert.equal(formatUsd(-0.01), '$-0.01');
assert.equal(formatUsd(1.235), '$1.24');

console.log('billing format tests passed');
