import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { parseHTML } from 'linkedom';

const { document } = parseHTML(await readFile(new URL('../web/support.html', import.meta.url), 'utf8'));
const section = (heading) => Array.from(document.querySelectorAll('main > section'))
  .find((node) => node.querySelector('h2')?.textContent === heading);

test('support page keeps routine contact and privacy correspondence separate', () => {
  assert.equal(document.querySelector('meta[name="robots"]').getAttribute('content'), 'noindex,nofollow');
  const support = section('Contact prototype support');
  const privacy = section('Privacy questions and requests');
  assert.equal(support.querySelector('a').getAttribute('href'), 'mailto:support@physiosidekick.com?subject=PhysioSidekick%20support');
  assert.equal(privacy.querySelector('a').getAttribute('href'), 'mailto:theconfidentphysio@gmail.com');
  assert.match(privacy.textContent, /open Your data & privacy and choose Privacy requests/);
  assert.match(privacy.textContent, /without including copies of records or identity documents in the first message/);
});

test('support page explains deliberate sharing of reports and document exports', () => {
  const report = section('Report a problem').textContent;
  assert.match(report, /not sent automatically/);
  assert.match(report, /Do not send a workspace backup, patient information, passwords, access codes/);
  const downloads = section('Find or check a downloaded export');
  assert.equal(downloads.querySelectorAll('ol li').length, 3);
  assert.match(downloads.textContent, /choose Save file/);
  assert.match(downloads.textContent, /check your selection and dates/);
  assert.match(downloads.textContent, /not an account backup/);
});
