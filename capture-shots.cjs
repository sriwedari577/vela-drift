// Screenshot capture for Vela Drift — my own script, written for this entry.
// Serves game/ locally, renders each ?shot= scene in headless Chromium via
// Playwright, and writes JPEG screenshots into screenshots/.
const { spawn } = require('node:child_process');
const { readFileSync, writeFileSync, mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { chromium } = require('/home/hatch/workspace/makefun-agent/radar-shots/node_modules/playwright-core');

const ROOT = __dirname;
const PORT = 8902;
const SHOTS = JSON.parse(readFileSync(join(ROOT, 'shots.json'), 'utf8'));

function waitForServer(url, tries) {
  return new Promise((resolve, reject) => {
    const attempt = (n) => {
      fetch(url).then((r) => resolve(r.ok)).catch(() => {
        if (n <= 0) return reject(new Error('server did not come up'));
        setTimeout(() => attempt(n - 1), 250);
      });
    };
    attempt(tries);
  });
}

async function main() {
  mkdirSync(join(ROOT, 'screenshots'), { recursive: true });
  const server = spawn('node', ['serve.ts'], {
    cwd: ROOT, env: { ...process.env, PORT: String(PORT) }, stdio: 'pipe',
  });
  server.stdout.on('data', (d) => process.stdout.write('[serve] ' + d));
  server.stderr.on('data', (d) => process.stderr.write('[serve:err] ' + d));
  try {
    await waitForServer('http://localhost:' + PORT + '/', 40);
    const browser = await chromium.launch();
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
    for (const shot of SHOTS) {
      const url = 'http://localhost:' + PORT + '/' + shot.query;
      await page.goto(url, { waitUntil: 'networkidle' });
      await page.waitForTimeout(900);
      const out = join(ROOT, 'screenshots', shot.name);
      // Quality 82 keeps busy starfields well under the 256 KiB cap; retry lower if needed.
      for (const q of [82, 70, 58]) {
        await page.screenshot({ path: out, type: 'jpeg', quality: q });
        const size = require('node:fs').statSync(out).size;
        console.log(shot.name, 'quality', q, size, 'bytes');
        if (size <= 256 * 1024) break;
      }
    }
    console.log('capture errors:', errors.length ? errors : 'none');
    await browser.close();
  } finally {
    server.kill();
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
