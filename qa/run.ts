import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawn, ChildProcess } from 'node:child_process';
import { chromium, Browser } from 'playwright';
import { QA_REGISTRY, ToolQaSpec } from './registry';
import { verifyArtifact } from './verify';

const EXECUTABLE_PATH = '/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell';
const PREVIEW_PORT = 4173;
const BASE_URL = `http://127.0.0.1:${PREVIEW_PORT}`;
const FIXTURES_DIR = path.resolve(process.cwd(), 'qa/fixtures');
const FAILURES_DIR = path.resolve(process.cwd(), 'qa/failures');
const RESULTS_FILE = path.resolve(process.cwd(), 'qa/results.json');

interface ToolRunResult {
  slug: string;
  name: string;
  studio: string;
  engine: string;
  mode: string;
  status: 'PASS' | 'FAIL' | 'BROKEN';
  durationMs: number;
  summary: string;
  error?: string;
  consoleErrors: string[];
  externalRequests: string[];
}

function parseArgs() {
  const args = process.argv.slice(2);
  const selfTest = args.includes('--self-test');
  const changed = args.includes('--changed');
  const onlyArg = args.find((a) => a.startsWith('--only='))?.split('=')[1];
  const studioArg = args.find((a) => a.startsWith('--studio='))?.split('=')[1];
  const rangeArg = args.find((a) => a.startsWith('--range='))?.split('=')[1];
  const concArg = args.find((a) => a.startsWith('--concurrency='))?.split('=')[1];
  const concurrency = Math.max(1, Math.min(6, Number(concArg || 3)));
  return {
    selfTest,
    changed,
    only: onlyArg ? onlyArg.split(',').filter(Boolean) : null,
    studio: studioArg || null,
    range: rangeArg ? rangeArg.split(':').map(Number) as [number, number] : null,
    concurrency,
  };
}

function filterChangedTools(all: ToolQaSpec[]): ToolQaSpec[] {
  try {
    const changedFiles = execFileSync('git', ['diff', '--name-only', 'HEAD'], { encoding: 'utf8' })
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    if (changedFiles.length === 0) return all;
    const engines = new Set<string>();
    for (const f of changedFiles) {
      if (f.includes('PdfWorkbench') || f.includes('pdfEngine')) engines.add('pdf-workbench');
      if (f.includes('ImageWorkbench') || f.includes('imageEngine') || f.includes('gifEngine')) {
        engines.add('image-workbench');
        engines.add('image-ai');
      }
      if (f.includes('MediaWorkbench') || f.includes('audioEngine')) {
        engines.add('video-workbench');
        engines.add('audio-workbench');
      }
      if (f.includes('DataDevTextWorkbench') || f.includes('dataTextEngine')) {
        engines.add('data-workbench');
        engines.add('dev-workbench');
        engines.add('text-workbench');
      }
      if (f.includes('BizSocialUtilSecProdWorkbench')) {
        engines.add('business-workbench');
        engines.add('social-workbench');
        engines.add('design-workbench');
        engines.add('utilities-workbench');
        engines.add('security-workbench');
        engines.add('product-workbench');
      }
      if (f.includes('App.tsx') || f.includes('ToolWorkspaceView') || f.includes('toolRegistry')) {
        return all;
      }
    }
    return engines.size > 0 ? all.filter((t) => engines.has(t.engine)) : all;
  } catch {
    return all;
  }
}

