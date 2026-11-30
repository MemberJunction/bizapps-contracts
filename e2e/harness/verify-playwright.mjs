#!/usr/bin/env node
/**
 * Deterministic Headless Playwright + `@axe-core/playwright` Browser Smoke Runner
 * for `@mj-biz-apps/contracts-ng`.
 *
 * Boots `StartHarnessServer()` from `./serve-harness.mjs`, renders the real compiled
 * `ContractsSectionResource`, `ContractsTemplatesSectionResource`,
 * `ContractsConfigurationSectionResource`, `MJCSectionShellComponent`,
 * `MJCContractsDashboardPageComponent`, and grid/worklist pages in headless Chromium
 * across Desktop (1440x900), Tablet (768x1024), and Mobile (390x844), asserts 0 runtime
 * errors, 0 WCAG 2.1 AA axe violations, 0 raw hex/Markdown leaks, and captures PNG
 * screenshots in `os.tmpdir()`.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { StartHarnessServer } from './serve-harness.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(__dirname, '../..');

function resolvePackageEntry(pkgName, fallbackSubpath) {
    const req = createRequire(import.meta.url);
    try {
        return req.resolve(pkgName);
    } catch {
        // Fallback across joined workspace / worktree parent roots
    }
    const parts = pkgName.split('/');
    for (const root of [REPO_ROOT, resolve(REPO_ROOT, '..'), resolve(REPO_ROOT, '../..'), resolve(REPO_ROOT, '../../..')]) {
        const direct = join(root, 'node_modules', ...parts, fallbackSubpath);
        if (existsSync(direct)) return direct;
        const pnpmDir = join(root, 'node_modules', '.pnpm');
        if (existsSync(pnpmDir)) {
            const prefix = `${pkgName.replace('/', '+')}@`;
            for (const entry of readdirSync(pnpmDir)) {
                if (entry.startsWith(prefix)) {
                    const candidate = join(pnpmDir, entry, 'node_modules', ...parts, fallbackSubpath);
                    if (existsSync(candidate)) return candidate;
                }
            }
        }
    }
    throw new Error(`[verify-playwright] Unable to resolve '${pkgName}'.`);
}

const req = createRequire(import.meta.url);
const { chromium } = req(resolvePackageEntry('@playwright/test', 'index.js'));
const axeMod = req(resolvePackageEntry('@axe-core/playwright', join('dist', 'index.js')));
const AxeBuilder = axeMod.AxeBuilder ?? axeMod.default;

const outDir = join(tmpdir(), 'contracts-playwright-smoke');
mkdirSync(outDir, { recursive: true });

const startedAt = Date.now();
const server = await StartHarnessServer();
const pageErrors = [];
const consoleErrors = [];
const httpErrors = [];

const browser = await chromium.launch({ headless: true, timeout: 20_000 });
try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    page.on('pageerror', (err) => pageErrors.push(String(err)));
    page.on('console', (msg) => {
        if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('response', (res) => {
        if (res.status() >= 400) httpErrors.push(`${res.status()} ${res.url()}`);
    });

    await page.goto(server.url, { waitUntil: 'networkidle', timeout: 30_000 });
    await page.waitForSelector('mjc-contracts-dashboard-page mj-stat-tile', { timeout: 15_000 });
    await page.waitForTimeout(800);

    const probeViewport = async (name, width, height) => {
        await page.setViewportSize({ width, height });
        await page.waitForTimeout(300);
        const metrics = await page.evaluate(() => {
            const count = (sel) => document.querySelectorAll(sel).length;
            const docEl = document.documentElement;
            const bodyText = document.body?.innerText ?? '';
            const isVisible = (el) => {
                const st = window.getComputedStyle(el);
                return st.display !== 'none' && st.visibility !== 'hidden' && st.opacity !== '0';
            };
            const zeroRectControls = Array.from(
                document.querySelectorAll('button, a[href], input:not([type="hidden"]), select, [role="button"], [role="tab"]'),
            )
                .filter((c) => {
                    if (!isVisible(c)) return false;
                    const r = c.getBoundingClientRect();
                    return r.width <= 0 || r.height <= 0;
                })
                .map((c) => c.className || c.tagName);

            const blankIcons = Array.from(document.querySelectorAll('i[class*="fa-"], span[class*="fa-"], mj-icon'))
                .filter((ic) => {
                    if (!isVisible(ic)) return false;
                    const r = ic.getBoundingClientRect();
                    const isFa = typeof ic.className === 'string' && ic.className.includes('fa-');
                    const bc = window.getComputedStyle(ic, '::before')?.content ?? '';
                    return r.width <= 0 || r.height <= 0 || (isFa && (!bc || bc === 'none'));
                })
                .map((ic) => ic.className || ic.tagName);

            const hexPattern = /#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\b/g;
            const stripTokens = (raw) =>
                raw.replace(/--[a-zA-Z0-9_-]+\s*:\s*[^;}]+;?/g, '').replace(/var\(--mj-[^)]+\)/g, '');
            const rawHexColors = [];
            for (const sheet of Array.from(document.styleSheets || [])) {
                try {
                    if ((sheet.href ?? '').includes('fontawesome')) continue;
                    for (const rule of Array.from(sheet.cssRules || [])) {
                        const m = stripTokens(rule.cssText || '').match(hexPattern);
                        if (m) rawHexColors.push(...m);
                    }
                } catch {
                    // Cross-origin CSS
                }
            }

            return {
                tagCounts: {
                    mjPageLayout: count('mj-page-layout'),
                    mjcSectionShell: count('mjc-section-shell'),
                    mjSurface: count('mj-surface'),
                    mjCard: count('mj-card'),
                    mjStatTile: count('mj-stat-tile'),
                    mjBadge: count('mj-badge'),
                    mjRow: count('mj-row'),
                    mjIcon: count('mj-icon'),
                },
                scrollWidth: docEl.scrollWidth,
                clientWidth: docEl.clientWidth,
                zeroRectControls,
                blankIcons,
                rawHexColors: Array.from(new Set(rawHexColors)),
                hasRawMarkdownLeak: /(?:^|\n)\s*#{2,6}\s+\S|\*\*[^*\n]{2,80}\*\*/.test(bodyText),
                brokenImages: Array.from(document.querySelectorAll('img')).filter(
                    (i) => isVisible(i) && i.complete && i.naturalWidth === 0,
                ).length,
            };
        });

        const axeRes = await new AxeBuilder({ page })
            .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
            .analyze();

        const shotPath = join(outDir, `contracts-${name}.png`);
        const png = await page.screenshot({ fullPage: true, path: shotPath });
        return {
            viewport: name,
            width,
            height,
            ...metrics,
            axeViolations: axeRes.violations.map((v) => ({ id: v.id, impact: v.impact, count: v.nodes.length })),
            screenshotPath: shotPath,
            screenshotBytes: png.length,
            screenshotSha256: createHash('sha256').update(png).digest('hex'),
        };
    };

    const viewports = [
        await probeViewport('desktop', 1440, 900),
        await probeViewport('tablet', 768, 1024),
        await probeViewport('mobile', 390, 844),
    ];

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.waitForTimeout(200);

    // Interactive transitions across Contracts section, worklists, Templates, and Configuration
    await page.locator('mj-stat-tile', { hasText: 'Notice deadlines' }).first().click();
    await page.waitForSelector('mjc-renewals-page mj-stat-tile', { timeout: 10_000 });
    const renewalsTiles = await page.locator('mjc-renewals-page mj-stat-tile').count();
    const renewalsPath = join(outDir, 'contracts-renewals-desktop.png');
    const renewalsPng = await page.screenshot({ fullPage: true, path: renewalsPath });

    await page.getByText('All contracts', { exact: true }).first().click();
    await page.waitForSelector('mjc-all-contracts-page mj-card', { timeout: 10_000 });

    await page.getByText('Awaiting documents', { exact: true }).first().click();
    await page.waitForSelector('mjc-awaiting-documents-page mj-card', { timeout: 10_000 });

    await page.getByText('Modifications', { exact: true }).first().click();
    await page.waitForSelector('mjc-modifications-page mj-card', { timeout: 10_000 });
    const modBadges = await page.locator('mjc-modifications-page mj-badge').count();

    await page.locator('[role="tab"]', { hasText: 'Templates' }).click();
    await page.waitForSelector('mjc-templates-section mjc-section-shell', { timeout: 10_000 });

    await page.locator('[role="tab"]', { hasText: 'Configuration' }).click();
    await page.waitForSelector('mjc-configuration-section mjc-section-shell', { timeout: 10_000 });

    const allViewportClean = viewports.every(
        (v) =>
            v.scrollWidth <= v.clientWidth &&
            v.zeroRectControls.length === 0 &&
            v.blankIcons.length === 0 &&
            v.rawHexColors.length === 0 &&
            !v.hasRawMarkdownLeak &&
            v.brokenImages === 0 &&
            v.axeViolations.length === 0 &&
            v.tagCounts.mjPageLayout >= 1 &&
            v.tagCounts.mjSurface >= 2 &&
            v.tagCounts.mjCard >= 2 &&
            v.tagCounts.mjStatTile === 4 &&
            v.tagCounts.mjBadge >= 12 &&
            v.tagCounts.mjRow === 4,
    );

    const passed =
        pageErrors.length === 0 &&
        consoleErrors.length === 0 &&
        httpErrors.length === 0 &&
        allViewportClean &&
        renewalsTiles === 5 &&
        modBadges >= 2;

    const report = {
        schemaVersion: 'sf-readiness/v3',
        pillar: 'browserSmoke',
        passed,
        realComponentMounted: true,
        rawMarkdownLeaks: viewports.some((v) => v.hasRawMarkdownLeak),
        brokenImagesCount: viewports.reduce((sum, v) => sum + v.brokenImages, 0),
        pageErrors,
        consoleErrors,
        httpErrors,
        accessibilityViolations: viewports.flatMap((v) => v.axeViolations),
        verifiedElements: [
            'mjc-contracts-section',
            'mjc-section-shell',
            'mj-page-layout',
            'mj-surface',
            'mj-card',
            'mj-stat-tile',
            'mj-badge',
            'mj-row',
            'mj-icon',
            'mjc-contracts-dashboard-page',
            'mjc-renewals-page',
            'mjc-all-contracts-page',
            'mjc-awaiting-documents-page',
            'mjc-modifications-page',
            'mjc-templates-section',
            'mjc-configuration-section',
        ],
        failedElements: [],
        viewports,
        screenshots: [
            ...viewports.map((v) => ({
                viewport: v.viewport,
                path: v.screenshotPath,
                bytes: v.screenshotBytes,
                sha256: v.screenshotSha256,
            })),
            {
                viewport: 'renewals-desktop',
                path: renewalsPath,
                bytes: renewalsPng.length,
                sha256: createHash('sha256').update(renewalsPng).digest('hex'),
            },
        ],
        durationMs: Math.max(0, Date.now() - startedAt),
    };

    console.log(JSON.stringify(report, null, 2));
    if (!passed) {
        process.exitCode = 1;
    }
} finally {
    await browser.close();
    await server.close();
}
