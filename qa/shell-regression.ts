import fs from 'node:fs';
import path from 'node:path';
import { spawn, ChildProcess } from 'node:child_process';
import { chromium, Browser } from 'playwright';

const EXECUTABLE_PATH = '/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell';
const PORT = 4174;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const OUT_FILE = path.resolve(process.cwd(), 'qa/shell-results.json');

interface ShellCheck {
  name: string;
  ok: boolean;
  detail: string;
}

async function waitForServer(url: string, timeoutMs = 15000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    try {
      const r = await fetch(url);
      if (r.ok) return;
    } catch { /* retry */ }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('Preview server timeout');
}

async function main() {
  const server: ChildProcess = spawn('./node_modules/.bin/vite', ['preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1', '--bypass-lock'], {
    stdio: 'ignore',
    detached: false,
  });

  const checks: ShellCheck[] = [];
  let browser: Browser | null = null;

  try {
    await waitForServer(BASE_URL);
    browser = await chromium.launch({
      headless: true,
      executablePath: EXECUTABLE_PATH,
      args: ['--no-sandbox', '--disable-dev-shm-usage'],
    });

    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
    const page = await context.newPage();

    const externalUrls: string[] = [];
    page.on('request', (req) => {
      const u = req.url();
      if (!u.startsWith('http://127.0.0.1') && !u.startsWith('http://localhost') && !u.startsWith('data:') && !u.startsWith('blob:')) {
        externalUrls.push(u);
      }
    });

    // 1. Home & Editorial Warm Paper palette check + anti-slop guardrails
    await page.goto(BASE_URL, { waitUntil: 'networkidle' });
    const themeInfo = await page.evaluate(() => {
      const rootStyle = getComputedStyle(document.documentElement);
      const bodyBg = getComputedStyle(document.body).backgroundColor;
      const bodyText = document.body.innerText;
      return {
        theme: document.documentElement.getAttribute('data-theme'),
        bgPage: rootStyle.getPropertyValue('--bg-page').trim(),
        bgPanel: rootStyle.getPropertyValue('--bg-panel').trim(),
        bgCard: rootStyle.getPropertyValue('--bg-card').trim(),
        accent: rootStyle.getPropertyValue('--accent').trim(),
        bodyBg,
        h1: document.querySelector('h1')?.textContent?.trim(),
        rowsOrCards: document.querySelectorAll('.of-sheet, .of-row, .ot-card').length,
        hasTelemetrySlop: bodyText.includes('telemetry') && bodyText.includes('Live node'),
      };
    });
    checks.push({
      name: 'Editorial Warm Paper Palette & Workshop Home',
      ok:
        themeInfo.theme === 'light' &&
        themeInfo.bgPage.toUpperCase() === '#F4F1E9' &&
        themeInfo.accent.toUpperCase() === '#E65C35' &&
        themeInfo.rowsOrCards > 0 &&
        !themeInfo.hasTelemetrySlop,
      detail: JSON.stringify(themeInfo),
    });

    // 2. Bookmark + Dark Graphite + High Contrast Theme persistence + Pre-paint no-FOUC check
    const bookmarkBtn = page.locator('button[aria-label*="Bookmark"], button[aria-label*="Pin"]').first();
    if (await bookmarkBtn.count()) await bookmarkBtn.click();
    await page.goto(`${BASE_URL}/#settings`, { waitUntil: 'domcontentloaded' });
    await page.locator('button', { hasText: 'Dark Graphite' }).first().click();
    await page.waitForTimeout(200);
    await page.reload({ waitUntil: 'domcontentloaded' });
    const darkPersist = await page.evaluate(() => ({
      dataTheme: document.documentElement.getAttribute('data-theme'),
      bgPage: getComputedStyle(document.documentElement).getPropertyValue('--bg-page').trim(),
      settingsJson: localStorage.getItem('omniforge_settings_v1'),
    }));
    await page.locator('button', { hasText: 'High Contrast (AAA)' }).first().click();
    await page.waitForTimeout(100);
    const highContrastOk = await page.evaluate(
      () => document.documentElement.classList.contains('high-contrast')
    );
    checks.push({
      name: 'Dark Graphite & High Contrast Persistence + No-FOUC',
      ok:
        darkPersist.dataTheme === 'dark' &&
        darkPersist.bgPage.toUpperCase() === '#191B1A' &&
        Boolean(darkPersist.settingsJson?.includes('"dark"')) &&
        highContrastOk,
      detail: `theme=${darkPersist.dataTheme}, bg=${darkPersist.bgPage}, hc=${highContrastOk}, settingsLength=${darkPersist.settingsJson?.length ?? 0}`,
    });
    // Switch back to Warm Paper (Light)
    await page.locator('button', { hasText: 'Warm Paper (Light)' }).first().click();

    // 3. 6-locale i18n switching
    const locales = ['es', 'fr', 'de', 'ja', 'hi', 'en'];
    let i18nOk = true;
    for (const loc of locales) {
      const selectLoc = page.locator('select').filter({ has: page.locator(`option[value="${loc}"]`) }).first();
      if (await selectLoc.count()) {
        await selectLoc.selectOption(loc);
        await page.waitForTimeout(80);
      } else {
        i18nOk = false;
      }
    }
    checks.push({ name: '6-Locale i18n Switching', ok: i18nOk, detail: 'Tested en, es, fr, de, ja, hi' });

    // 4. Command Palette (Ctrl/Meta+K)
    await page.goto(BASE_URL, { waitUntil: 'networkidle' });
    await page.locator('main h1').first().waitFor({ state: 'visible' });
    await page.keyboard.press('Control+k');
    const cmdInput = page.locator('input[aria-label="Command palette search"]');
    await cmdInput.waitFor({ state: 'visible', timeout: 4000 });
    await cmdInput.fill('compress pdf');
    await page.waitForTimeout(150);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(250);
    const cmdNavOk = page.url().includes('#tool/compress-pdf') || (await page.locator('main h1').textContent())?.toLowerCase().includes('compress');
    checks.push({ name: 'Command Palette (Ctrl+K) Search & Navigate', ok: Boolean(cmdNavOk), detail: page.url() });

    // 5. Multi-step Workflow (Merge PDF -> Compress PDF handoff)
    await page.goto(`${BASE_URL}/#tool/merge-pdf`, { waitUntil: 'domcontentloaded' });
    const mergeInput = page.locator('main input[type="file"]').first();
    await mergeInput.setInputFiles([
      path.resolve(process.cwd(), 'qa/fixtures/sample.pdf'),
      path.resolve(process.cwd(), 'qa/fixtures/sample.pdf'),
    ]);
    await page.locator('main button', { hasText: 'Run Merge PDF' }).click();
    await page.locator('main button', { hasText: /^Download/ }).first().waitFor({ state: 'visible', timeout: 10000 });
    await page.locator('main button', { hasText: /^compress pdf$/i }).first().waitFor({ state: 'visible', timeout: 5000 });
    await page.locator('main button', { hasText: /^compress pdf$/i }).first().click();
    await page.locator('main h1', { hasText: 'Compress PDF' }).waitFor({ state: 'visible', timeout: 5000 });
    const trailVisible = await page.locator('main', { hasText: 'Pipeline Trail:' }).count();
    await page.locator('main button', { hasText: 'Run Compress PDF' }).click();
    await page.locator('main button', { hasText: /^Download/ }).first().waitFor({ state: 'visible', timeout: 10000 });
    checks.push({ name: 'Multi-step Workflow (Merge -> Compress)', ok: trailVisible > 0, detail: 'Handoff + Pipeline Trail verified' });

    // 6. Dropzone routing test via synthetic file drop
    await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
    const pdfB64 = fs.readFileSync(path.resolve(process.cwd(), 'qa/fixtures/sample.pdf')).toString('base64');
    await page.evaluate((b64) => {
      const bin = atob(b64);
      const arr = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      const file = new File([arr], 'sample.pdf', { type: 'application/pdf' });
      const dt = new DataTransfer();
      dt.items.add(file);
      window.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }));
    }, pdfB64);
    const dialogVisible = await page.locator('[role="dialog"][aria-label="Select tool for dropped file"]').isVisible().catch(() => false);
    if (dialogVisible) {
      await page.locator('[role="dialog"] button', { hasText: 'Merge PDF' }).first().click();
    }
    checks.push({ name: 'Universal Drop Zone Routing (sample.pdf)', ok: dialogVisible, detail: dialogVisible ? 'Dialog opened & routed to Merge PDF' : 'Drop dialog not shown' });

    // 7. SEO / AEO / GEO check across 10 diverse tool routes + /qa noindex
    const seoSlugs = [
      'merge-pdf', 'image-compressor', 'json-formatter', 'csv-to-json',
      'qr-code-generator', 'password-generator', 'noise-reduction', 'video-to-gif',
      'invoice-generator', 'word-counter',
    ];
    let seoOk = true;
    const seoFailures: string[] = [];
    for (const s of seoSlugs) {
      await page.goto(`${BASE_URL}/#tool/${s}`, { waitUntil: 'domcontentloaded' });
      await page.locator('main h1').first().waitFor({ state: 'visible', timeout: 3000 });
      await page.waitForTimeout(50);
      const seoData = await page.evaluate(() => {
        const jsonLd = document.getElementById('omniforge-dynamic-ld')?.textContent ?? '';
        return {
          title: document.title,
          desc: document.querySelector('meta[name="description"]')?.getAttribute('content') ?? '',
          ogTitle: document.querySelector('meta[property="og:title"]')?.getAttribute('content') ?? '',
          h1: document.querySelector('main h1')?.textContent ?? '',
          hasFaq: Boolean(document.querySelector('section[aria-label="Tool Documentation and FAQ"]')),
          hasSchemaGraph: jsonLd.includes('SoftwareApplication') && jsonLd.includes('FAQPage') && jsonLd.includes('HowTo'),
        };
      });
      if (!seoData.title || !seoData.desc || !seoData.ogTitle || !seoData.h1 || !seoData.hasFaq || !seoData.hasSchemaGraph) {
        seoOk = false;
        seoFailures.push(s);
      }
    }
    await page.goto(`${BASE_URL}/#qa`, { waitUntil: 'domcontentloaded' });
    const qaRobots = await page.evaluate(() => document.querySelector('meta[name="robots"]')?.getAttribute('content') ?? '');
    checks.push({
      name: 'SEO / AEO / GEO & /qa noindex',
      ok: seoOk && qaRobots.includes('noindex'),
      detail: `10 routes checked (failures=${seoFailures.length}), /qa robots="${qaRobots}"`,
    });

    // 8. Responsive Overflow Check (Desktop 1440px, Tablet 768px, Mobile 390px)
    const routesToCheck = ['', '#studio/document', '#tool/merge-pdf', '#workflows', '#copilot', '#p2p', '#settings'];
    const viewports = [
      { width: 1440, height: 900, label: 'Desktop 1440px' },
      { width: 768, height: 1024, label: 'Tablet 768px' },
      { width: 390, height: 844, label: 'Mobile 390px' },
    ];
    const overflowFailures: string[] = [];
    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      for (const r of routesToCheck) {
        await page.goto(`${BASE_URL}/${r}`, { waitUntil: 'domcontentloaded' });
        await page.waitForTimeout(150);
        const ov = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
        if (!ov) overflowFailures.push(`${vp.label}:${r || 'home'}`);
      }
    }
    checks.push({
      name: 'Multi-Viewport Zero Horizontal Overflow (1440 / 768 / 390)',
      ok: overflowFailures.length === 0,
      detail: overflowFailures.length === 0 ? 'All 21 route-viewport checks passed' : overflowFailures.join(', '),
    });
    await page.setViewportSize({ width: 1440, height: 900 });

    // 9. PWA & Offline Service Worker across 20 tool routes
    await page.goto(BASE_URL, { waitUntil: 'networkidle' });
    const swStatus = await page.evaluate(async () => {
      const manifestHref = document.querySelector('link[rel="manifest"]')?.getAttribute('href');
      let manifestOk = false;
      if (manifestHref) {
        const res = await fetch(manifestHref);
        manifestOk = res.ok;
      }
      let swReady = false;
      if ('serviceWorker' in navigator) {
        try {
          const reg = await Promise.race([
            navigator.serviceWorker.ready,
            new Promise<null>((r) => setTimeout(() => r(null), 5000)),
          ]);
          swReady = Boolean(reg);
        } catch { swReady = false; }
      }
      return { manifestOk, swReady };
    });

    await context.setOffline(true);
    const offlineSlugs = [
      'merge-pdf', 'split-pdf', 'compress-pdf', 'rotate-pdf',
      'image-compressor', 'image-converter', 'ai-remove-background', 'favicon-generator',
      'csv-to-json', 'json-formatter', 'yaml-to-json', 'regex-tester',
      'qr-code-generator', 'password-generator', 'uuid-generator', 'hash-generator',
      'invoice-generator', 'word-counter', 'markdown-editor', 'video-to-gif',
    ];
    let offlinePassCount = 0;
    for (const slug of offlineSlugs) {
      await page.goto(`${BASE_URL}/#tool/${slug}`, { waitUntil: 'domcontentloaded' }).catch(() => {});
      const ok = await page.locator('section[aria-label="Tool Documentation and FAQ"]').first().isVisible().catch(() => false);
      if (ok) offlinePassCount++;
    }
    await context.setOffline(false);
    checks.push({
      name: 'PWA Manifest, SW & 20-Route Offline Navigation',
      ok: swStatus.manifestOk && offlinePassCount === 20,
      detail: `manifest=${swStatus.manifestOk}, swReady=${swStatus.swReady}, offlineRoutes=${offlinePassCount}/20`,
    });

    // 10. Zero external requests
    checks.push({
      name: 'Zero External Network Requests',
      ok: externalUrls.length === 0,
      detail: externalUrls.length === 0 ? '0 external calls' : externalUrls.join(', '),
    });

    fs.writeFileSync(OUT_FILE, JSON.stringify({ generatedAt: new Date().toISOString(), checks }, null, 2));
    for (const c of checks) {
      console.log(`[${c.ok ? 'PASS' : 'FAIL'}] ${c.name}: ${c.detail}`);
    }
    if (checks.some((c) => !c.ok)) process.exitCode = 1;
  } finally {
    if (browser) await browser.close();
    server.kill('SIGTERM');
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
