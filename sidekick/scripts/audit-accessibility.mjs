// Automated local audit using fictional data. Optional QA dependencies stay
// outside the application lockfile; see docs/continuation-2026-12-02.md.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { resolve } from 'node:path';
import { writeFile } from 'node:fs/promises';
import { accountPages } from '../worker/accounts.js';
import { handlePreviewRequest } from '../preview/auth.js';
const qa = createRequire(resolve(process.env.PHYSIOSIDEKICK_QA_MODULES || 'node_modules', 'package.json'));
let playwright;
try { playwright = qa('playwright'); }
catch {
  if (!process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES) throw new Error('Install optional playwright and axe-core QA dependencies; see continuation documentation.');
  playwright = createRequire(resolve(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES, 'package.json'))('playwright');
}
const axe = qa.resolve('axe-core/axe.min.js');
const port = Number(process.env.PORT || 4173);
const server = spawn(process.execPath, ['scripts/dev.mjs'], { env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'pipe'] });
process.on('exit', () => server.kill());
let browser;
try {
  await Promise.race([
    new Promise(resolveReady => server.stdout.on('data', data => { if (data.toString().includes('Local app preview')) resolveReady(); })),
    once(server, 'exit').then(([code]) => { throw new Error(`Local server exited (${code}).`); })
  ]);
  let launch = { headless: true };
  try {
    const module = qa('@sparticuz/chromium');
    const chromium = module.default || module;
    launch = { ...launch, executablePath: await chromium.executablePath(), args: chromium.args };
  } catch (error) { if (error.code !== 'MODULE_NOT_FOUND') throw error; }
  browser = await playwright.chromium.launch(launch);
  // Local test context only: permits injecting axe; deployed CSP is tested
  // separately by both packaged Worker checks and verify:hosted.
  const page = await browser.newPage({ bypassCSP: true });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const checks = [];
  async function inspect(route, width, percent) {
    await page.evaluate(percent => { document.documentElement.style.fontSize = `${16*percent/100}px`; }, percent);
    await page.addScriptTag({ path: axe });
    const result = await page.evaluate(async () => ({
      heading: document.querySelector('h1')?.textContent || '',
      audit: await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } }),
      overflow: document.documentElement.scrollWidth > innerWidth
    }));
    checks.push({ route, width, text: `${percent}%`, heading: result.heading, overflow: result.overflow,
      violations: result.audit.violations.map(violation => ({ id: violation.id, impact: violation.impact, targets: violation.nodes.map(node => node.target) })) });
  }
  for (const width of [320, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    for (const route of ['overview', 'research', 'library', 'learn', 'cpd', 'fcp', 'practice', 'plans']) {
      await page.goto(`http://127.0.0.1:${port}/?qa=${width}-${route}#${route}`);
      await page.waitForSelector('#main h1');
      for (const percent of [100,150,200]) await inspect(route, width, percent);
    }
    for (const name of ['login', 'register', 'recovery', 'recovery-email', 'preview-gate']) {
      const response = name === 'preview-gate'
        ? await handlePreviewRequest(new Request('https://qa.example/__preview/login'), { PREVIEW_PASSWORD: 'fictional-password-qa-only', PREVIEW_SESSION_SECRET: 'fictional-session-secret-over-32-characters' }, {}, () => { throw new Error('Gate must render directly.'); })
        : await accountPages(new Request(`https://qa.example/__preview/account/${name}`), { ACCOUNT_MODE: 'multi', PREVIEW_OWNER_ID:'fictional-owner', DB: {} });
      await page.setContent(await response.text());
      for (const percent of [100,150,200]) await inspect(`account-${name}`, width, percent);
    }
  }
  const report = { checkedAt: new Date().toISOString(), browser: await browser.version(), axeVersion: qa('axe-core').version,
    scope: 'Local Chromium, fictional account, initial route and authentication-page states, automated WCAG rules and document overflow. CSP bypass only for local axe injection. No physical-device, manual WCAG, VoiceOver or complete workflow approval.', checks, errors };
  const output = process.argv[2] || `docs/accessibility-${report.checkedAt.slice(0, 10)}.json`;
  await writeFile(output, JSON.stringify(report, null, 2) + '\n');
  const failures = checks.filter(check => check.overflow || check.violations.length);
  console.log(JSON.stringify({ checks: checks.length, failures, errors, report: output }));
  if (failures.length || errors.length) process.exitCode = 1;
} finally {
  await browser?.close();
  server.kill();
}
