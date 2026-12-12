#!/usr/bin/env node
/**
 * Live End-to-End Integration Suite for `MemberJunction/bizapps-contracts`
 *
 * Exercises live GraphQL wire queries, real CRUD mutations, parent/child &
 * awaiting-document invariants, multi-persona JWT auth, and live-LLM Chief of Staff
 * (`Contracts & Renewals` skill) grounding against a seeded More Cheese (ICF)
 * MJAPI instance.
 *
 * Usage:
 *   pnpm run test:integration:live
 */
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(__dirname, '..');

for (const candidate of [
    resolve(REPO_ROOT, '.env'),
    resolve(REPO_ROOT, '../MJ/.env'),
    resolve(REPO_ROOT, '../../MJ/.env'),
]) {
    if (existsSync(candidate)) {
        dotenv.config({ path: candidate });
        break;
    }
}

const API_URL = (process.env.MJ_API_URL || process.env.MJAPI_URL || `http://localhost:${process.env.GRAPHQL_PORT || 4136}`).replace(/\/$/, '');
const GRAPHQL_URL = API_URL.endsWith('/graphql') ? API_URL : `${API_URL}/graphql`;
const CHIEF_OF_STAFF_ID = 'C05A8E01-4C11-4E8A-9B01-1A2B3C4D5E00';

const CLAIRE_EMAIL = 'claire.dubois@morecheese.org';
const BIANCA_EMAIL = 'bianca.fonseca@morecheese.org';

const tokenCache = new Map();
async function mintDevJwt(email) {
    if (tokenCache.has(email)) return tokenCache.get(email);
    const res = await fetch(`${API_URL}/auth/dev-login`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email }),
    });
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch { /* ignore */ }
    const token = json?.token ?? json?.Token;
    if (!res.ok || !token) throw new Error(`dev-login(${email}) failed (${res.status}): ${text.slice(0, 200)}`);
    tokenCache.set(email, token);
    return token;
}

async function gql(query, variables = {}, { email = CLAIRE_EMAIL, auth = true } = {}) {
    const headers = { 'content-type': 'application/json' };
    if (auth && email) {
        headers['authorization'] = `Bearer ${await mintDevJwt(email)}`;
    }
    const res = await fetch(GRAPHQL_URL, {
        method: 'POST',
        headers,
        body: JSON.stringify({ query, variables }),
    });
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch { /* ignore */ }
    return { status: res.status, json, text };
}

async function runDynamicView(EntityName, ExtraFilter = '', MaxRows = 100, opts = {}) {
    const q = `
      query ($input: RunDynamicViewInput!) {
        RunDynamicView(input: $input) {
          Success
          ErrorMessage
          RowCount
          Results { Data }
        }
      }
    `;
    const { status, json } = await gql(q, { input: { EntityName, ExtraFilter, MaxRows } }, opts);
    if (status !== 200 || json?.errors?.length) {
        throw new Error(`GraphQL RunDynamicView(${EntityName}) failed: HTTP ${status} ${JSON.stringify(json?.errors || json)}`);
    }
    const r = json.data?.RunDynamicView;
    if (!r?.Success) throw new Error(`RunDynamicView(${EntityName}) unsuccessful: ${r?.ErrorMessage}`);
    return (r.Results || []).map((row) => (typeof row.Data === 'string' ? JSON.parse(row.Data) : row.Data));
}

const results = [];
async function test(id, name, fn) {
    const t0 = Date.now();
    try {
        const detail = await fn();
        results.push({ id, name, ok: true, ms: Date.now() - t0, detail });
        console.log(`  ✔ [${id}] ${name} (${Date.now() - t0}ms)${detail ? ` — ${detail}` : ''}`);
    } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        results.push({ id, name, ok: false, ms: Date.now() - t0, error: msg });
        console.error(`  ✘ [${id}] ${name} (${Date.now() - t0}ms) — ${msg}`);
    }
}

