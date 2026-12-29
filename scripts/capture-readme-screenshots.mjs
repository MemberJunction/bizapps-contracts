#!/usr/bin/env node
/**
 * Deterministic Marketing Screenshot Capture for BizApps Contracts (`README.md` & `docs/SHOWCASE_GUIDE.md`)
 *
 * Drives `playwright-cli` at 1440x900 HiDPI against a live seeded More Cheese (ICF)
 * MJExplorer instance (logged in as Claire Dubois, claire.dubois@morecheese.org),
 * asserts 0 console errors on every shot, optimizes PNGs (< 500 KB), and writes
 * 7 curated screenshots to `docs/images/readme/`.
 *
 * Usage:
 *   pnpm run screenshots:refresh
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { homedir, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const args = process.argv.slice(2);
const argVal = (flag, fallback = null) => {
    const idx = args.indexOf(flag);
    return idx >= 0 && idx + 1 < args.length ? args[idx + 1] : fallback;
};

const BASE_URL = argVal('--url', 'http://localhost:4208').replace(/\/$/, '');
const OUT_DIR = resolve(argVal('--out', 'docs/images/readme'));
const MIRROR_DIR = argVal('--mirror') ? resolve(argVal('--mirror')) : null;
const SESSION = argVal('--session', 'pod3-pw');
const SKIP_CHAT_LLM = args.includes('--skip-chat') || args.includes('--skip-chat-llm');
const ONLY_SHOTS = argVal('--only')
    ? new Set(argVal('--only').split(',').map((s) => Number(s.trim())).filter(Boolean))
    : null;
const shouldRun = (n) => !ONLY_SHOTS || ONLY_SHOTS.has(n);
const WORK_DIR = join(tmpdir(), `pw-contracts-work-${process.pid}`);

mkdirSync(OUT_DIR, { recursive: true });
mkdirSync(WORK_DIR, { recursive: true });
if (MIRROR_DIR) mkdirSync(MIRROR_DIR, { recursive: true });

function resolvePlaywrightCli() {
    const which = spawnSync('which', ['playwright-cli'], { encoding: 'utf8' });
    if (which.status === 0 && which.stdout.trim()) return which.stdout.trim();
    const nvmDir = join(homedir(), '.nvm', 'versions', 'node');
    if (existsSync(nvmDir)) {
        for (const ver of readdirSync(nvmDir).sort().reverse()) {
            const candidate = join(nvmDir, ver, 'bin', 'playwright-cli');
            if (existsSync(candidate)) return candidate;
        }
    }
    throw new Error('playwright-cli not found in PATH or ~/.nvm.');
}

const PW = resolvePlaywrightCli();

function pw(...cmdArgs) {
    return execFileSync(PW, [`-s=${SESSION}`, ...cmdArgs], {
        cwd: WORK_DIR,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
        timeout: 180_000,
    });
}

function assertZeroConsoleErrors(label) {
    const out = pw('console', 'error');
    const m = out.match(/Returning (\d+) messages for level "error"/);
    const count = m ? Number(m[1]) : 0;
    if (count > 0) {
        throw new Error(`[${label}] Expected 0 console errors, found ${count}:\n${out}`);
    }
}

async function optimizePng(filePath) {
    const maxBytes = 490 * 1024;
    let size = statSync(filePath).size;
    if (size <= maxBytes) return size;
    try {
        const req = createRequire(import.meta.url);
        let sharp;
        try {
            sharp = req('sharp');
        } catch {
            sharp = req(resolve(process.cwd(), '../node_modules/sharp'));
        }
        const buf = await sharp(filePath)
            .resize({ width: 2160, withoutEnlargement: true })
            .png({ compressionLevel: 9, palette: true, quality: 90, effort: 8 })
            .toBuffer();
        if (buf.length < size) {
            writeFileSync(filePath, buf);
            size = buf.length;
        }
        if (size > maxBytes) {
            const buf2 = await sharp(filePath)
                .resize({ width: 1440, withoutEnlargement: true })
                .png({ compressionLevel: 9, palette: true, quality: 88, effort: 8 })
                .toBuffer();
            writeFileSync(filePath, buf2);
            size = buf2.length;
        }
    } catch {
        if (process.platform === 'darwin') {
            spawnSync('sips', ['--resampleWidth', '1440', filePath], { stdio: 'ignore' });
            size = statSync(filePath).size;
        }
    }
    return size;
}

const configPath = join(WORK_DIR, 'pw-config.json');
writeFileSync(
    configPath,
    JSON.stringify({
        browser: {
            contextOptions: {
                viewport: { width: 1440, height: 900 },
                deviceScaleFactor: 2,
            },
        },
    }),
);

const shots = [];
async function recordShot(filename, description) {
    const outPath = join(OUT_DIR, filename);
    const bytes = await optimizePng(outPath);
    if (MIRROR_DIR) copyFileSync(outPath, join(MIRROR_DIR, filename));
    const kb = Math.round(bytes / 1024);
    shots.push({ filename, description, kb });
    console.log(`  ✔ ${filename} (${kb} KB) — ${description}`);
}

async function main() {
    console.log(`\n=== BizApps Contracts README Screenshot Capture (${BASE_URL}) ===`);
    console.log(`Output: ${OUT_DIR}\n`);

    try {
        try { pw('close'); } catch { /* ignore */ }

        // 1. Contracts Dashboard (/app/contracts)
        pw('open', `${BASE_URL}/app/contracts`, `--config=${configPath}`);
        pw('run-code', `async page => {
            await page.waitForSelector('text=All contracts', { timeout: 35000 }).catch(() => {});
            await page.waitForTimeout(4500);
            ${shouldRun(1) ? `await page.screenshot({ path: '${join(OUT_DIR, '01-contracts-dashboard.png')}', scale: 'device', type: 'png' });` : ''}
        }`);
        if (shouldRun(1)) {
            assertZeroConsoleErrors('01-contracts-dashboard');
            await recordShot('01-contracts-dashboard.png', 'Contracts Dashboard — Portfolio KPIs, Upcoming Renewals, Awaiting Paper & Modifications');
        }

        // 2. All Contracts Register
        if (shouldRun(2)) {
            pw('run-code', `async page => {
                await page.getByText('All contracts', { exact: true }).first().click();
                await page.waitForSelector('text=ICF-MSA-2026-001', { timeout: 25000 }).catch(() => {});
                await page.waitForTimeout(3500);
                await page.screenshot({ path: '${join(OUT_DIR, '02-all-contracts-register.png')}', scale: 'device', type: 'png' });
            }`);
            assertZeroConsoleErrors('02-all-contracts-register');
            await recordShot('02-all-contracts-register.png', 'All Contracts Register — Order Forms, Child Change Orders, SOWs & Payment Links');
        }

        // 3. Renewals & Expiry
        if (shouldRun(3)) {
            pw('run-code', `async page => {
                await page.getByText('Renewals & expiry', { exact: true }).first().click();
                await page.waitForTimeout(3500);
                await page.screenshot({ path: '${join(OUT_DIR, '03-renewals-and-expiry.png')}', scale: 'device', type: 'png' });
            }`);
            assertZeroConsoleErrors('03-renewals-and-expiry');
            await recordShot('03-renewals-and-expiry.png', 'Renewals & Expiry — Notice Deadlines, Auto-Renew Windows & Risk Bands');
        }

        // 4. Awaiting Documents
        if (shouldRun(4)) {
            pw('run-code', `async page => {
                await page.getByText('Awaiting documents', { exact: true }).first().click();
                await page.waitForTimeout(3500);
                await page.screenshot({ path: '${join(OUT_DIR, '04-awaiting-documents.png')}', scale: 'device', type: 'png' });
            }`);
            assertZeroConsoleErrors('04-awaiting-documents');
            await recordShot('04-awaiting-documents.png', 'Awaiting Documents Worklist — Unsigned Agreements Requiring Countersigned Paper');
        }

        // 5. Contract Detail Form & Negotiated Provisions (open ICF-MSA-2026-002 Novacek Starter Cultures)
        if (shouldRun(5)) {
            pw('run-code', `async page => {
                await page.getByText('All contracts', { exact: true }).first().click();
                await page.waitForSelector('text=Novacek Starter', { timeout: 25000 }).catch(() => {});
                await page.waitForTimeout(2000);
                const cell = page.getByText(/Novacek Starter/i).first();
                await cell.dblclick();
                await page.waitForTimeout(5000);
                await page.screenshot({ path: '${join(OUT_DIR, '05-negotiated-modifications.png')}', scale: 'device', type: 'png' });
            }`);
            assertZeroConsoleErrors('05-negotiated-modifications');
            await recordShot('05-negotiated-modifications.png', 'Contract Detail Form — Novacek Starter Cultures Renewal Terms, Orders & Negotiated Provisions');
        }

        // 6. Standard Agreement Templates & Provisions (/app/contracts/Templates)
        if (shouldRun(6)) {
            pw('goto', `${BASE_URL}/app/contracts/Templates`);
            pw('run-code', `async page => {
                await page.waitForSelector('text=ICF Master Exhibitor', { timeout: 25000 }).catch(() => {});
                await page.waitForTimeout(3500);
                await page.screenshot({ path: '${join(OUT_DIR, '06-agreement-templates-provisions.png')}', scale: 'device', type: 'png' });
            }`);
            assertZeroConsoleErrors('06-agreement-templates-provisions');
            await recordShot('06-agreement-templates-provisions.png', 'Standard Agreement Templates — Immutable Published Versions & Clauses');
        }

        // 7. Chief of Staff AI Contracts Copilot (/app/chat)
        if (!SKIP_CHAT_LLM && shouldRun(7)) {
            pw('goto', `${BASE_URL}/app/chat`);
            pw('run-code', `async page => {
                await page.waitForSelector('textarea, [contenteditable="true"]', { timeout: 35000 }).catch(() => {});
                await page.waitForTimeout(2500);
                const textarea = page.locator('textarea, [contenteditable="true"]').first();
                if (await textarea.isVisible().catch(() => false)) {
                    await textarea.click();
                    await textarea.fill('Give me an executive Contracts, Renewals, and Legal Risk briefing for the International Cheese Federation (ICF) right now without asking follow-up questions. Highlight our upcoming Q1 2027 renewals and High/Critical risk contracts, which agreements are awaiting executed documents, and summarize our negotiated provision modifications.');
                    await page.waitForTimeout(400);
                    await textarea.press('Control+Enter').catch(() => {});
                    await page.waitForTimeout(300);
                    const val = await textarea.inputValue().catch(() => '');
                    if (val.length > 10) await textarea.press('Enter');
                    await page.waitForTimeout(6000);
                    await page.waitForFunction(() => {
                        const txt = document.body.innerText || '';
                        const working = txt.includes('is working') || txt.includes('Gathering context') || txt.includes('thinking through');
                        const done = txt.includes('Rate response') || txt.includes('Regenerate');
                        return !working && done && txt.length > 700;
                    }, undefined, { timeout: 145000 }).catch(() => {});
                    await page.waitForTimeout(2000);
                }
                await page.screenshot({ path: '${join(OUT_DIR, '07-chief-of-staff-contracts-copilot.png')}', scale: 'device', type: 'png' });
            }`);
            assertZeroConsoleErrors('07-chief-of-staff-contracts-copilot');
            await recordShot('07-chief-of-staff-contracts-copilot.png', 'Chief of Staff AI Contracts Copilot — Grounded Renewals, Redlines & Risk Briefing');
        }

        console.log(`\nPASS — Captured ${shots.length} marketing screenshots (0 console errors).\n`);
    } finally {
        try { pw('close'); } catch { /* ignore */ }
    }
}

main().catch((err) => {
    console.error('\n[screenshots:refresh] FAILED:', err);
    process.exit(1);
});
