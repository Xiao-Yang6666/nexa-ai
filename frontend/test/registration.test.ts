import assert from 'node:assert/strict';
import {
  buildRegistrationPayload,
  toRegistrationCapabilities,
} from '../src/features/account/model/registration.model';

const closed = toRegistrationCapabilities({ register_enabled: false, email_verification: true });
assert.equal(closed.registerEnabled, false);
assert.equal(closed.emailVerification, true);

const basic = buildRegistrationPayload(
  { username: ' alice ', password: 'password123', email: 'ignored@example.com', verificationCode: '999999' },
  { registerEnabled: true, emailVerification: false },
);
assert.deepEqual(basic, { username: 'alice', password: 'password123' });

const verified = buildRegistrationPayload(
  { username: 'bob', password: 'password123', email: ' bob@example.com ', verificationCode: ' 123456 ' },
  { registerEnabled: true, emailVerification: true },
);
assert.deepEqual(verified, {
  username: 'bob',
  password: 'password123',
  email: 'bob@example.com',
  verification_code: '123456',
});

console.log('registration tests passed');
