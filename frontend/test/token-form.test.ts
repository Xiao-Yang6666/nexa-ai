import assert from 'node:assert/strict';
import { neutralExampleModel, resolveTokenExpiry } from '../src/features/token/model/token-form.model';

assert.equal(resolveTokenExpiry('never', 1_000), -1);
assert.equal(resolveTokenExpiry('30d', 1_000), 1_000 + 30 * 86_400);
assert.equal(resolveTokenExpiry('90d', 1_000), 1_000 + 90 * 86_400);
assert.equal(neutralExampleModel(['', ' model-a ']), 'model-a');
assert.equal(neutralExampleModel([]), 'your-model-name');

console.log('token form tests passed');