async function waitForServer(url: string, timeoutMs = 20000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Preview server did not respond at ${url} within ${timeoutMs}ms`);
}

async function runSingleTool(
  page: import('playwright').Page,
  spec: ToolQaSpec,
  needsFullLoad: boolean,
  consoleErrors: string[],
  externalRequests: string[]
): Promise<ToolRunResult> {
  const t0 = Date.now();
  consoleErrors.length = 0;
  externalRequests.length = 0;

  try {
    if (needsFullLoad) {
      await page.goto(`${BASE_URL}/${spec.route}`, { waitUntil: 'domcontentloaded', timeout: 15000 });
    } else {
      await page.evaluate((hash) => {
        window.location.hash = hash;
      }, spec.route);
    }

    await page.locator('main h1').filter({ hasText: spec.name }).first().waitFor({ state: 'visible', timeout: 10000 });

    // Upload fixtures if needed
    if (spec.fixtures.length > 0) {
      const fileInput = page.locator('main input[type="file"]').first();
      await fileInput.waitFor({ state: 'attached', timeout: 5000 });
      await fileInput.setInputFiles(spec.fixtures.map((f) => path.join(FIXTURES_DIR, f)));
      await page.waitForTimeout(30);
    }

    // Enter password if required
    if (spec.password) {
      const pwInput = page.locator('main input[type="password"], main input[placeholder*="Passphrase"]').first();
      if (await pwInput.count()) {
        await pwInput.fill(spec.password);
      }
    }

    // Click primary action button inside main
    const escapedPattern = spec.actionButtonPattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const actionBtn = page.locator('main button', { hasText: new RegExp(`^\\s*${escapedPattern}`) }).first();
    await actionBtn.waitFor({ state: 'visible', timeout: 6000 });

    // Some tools (like P2P export card) trigger download immediately on button click
    const immediateDownload = spec.engine === 'p2p-share';
    let downloadEventPromise: Promise<import('playwright').Download | null> | null = null;
    if (immediateDownload) {
      downloadEventPromise = page.waitForEvent('download', { timeout: 15000 }).catch(() => null);
    }

    await actionBtn.click();

    let downloadedBuf: Buffer | null = null;

    if (immediateDownload && downloadEventPromise) {
      const dl = await downloadEventPromise;
      if (dl) {
        const dlPath = await dl.path();
        if (dlPath) downloadedBuf = fs.readFileSync(dlPath);
      }
    } else {
      // Wait for Download button to appear in Result Card
      const dlBtn = page.locator('main button', { hasText: /^\s*Download/ }).first();
      await dlBtn.waitFor({ state: 'visible', timeout: 22000 });

      const [dl] = await Promise.all([
        page.waitForEvent('download', { timeout: 15000 }),
        dlBtn.click(),
      ]);
      const dlPath = await dl.path();
      if (dlPath) {
        downloadedBuf = fs.readFileSync(dlPath);
      }
    }

    if (!downloadedBuf) {
      throw new Error('Download did not produce a readable file');
    }

    if (externalRequests.length > 0) {
      throw new Error(`External network request detected: ${externalRequests.join(', ')}`);
    }
    if (consoleErrors.length > 0) {
      throw new Error(`Console/page error: ${consoleErrors[0]}`);
    }

    const vRes = await verifyArtifact(downloadedBuf, spec.verify);
    if (!vRes.ok) {
      return {
        slug: spec.slug,
        name: spec.name,
        studio: spec.studio,
        engine: spec.engine,
        mode: spec.mode,
        status: 'FAIL',
        durationMs: Date.now() - t0,
        summary: vRes.summary,
        error: vRes.error,
        consoleErrors: [...consoleErrors],
        externalRequests: [...externalRequests],
      };
    }

    return {
      slug: spec.slug,
      name: spec.name,
      studio: spec.studio,
      engine: spec.engine,
      mode: spec.mode,
      status: 'PASS',
      durationMs: Date.now() - t0,
      summary: vRes.summary,
      consoleErrors: [...consoleErrors],
      externalRequests: [...externalRequests],
    };
  } catch (err) {
    fs.mkdirSync(FAILURES_DIR, { recursive: true });
    await page.screenshot({ path: path.join(FAILURES_DIR, `${spec.slug}.png`), fullPage: false }).catch(() => {});
    return {
      slug: spec.slug,
      name: spec.name,
      studio: spec.studio,
      engine: spec.engine,
      mode: spec.mode,
      status: 'BROKEN',
      durationMs: Date.now() - t0,
      summary: 'Execution error',
      error: err instanceof Error ? err.message : String(err),
      consoleErrors: [...consoleErrors],
      externalRequests: [...externalRequests],
    };
  }
}

async function main() {
  const { selfTest, changed, only, studio, range, concurrency } = parseArgs();

  if (!fs.existsSync(path.resolve(process.cwd(), 'dist/index.html'))) {
    console.log('dist/ missing — building applet first...');
    execFileSync('npm', ['run', 'build'], { stdio: 'inherit' });
  }

  let targets = QA_REGISTRY;
  if (selfTest) {
    const sampleSlugs = ['merge-pdf', 'image-compressor', 'csv-to-json', 'qr-code-generator-biz', 'password-generator'];
    targets = QA_REGISTRY.filter((t) => sampleSlugs.includes(t.slug));
  } else if (only) {
    targets = QA_REGISTRY.filter((t) => only.includes(t.slug));
  } else if (studio) {
    targets = QA_REGISTRY.filter((t) => t.studio === studio);
  } else if (changed) {
    targets = filterChangedTools(QA_REGISTRY);
  }
  if (range && Number.isFinite(range[0]) && Number.isFinite(range[1])) {
    targets = targets.slice(range[0], range[1]);
  }

  console.log(`Starting QA harness on ${targets.length} tool(s) (concurrency=${concurrency})...`);

  const server: ChildProcess = spawn('./node_modules/.bin/vite', ['preview', '--port', String(PREVIEW_PORT), '--strictPort', '--host', '127.0.0.1', '--bypass-lock'], {
    stdio: 'ignore',
    detached: false,
  });

  let browser: Browser | null = null;
  const startedAt = Date.now();
  const watchdog = setTimeout(() => {
    console.error('QA runner watchdog timeout (420s) — force-killing preview server & exiting...');
    try { server.kill('SIGKILL'); } catch { /* ignore */ }
    try { void browser?.close(); } catch { /* ignore */ }
    process.exit(1);
  }, 420_000);
  try {
    await waitForServer(BASE_URL);
    browser = await chromium.launch({
      headless: true,
      executablePath: EXECUTABLE_PATH,
      args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
    });

    const results: ToolRunResult[] = new Array(targets.length);
    let cursor = 0;
    let completed = 0;

    const worker = async () => {
      let ctx = await browser!.newContext({ acceptDownloads: true });
      let page = await ctx.newPage();
      const consoleErrors: string[] = [];
      const externalRequests: string[] = [];
      const attachListeners = (p: import('playwright').Page) => {
        p.on('console', (msg) => {
          if (msg.type() === 'error') consoleErrors.push(msg.text());
        });
        p.on('pageerror', (err) => consoleErrors.push(err.message));
        p.on('request', (req) => {
          const u = req.url();
          if (
            !u.startsWith('http://127.0.0.1') &&
            !u.startsWith('http://localhost') &&
            !u.startsWith('data:') &&
            !u.startsWith('blob:')
          ) {
            externalRequests.push(u);
          }
        });
      };
      attachListeners(page);

      let runsOnPage = 0;
      try {
        while (true) {
          const idx = cursor++;
          if (idx >= targets.length) break;
          if (runsOnPage >= 50) {
            await Promise.race([page.close().catch(() => {}), new Promise((r) => setTimeout(r, 1500))]);
            page = await ctx.newPage();
            attachListeners(page);
            runsOnPage = 0;
          }
          const spec = targets[idx];
          const needsFullLoad = runsOnPage === 0;
          const timeoutPromise = new Promise<ToolRunResult>((resolve) =>
            setTimeout(
              () =>
                resolve({
                  slug: spec.slug,
                  name: spec.name,
                  studio: spec.studio,
                  engine: spec.engine,
                  mode: spec.mode,
                  status: 'BROKEN',
                  durationMs: 35000,
                  summary: 'Hard timeout',
                  error: 'Tool execution exceeded 35000ms hard watchdog',
                  consoleErrors: [...consoleErrors],
                  externalRequests: [...externalRequests],
                }),
              35_000
            )
          );
          const res = await Promise.race([
            runSingleTool(page, spec, needsFullLoad, consoleErrors, externalRequests),
            timeoutPromise,
          ]);
          if (res.status !== 'PASS') {
            await Promise.race([ctx.close().catch(() => {}), new Promise((r) => setTimeout(r, 1500))]);
            ctx = await browser!.newContext({ acceptDownloads: true });
            page = await ctx.newPage();
            attachListeners(page);
            runsOnPage = 0;
          } else {
            runsOnPage++;
          }
          results[idx] = res;
          completed++;
          if (res.status !== 'PASS') {
            console.error(`[${res.status}] ${res.slug} (${res.engine}:${res.mode}) -> ${res.error}`);
          } else if (completed % 50 === 0 || completed === targets.length) {
            console.log(`Progress: ${completed}/${targets.length} verified...`);
          }
        }
      } finally {
        await Promise.race([ctx.close().catch(() => {}), new Promise((r) => setTimeout(r, 1500))]);
      }
    };

    await Promise.all(Array.from({ length: concurrency }, () => worker()));

    const pass = results.filter((r) => r.status === 'PASS').length;
    const fail = results.filter((r) => r.status === 'FAIL').length;
    const broken = results.filter((r) => r.status === 'BROKEN').length;
    const missing = selfTest || only || studio || range || changed ? 0 : Math.max(0, QA_REGISTRY.length - results.length);

    const report = {
      generatedAt: new Date().toISOString(),
      total: results.length,
      registryTotal: QA_REGISTRY.length,
      pass,
      fail,
      broken,
      missing,
      durationMs: Date.now() - startedAt,
      results,
    };

    if (!selfTest && !only && !studio && !range) {
      fs.writeFileSync(RESULTS_FILE, JSON.stringify(report, null, 2));
    }

    console.log(`\nQA COMPLETE: PASS=${pass}/${results.length}, FAIL=${fail}, BROKEN=${broken}, MISSING=${missing} (${Math.round(report.durationMs / 1000)}s)`);
    if (fail > 0 || broken > 0 || missing > 0) {
      process.exitCode = 1;
    }
  } finally {
    clearTimeout(watchdog);
    if (browser) await Promise.race([browser.close().catch(() => {}), new Promise((r) => setTimeout(r, 1500))]);
    server.kill('SIGTERM');
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