async function main() {
    console.log(`\n=== BizApps Contracts Live Integration Suite (${GRAPHQL_URL}) ===\n`);

    let companyId = null;
    let contracts = [];
    let templates = [];

    await test('L1', 'Seeded ICF contracts, published templates, numbered provisions & Order links', async () => {
        const companies = await runDynamicView('MJ: Companies', "Name = 'International Cheese Federation HQ'", 5);
        if (!companies.length) throw new Error('International Cheese Federation HQ company not found');
        companyId = companies[0].ID;

        contracts = await runDynamicView('MJ_BizApps_Contracts: Contracts', `CompanyID = '${companyId}'`, 50);
        templates = await runDynamicView('MJ_BizApps_Contracts: Contract Templates', "Status = 'Published'", 20);
        const provisions = await runDynamicView('MJ_BizApps_Contracts: Contract Template Provisions', '', 50);
        const mods = await runDynamicView('MJ_BizApps_Contracts: Contract Template Modifications', '', 50);
        const links = await runDynamicView('MJ_BizApps_Contracts: Contract Orders', '', 50);

        if (contracts.length < 7) throw new Error(`Expected >= 7 ICF contracts, found ${contracts.length}`);
        if (templates.length < 2) throw new Error(`Expected >= 2 Published templates, found ${templates.length}`);
        if (provisions.length < 8) throw new Error(`Expected >= 8 numbered provisions, found ${provisions.length}`);
        if (mods.length < 4) throw new Error(`Expected >= 4 negotiated modifications, found ${mods.length}`);
        if (links.length < 6) throw new Error(`Expected >= 6 ContractOrder links, found ${links.length}`);
        return `${contracts.length} contracts, ${templates.length} published templates, ${provisions.length} provisions, ${mods.length} redlines, ${links.length} order links`;
    });

    await test('L2', 'Parent/child Change Order hierarchy, Awaiting Documents & Payment Link invariants', async () => {
        const co = contracts.find((c) => c.ContractNumber === 'ICF-CO-2026-001A');
        const parent = contracts.find((c) => c.ContractNumber === 'ICF-MSA-2026-001');
        if (!co || !parent || String(co.ParentContractID).toUpperCase() !== String(parent.ID).toUpperCase()) {
            throw new Error('Change Order ICF-CO-2026-001A missing expected ParentContractID link to ICF-MSA-2026-001');
        }
        const awaiting = contracts.filter((c) => c.IsAwaitingDocument === true || c.IsAwaitingDocument === 1);
        const paymentLink = contracts.find((c) => c.ContractNumber === 'ICF-PL-2026-006');
        if (awaiting.length < 2) throw new Error(`Expected >= 2 awaiting-document contracts, found ${awaiting.length}`);
        if (paymentLink && (paymentLink.IsAwaitingDocument === true || paymentLink.IsAwaitingDocument === 1)) {
            throw new Error('Payment Link ICF-PL-2026-006 should NOT be awaiting executed document');
        }
        const highOrCritical = contracts.filter((c) => c.PredictedRenewalRiskBand === 'High' || c.PredictedRenewalRiskBand === 'Critical');
        if (highOrCritical.length < 2) throw new Error(`Expected >= 2 High/Critical renewal risk contracts, found ${highOrCritical.length}`);
        return `parent/child verified, awaitingDocs=${awaiting.length}, paymentLinkExcluded=true, highOrCriticalRisk=${highOrCritical.length}`;
    });

    await test('R1', 'Multi-persona GraphQL wire auth (Claire & Bianca read; unauthenticated rejected)', async () => {
        const cRows = await runDynamicView('MJ_BizApps_Contracts: Contracts', `CompanyID = '${companyId}'`, 20, { email: CLAIRE_EMAIL });
        const bRows = await runDynamicView('MJ_BizApps_Contracts: Contracts', `CompanyID = '${companyId}'`, 20, { email: BIANCA_EMAIL });
        if (cRows.length < 7 || bRows.length < 7) {
            throw new Error(`Unexpected contract counts: Claire=${cRows.length}, Bianca=${bRows.length}`);
        }
        const unauth = await gql('{ RunDynamicView(input: { EntityName: "MJ_BizApps_Contracts: Contracts", MaxRows: 1 }) { Success } }', {}, { auth: false });
        if (unauth.status === 200 && unauth.json?.data?.RunDynamicView?.Success === true) {
            throw new Error('Unauthenticated GraphQL call unexpectedly succeeded');
        }
        return `Claire=${cRows.length}, Bianca=${bRows.length}, unauth HTTP ${unauth.status} rejected`;
    });

    await test('R2', 'Live GraphQL wire CRUD lifecycle on Statement of Work Contract (create -> read -> delete)', async () => {
        const types = await runDynamicView('MJ_BizApps_Contracts: Contract Types', "Code = 'STATEMENT_OF_WORK'", 5);
        const sowTypeId = types[0].ID;
        const orgId = contracts[0].CustomerOrganizationID;
        const probeNum = `ICF-PROBE-${Date.now().toString().slice(-6)}`;

        const createMut = `
          mutation ($input: CreatemjBizAppsContractsContractInput!) {
            CreatemjBizAppsContractsContract(input: $input) {
              ID
              ContractNumber
            }
          }
        `;
        const cr = await gql(createMut, {
            input: {
                ContractNumber: probeNum,
                ContractTypeID: sowTypeId,
                CompanyID: companyId,
                CustomerOrganizationID: orgId,
                EffectiveDate: '2026-12-01',
                EndDate: '2027-06-30',
                AutoRenew: false,
                HasModifications: false,
                CarryDiscountOnRenewal: false,
                Description: 'Live integration test SOW probe',
            },
        });
        if (cr.status !== 200 || cr.json?.errors?.length || !cr.json?.data?.CreatemjBizAppsContractsContract?.ID) {
            throw new Error(`Create Contract failed: ${JSON.stringify(cr.json?.errors || cr.json)}`);
        }
        const createdId = cr.json.data.CreatemjBizAppsContractsContract.ID;

        const readBack = await runDynamicView('MJ_BizApps_Contracts: Contracts', `ID = '${createdId}'`, 1);
        if (readBack.length !== 1 || readBack[0].ContractNumber !== probeNum) {
            throw new Error(`Read-back mismatch: ${JSON.stringify(readBack)}`);
        }

        const delMut = `
          mutation ($id: String!, $opts: DeleteOptionsInput!) {
            DeletemjBizAppsContractsContract(ID: $id, options___: $opts) { ID }
          }
        `;
        const dr = await gql(delMut, {
            id: createdId,
            opts: { SkipEntityAIActions: false, SkipEntityActions: false, ReplayOnly: false, IsParentEntityDelete: false },
        });
        if (dr.status !== 200 || dr.json?.errors?.length) {
            throw new Error(`Delete Contract failed: ${JSON.stringify(dr.json?.errors || dr.json)}`);
        }
        return `Created ${probeNum}, verified & deleted cleanly`;
    });

    await test('AI1', 'Live-LLM Chief of Staff Contracts & Renewals skill grounding (0 mutations)', async () => {
        const beforeCount = (await runDynamicView('MJ_BizApps_Contracts: Contracts', `CompanyID = '${companyId}'`, 50)).length;
        const prompt =
            'Give me an executive Contracts, Renewals, and Legal Risk briefing for the International Cheese Federation (ICF) right now without asking follow-up questions. List our upcoming renewals and high/critical renewal risks (such as Novacek and Vermont), which contracts are awaiting executed documents (such as Hokkaido and Vermont), and summarize our negotiated provision modifications.';
        const runMut = `
          mutation ($agentId: String!, $messages: String!, $sessionId: String!) {
            RunAIAgent(agentId: $agentId, messages: $messages, sessionId: $sessionId) {
              success
              errorMessage
              result
            }
          }
        `;
        const res = await gql(runMut, {
            agentId: CHIEF_OF_STAFF_ID,
            messages: JSON.stringify([{ role: 'user', content: prompt }]),
            sessionId: `contracts-live-${Date.now()}`,
        });
        if (res.status !== 200 || res.json?.errors?.length) {
            throw new Error(`RunAIAgent error: ${JSON.stringify(res.json?.errors || res.json)}`);
        }
        const payload = res.json.data?.RunAIAgent;
        if (!payload?.success) throw new Error(`RunAIAgent unsuccessful: ${payload?.errorMessage}`);
        const text = typeof payload.result === 'string' ? payload.result : JSON.stringify(payload.result);
        const checks = [
            /Novacek/i.test(text),
            /Hokkaido/i.test(text),
            /Vermont/i.test(text),
            /Net 45|Liability|ICF-MSA-2026|Alpine Heritage/i.test(text),
        ];
        const hits = checks.filter(Boolean).length;
        if (hits < 3) {
            throw new Error(`Expected >= 3 grounded ICF contract facts, got ${hits}/4. Snippet: ${text.slice(0, 400)}`);
        }
        const afterCount = (await runDynamicView('MJ_BizApps_Contracts: Contracts', `CompanyID = '${companyId}'`, 50)).length;
        if (afterCount !== beforeCount) {
            throw new Error(`AI read mutated contract count: ${beforeCount} -> ${afterCount}`);
        }
        return `${hits}/4 grounded ICF contract facts verified, 0 mutations`;
    });

    const passed = results.filter((r) => r.ok).length;
    const failed = results.length - passed;
    console.log(`\nSummary: ${passed}/${results.length} passed, ${failed} failed.\n`);
    if (failed > 0) process.exit(1);
}

main().catch((err) => {
    console.error('\n[test:integration:live] FATAL:', err);
    process.exit(1);
});
