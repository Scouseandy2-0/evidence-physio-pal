import test from 'node:test';
import assert from 'node:assert/strict';
import { membershipFor } from '../worker/membership.js';

const env = {
  ACCOUNT_MODE: 'multi',
  PREVIEW_OWNER_ID: 'preview-owner',
  PLUS_OWNER_EMAILS: 'preview@example.invalid'
};

function request(id, email) {
  return new Request('https://example.invalid/api/membership', {
    headers: id ? {
      'oai-authenticated-user-id': id,
      'oai-authenticated-user-email': email
    } : {}
  });
}

test('Owner retains Plus after email change', async () => {
  const result = await membershipFor(
    request('preview-owner', 'new@example.invalid'), env
  );
  assert.equal(result.kind, 'owner');
});

test('Original owner email remains supported', async () => {
  const result = await membershipFor(
    request('preview-owner', 'preview@example.invalid'), env
  );
  assert.equal(result.kind, 'owner');
});

test('Other accounts cannot inherit owner Plus by email', async () => {
  const result = await membershipFor(
    request('another-account', 'preview@example.invalid'), env
  );
  assert.equal(result.kind, 'free');
});

test('Anonymous requests cannot inherit owner Plus', async () => {
  const result = await membershipFor(request(null), env);
  assert.equal(result.kind, 'free');
});
