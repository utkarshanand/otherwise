// Browser checks against an isolated local project-site URL, not the live site.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const http = require('node:http');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..');
const base = '/otherwise/';
const mime = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp',
  '.md': 'text/plain; charset=utf-8'
};
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://127.0.0.1');
    if (url.pathname === '/favicon.ico') { res.writeHead(204).end(); return; }
    if (!url.pathname.startsWith(base)) { res.writeHead(404).end(); return; }
    let file = path.resolve(root, decodeURIComponent(url.pathname.slice(base.length)));
    if (file !== root && !file.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
    if ((await fs.stat(file)).isDirectory()) {
      if (!url.pathname.endsWith('/')) {
        res.writeHead(301, { Location: url.pathname + '/' + url.search }).end(); return;
      }
      file = path.join(file, 'index.html');
    }
    res.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream' });
    res.end(await fs.readFile(file));
  } catch {
    if (!res.headersSent) res.writeHead(404);
    res.end();
  }
});

async function run() {
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const origin = 'http://127.0.0.1:' + server.address().port;
  const site = origin + base;
  let browser;
  try {
    browser = await chromium.launch({
      ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {})
    });
    const context = await browser.newContext();
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    const failures = [];
    page.on('pageerror', error => failures.push('JS: ' + error.message));
    page.on('response', response => {
      if (response.url().startsWith(origin) && response.status() >= 400)
        failures.push(response.status() + ' ' + new URL(response.url()).pathname);
    });
    // No live network dependencies or user data should enter these checks.
    await context.route('**/*', route => route.request().url().startsWith(origin + '/')
      ? route.continue() : route.abort());
    async function visit(relative, heading) {
      const response = await page.goto(site + relative);
      assert.equal(response.status(), 200, relative);
      await page.getByRole('heading', { name: heading, exact: false }).first().waitFor();
      console.log('Loaded ' + relative);
    }
    await visit('', 'Curiosity takes');
    await page.getByRole('button', { name: 'Change artwork variation' }).click();
    assert.equal(await page.locator('.specimen').getAttribute('data-state'), '1');
    await visit('about/', 'A few different');
    await visit('explorations/', 'Product explorations');
    await visit('elsewhere/', 'You could be more things');
    await visit('dreamscatcher/', 'DreamsCatcher');
    await visit('the-value-of-holding-on/', 'The value of');
    // Felt is deliberately load-only in this stability pass; its existing
    // model suites are run separately. Do not edit or reset any composition.
    await visit('felt/', 'I hear the feeling');
    await page.getByRole('link', { name: 'Open the studio' }).first().click();
    await page.getByRole('heading', { name: 'felt.', exact: true }).waitFor();
    assert.equal(new URL(page.url()).pathname, base + 'felt/studio.html');
    console.log('Felt story → studio navigation passed.');
    await visit('intent-signal/', 'Make what your company knows easier to use');
    await visit('intent-signal/apps/signal/retrieval-lab.html', 'How can outside counsel');
    await page.getByRole('button', { name: 'Capture a decision in Intent' }).click();
    await page.getByRole('heading', { name: 'Enable secure document sharing' }).waitFor();
    await page.getByRole('radio').first().check();
    const rationale = 'Synthetic stability check <b data-stability-probe>literal text</b>';
    await page.getByLabel('Your reasoning').fill(rationale);
    await page.getByRole('button', { name: 'Review decision' }).click();
    await page.getByRole('button', { name: 'Confirm and save' }).click();
    await page.getByRole('link', { name: 'Return to Signal' }).click();
    await page.getByText('New knowledge from Intent').waitFor();
    await page.getByText('Search shared knowledge').click();
    await page.getByLabel('Find records by keyword').fill('Synthetic stability check');
    await page.getByRole('button', { name: 'Find records' }).click();
    await page.locator('#matches').getByText(rationale, { exact: false }).first().waitFor();
    assert.equal(await page.locator('[data-stability-probe]').count(), 0);
    // Reload proves the actual browser store is read again.
    await page.reload();
    await page.getByText('New knowledge from Intent').waitFor();
    console.log('Intent → Signal round trip, persistence, literal rendering passed.');

    await visit('legacy/signal/', 'Know enough');
    await page.getByRole('button', { name: 'Start walkthrough' }).click();
    await page.getByRole('button', { name: 'Continue in Intent' }).click();
    await page.getByText('Evidence transferred. An unresolved decision has been created.').waitFor();
    console.log('Legacy Signal → Intent handoff passed.');
    await visit('legacy/intent/', 'Give AI the context');
    // A tampered same-origin storage value must not become an HTML attribute.
    // This benign sentinel specifically guards the previously raw status class.
    await page.evaluate(() => {
      const state = Object.fromEntries(['PD-01','PD-02','PD-03','PD-04','PD-05'].map(id =>
        [id, {status: 'unresolved', choices: [], history: [], context: ''}]));
      state['PD-01'].status = 'unresolved" data-stability-probe="present';
      localStorage.setItem('intent-v1', JSON.stringify({state, extra: []}));
    });
    await page.goto(site + 'legacy/intent/#decision-workspace');
    await page.reload();
    await page.locator('#decision .badge').waitFor();
    assert.equal(await page.locator('#decision .badge').getAttribute('class'), 'badge unresolved');
    assert.equal(await page.locator('[data-stability-probe]').count(), 0);
    console.log('Legacy stored-status rendering passed.');
    assert.deepEqual(failures, [], 'Browser errors or missing local resources');
    await context.close();
    console.log('Browser smoke checks passed.');
  } finally {
    if (browser) await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
