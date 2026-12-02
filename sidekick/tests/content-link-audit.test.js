import test from 'node:test';
import assert from 'node:assert/strict';
import { sourceLinkState } from '../scripts/content-link-status.mjs';

test('a non-authoritative PMC 203 response cannot verify the original clinical source', () => {
  assert.equal(sourceLinkState(203, 'pmc.ncbi.nlm.nih.gov'), 'content_unverified');
  assert.equal(sourceLinkState(200, 'Shoulder Pain Diagnosis, Treatment and Referral Guidelines'), 'reachable');
  assert.equal(sourceLinkState(200, 'Checking your browser'), 'blocked_page');
  assert.equal(sourceLinkState(200, 'Just a moment...'), 'blocked_page');
  assert.equal(sourceLinkState(429, 'Too many requests'), 'access_restricted');
  assert.equal(sourceLinkState(410, 'Gone'), 'not_found');
});
