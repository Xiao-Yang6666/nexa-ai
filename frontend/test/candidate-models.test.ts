import assert from 'node:assert/strict';
import test from 'node:test';
import { selectEnabledPublicModelNames } from '../src/features/modelgroup/model/candidate-models';

test('model-group candidates exclude disabled and invalid public models', () => {
  const names = selectEnabledPublicModelNames([
    { public_name: 'gpt-5.6-terra', enabled: true },
    { public_name: 'gpt-5.2', enabled: false },
    { public_name: ' gpt-5.6 ', enabled: true },
    { public_name: 'gpt-5.6', enabled: true },
    { public_name: '', enabled: true },
    { public_name: 'gpt-5.6-sol', enabled: null },
  ]);

  assert.deepEqual(names, ['gpt-5.6', 'gpt-5.6-terra']);
});
