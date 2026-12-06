// Rendered account dialog events with fictional account records.
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseHTML } from 'linkedom';
import { readFileSync } from 'node:fs';
import { emptyWorkspace } from '../web/workspace-data.js';

const tick = () => new Promise(resolve => setImmediate(resolve));
let serial = 0;

test('owner account dialog lists reviewers, disables them and removes an account', async () => {
  const { window, document } = parseHTML(readFileSync('web/index.html', 'utf8'));
  const keys = ['window', 'document', 'location', 'localStorage', 'fetch', 'FormData', 'requestAnimationFrame'];
  const prior = Object.fromEntries(keys.map(key => [key, globalThis[key]]));
  let hash = '#home';
  let reviewerDisabled = false;
  let reviewerExists = true;
  const calls = [], downloads=[];
  const createURL=URL.createObjectURL;
  const revokeURL=URL.revokeObjectURL;
  URL.createObjectURL=blob=>{downloads.push(blob);return 'blob:fictional-account-export';};
  URL.revokeObjectURL=()=>{};
  let exportMatches=true;
  const location = {
    get hash() { return hash; },
    set hash(value) { hash = value.startsWith('#') ? value : `#${value}`; queueMicrotask(() => window.dispatchEvent(new window.Event('hashchange'))); },
    origin: 'https://app.example',
    assign() {}
  };
  const owner = { id: 'preview-owner', email: 'preview@example.invalid', name: 'Preview owner', role: 'owner', createdAt: Date.now() - 86400000, disabledAt: null };
  const reviewer = () => ({ id: 'acct_reviewer', email: 'reviewer@example.invalid', name: 'Reviewer One', role: 'member', createdAt: Date.now() - 3600000, disabledAt: reviewerDisabled ? Date.now() : null });
  const membership = { kind: 'owner', expiresAt: null, canStartTrial: false, trialUsed: false, billingEnabled: false, billingManageable: false, hasBillingAccount: false };

  Object.assign(globalThis, {
    window, document, location,
    localStorage: { getItem() { return null; }, setItem() {}, removeItem() {} },
    FormData: class { constructor(form) { this.form = form; } *[Symbol.iterator]() { for (const element of this.form.querySelectorAll('[name]')) yield [element.name, element.value]; } },
    requestAnimationFrame: fn => setTimeout(fn, 0)
  });
  window.HTMLElement.prototype.focus = function () {};
  window.matchMedia = () => ({ matches: false });
  window.scrollTo = () => {};
  const dialog = document.querySelector('dialog');
  dialog.open = false;
  dialog.showModal = () => { dialog.open = true; };
  dialog.close = () => { dialog.open = false; };

  globalThis.fetch = async (url, options = {}) => {
    calls.push({ url, method: options.method || 'GET', body: options.body ? JSON.parse(options.body) : null });
    if (url === '/api/account') return Response.json({ mode: 'multi', preview: true, account: owner, session: { expiresAt: Date.now() + 604800000 } });
    if (url === '/api/workspace') return Response.json({ membership, account: { id: owner.id, name: owner.name }, workspace: emptyWorkspace(), revision: 0, updatedAt: null });
    if (url === '/api/account/export') return Response.json({account:{id:exportMatches?owner.id:'different-fictional-account'},workspace:emptyWorkspace(),privacyRequestsTruncated:true});
    if (url === '/api/account/accounts') return Response.json({ accounts: reviewerExists ? [owner, reviewer()] : [owner] });
    if (url === '/api/account/invites') return Response.json({ invites: [] });
    if (url === '/api/account/admin/disable') {
      reviewerDisabled = options.body ? JSON.parse(options.body).disabled !== false : true;
      return Response.json({ updated: true, disabled: reviewerDisabled });
    }
    if (url === '/api/account/admin/delete') {
      reviewerExists = false;
      return Response.json({ deleted: true });
    }
    return Response.json({ error: 'Unexpected request' }, { status: 404 });
  };

  try {
    await import(`../web/app.js?account-ui-${serial++}`);
    await tick();
    await tick();
    document.querySelector('#account-button').click();
    await tick();
    await tick();
    await new Promise(resolve => setTimeout(resolve, 0));

    assert.equal(dialog.open, true);
    assert.match(dialog.textContent, /Security & recovery/);
    assert.equal(
      document.querySelector('#account-recovery-setup').getAttribute('href'),
      '/__preview/account/recovery-setup'
    );
    assert.equal(
      document.querySelector('#account-recovery-email').getAttribute('href'),
      '/__preview/account/recovery-email'
    );

    const text = dialog.textContent;
    assert.match(text, /Your account/);
    assert.match(text, /preview@example\.invalid/);
    assert.match(text, /Invite a reviewer/);
    assert.match(text, /Reviewer accounts/);
    assert.match(text, /reviewer@example\.invalid/);

    document.querySelector('#account-export').click();
    await tick();await tick();
    assert.equal(downloads.length,1);
    assert.match(document.querySelector('#account-export-status').textContent,/latest 100 privacy requests/);
    exportMatches=false;
    document.querySelector('#account-export').click();
    await tick();await tick();
    assert.equal(downloads.length,1);
    assert.match(document.querySelector('#account-export-status').textContent,/signed-in account changed/);
    assert.equal(document.querySelector('#account-export').disabled,false);

    const disable = document.querySelector('[data-toggle-account]');
    assert.equal(disable.textContent, 'Disable reviewer');
    disable.click();
    await tick();
    await tick();
    await new Promise(resolve => setTimeout(resolve, 0));
    const disableCall = calls.find(call => call.url === '/api/account/admin/disable');
    assert.deepEqual(disableCall.body, { accountId: 'acct_reviewer', disabled: true });
    assert.equal(document.querySelector('[data-toggle-account]').textContent, 'Enable reviewer');

    document.querySelector('[data-remove-account]').click();
    await tick();
    assert.match(dialog.textContent, /Remove reviewer account/);
    document.querySelector('#remove-confirm').value = 'DELETE';
    document.querySelector('#remove-account').click();
    await tick();
    await tick();
    await new Promise(resolve => setTimeout(resolve, 0));
    const deleteCall = calls.find(call => call.url === '/api/account/admin/delete');
    assert.deepEqual(deleteCall.body, { accountId: 'acct_reviewer', confirm: 'DELETE' });
    assert.match(dialog.textContent, /No reviewer accounts yet/);
    document.querySelector('#data-button').click();assert.ok(document.querySelector('#privacy-account-settings'));assert.equal(document.querySelector('a[href^="/signout-with-chatgpt"]'),null);document.querySelector('#privacy-account-settings').click();await tick();await tick();assert.match(dialog.textContent,/Your account/);
  } finally {
    URL.createObjectURL=createURL;URL.revokeObjectURL=revokeURL;
    for (const key of keys) {
      if (prior[key] === undefined) delete globalThis[key];
      else globalThis[key] = prior[key];
    }
  }
});
