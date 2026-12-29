#!/usr/bin/env node
/**
 * Self-Contained More Cheese (International Cheese Federation / ICF) Showcase Seed
 * for `MemberJunction/bizapps-contracts`.
 *
 * Idempotently seeds:
 *  - ICF selling company (`International Cheese Federation HQ`) & 6 ICF customer Organizations/People
 *  - 2 Published Standard Agreement Templates (`ICF Master Exhibitor & Sponsorship Agreement v2026.1`
 *    and `ICF Sensory Accreditation & Lab Services SOW v2026.1`) with 8 numbered Provisions
 *  - 7 ICF Contracts across Order Form, Change Order (parent/child hierarchy), Statement of Work,
 *    and Payment Link (`RequiresExecutedDocument = false`), covering Active/Executed, Awaiting Documents,
 *    Upcoming Renewals & Cancellation Windows (Low/Medium/High/Critical risk bands),
 *    4 Negotiated Provision Modifications, and live `ContractOrder` links to ICF Orders.
 *
 * Usage:
 *   pnpm run seed:showcase
 */
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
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

const sdpReq = createRequire(import.meta.resolve('@memberjunction/sqlserver-dataprovider'));
const sql = sdpReq('mssql');

const { DB_HOST, DB_PORT, DB_DATABASE, DB_USERNAME, DB_PASSWORD } = process.env;
if (!DB_HOST || !DB_DATABASE || !DB_USERNAME || !DB_PASSWORD) {
    console.error('Missing DB_HOST / DB_DATABASE / DB_USERNAME / DB_PASSWORD in .env');
    process.exit(1);
}

const pool = await new sql.ConnectionPool({
    server: DB_HOST,
    port: Number(DB_PORT ?? 1433),
    database: DB_DATABASE,
    user: DB_USERNAME,
    password: DB_PASSWORD,
    options: { encrypt: false, trustServerCertificate: true },
    requestTimeout: 120_000,
}).connect();

const { setupSQLServerClient, SQLServerProviderConfigData } = await import('@memberjunction/sqlserver-dataprovider');
const { UserCache } = await import('@memberjunction/generic-database-provider');
const { Metadata } = await import('@memberjunction/core');

const provider = await setupSQLServerClient(
    new SQLServerProviderConfigData(pool, process.env.MJ_CORE_SCHEMA || '__mj'),
);
await UserCache.Instance.Refresh(provider);
const ownerUser = UserCache.Users.find((u) => u?.Type?.trim().toLowerCase() === 'owner') ?? UserCache.Users[0];

const contractsEntities = await import('@mj-biz-apps/contracts-entities');
contractsEntities.LoadGeneratedEntities?.();
await import('@mj-biz-apps/contracts-core-entities-server');

const md = new Metadata();
const q = async (text, params = {}) => {
    const req = pool.request();
    for (const [k, v] of Object.entries(params)) req.input(k, v);
    return (await req.query(text)).recordset;
};

async function ensureCompany(name, description) {
    const rows = await q('SELECT ID FROM __mj.Company WHERE Name = @n', { n: name });
    if (rows[0]) return rows[0].ID;
    const rec = await md.GetEntityObject('MJ: Companies', ownerUser);
    rec.NewRecord();
    rec.Name = name;
    rec.Description = description;
    if (!(await rec.Save())) throw new Error(`Company ${name} failed: ${rec.LatestResult?.CompleteMessage}`);
    return rec.ID;
}

async function ensureOrganization(name, website) {
    const rows = await q('SELECT ID FROM __mj_BizAppsCommon.Organization WHERE Name = @n', { n: name });
    if (rows[0]) return rows[0].ID;
    const rec = await md.GetEntityObject('MJ_BizApps_Common: Organizations', ownerUser);
    rec.NewRecord();
    rec.Name = name;
    rec.Website = website;
    if (!(await rec.Save())) throw new Error(`Organization ${name} failed: ${rec.LatestResult?.CompleteMessage}`);
    return rec.ID;
}

async function ensurePerson(firstName, lastName, email) {
    const rows = await q('SELECT ID FROM __mj_BizAppsCommon.Person WHERE Email = @e', { e: email });
    if (rows[0]) return rows[0].ID;
    const rec = await md.GetEntityObject('MJ_BizApps_Common: People', ownerUser);
    rec.NewRecord();
    rec.FirstName = firstName;
    rec.LastName = lastName;
    rec.Email = email;
    if (!(await rec.Save())) throw new Error(`Person ${email} failed: ${rec.LatestResult?.CompleteMessage}`);
    return rec.ID;
}

async function ensureTemplate({ name, typeId, versionLabel, introducedDate, sourceUrl, description }) {
    const rows = await q(
        'SELECT ID, Status FROM __mj_BizAppsContracts.ContractTemplate WHERE Name = @n AND VersionLabel = @v',
        { n: name, v: versionLabel },
    );
    if (rows[0]) return { id: rows[0].ID, status: rows[0].Status };
    const rec = await md.GetEntityObject('MJ_BizApps_Contracts: Contract Templates', ownerUser);
    rec.NewRecord();
    rec.Name = name;
    rec.ContractTemplateTypeID = typeId;
    rec.VersionLabel = versionLabel;
    rec.IntroducedDate = new Date(`${introducedDate}T00:00:00Z`);
    rec.SourceURL = sourceUrl;
    rec.Description = description;
    rec.Status = 'Draft';
    if (!(await rec.Save())) throw new Error(`Template ${name} failed: ${rec.LatestResult?.CompleteMessage}`);
    return { id: rec.ID, status: 'Draft' };
}

async function publishTemplate(id) {
    const rec = await md.GetEntityObject('MJ_BizApps_Contracts: Contract Templates', ownerUser);
    await rec.Load(id);
    if (rec.Status === 'Published') return;
    rec.Status = 'Published';
    if (!(await rec.Save())) throw new Error(`Publish template ${id} failed: ${rec.LatestResult?.CompleteMessage}`);
}

async function ensureProvision({ templateId, number, title, text, description }) {
    const rows = await q(
        'SELECT ID FROM __mj_BizAppsContracts.ContractTemplateProvision WHERE ContractTemplateID = @t AND ProvisionNumber = @n',
        { t: templateId, n: number },
    );
    if (rows[0]) return rows[0].ID;
    const rec = await md.GetEntityObject('MJ_BizApps_Contracts: Contract Template Provisions', ownerUser);
    rec.NewRecord();
    rec.ContractTemplateID = templateId;
    rec.ProvisionNumber = number;
    rec.Title = title;
    rec.ProvisionText = text;
    rec.Description = description;
    if (!(await rec.Save())) throw new Error(`Provision ${number} failed: ${rec.LatestResult?.CompleteMessage}`);
    return rec.ID;
}

async function main() {
    console.log(`\n=== Seeding More Cheese (ICF) Showcase World for BizApps Contracts (${DB_DATABASE}) ===\n`);

    const icfHqID = await ensureCompany(
        'International Cheese Federation HQ',
        'Global headquarters for International Cheese Federation memberships, Congress sponsorships, and accreditation.',
    );

    const orgSpecs = [
        ['Alpine Heritage Cheese Co-op', 'https://alpineheritage.morecheese.org', 'Elena', 'Rossi', 'elena.rossi@morecheese.org'],
        ['Novacek Starter Cultures GmbH', 'https://novacekcultures.morecheese.org', 'Lukas', 'Novacek', 'lukas.novacek@morecheese.org'],
        ['Hokkaido Artisan Dairy Guild', 'https://hokkaidodairy.morecheese.org', 'Kenji', 'Sato', 'kenji.sato@morecheese.org'],
        ['Verhoeven & Daughters Creamery', 'https://verhoevencreamery.morecheese.org', 'Pieter', 'Verhoeven', 'pieter.verhoeven@morecheese.org'],
        ['Vermont Cave Affineurs Collective', 'https://vermontaffineurs.morecheese.org', 'Sophie', 'Laurent', 'sophie.laurent@morecheese.org'],
        ['Womack Farmstead Dairy', 'https://womackfarmstead.morecheese.org', 'Caleb', 'Womack', 'caleb.womack@morecheese.org'],
    ];
    const orgs = {};
    for (const [orgName, web, first, last, email] of orgSpecs) {
        orgs[orgName] = {
            orgId: await ensureOrganization(orgName, web),
            personId: await ensurePerson(first, last, email),
        };
    }

    const contractTypes = Object.fromEntries(
        (await q('SELECT ID, Code, Name FROM __mj_BizAppsContracts.ContractType')).map((r) => [r.Code, r.ID]),
    );
    const templateTypes = Object.fromEntries(
        (await q('SELECT ID, Name FROM __mj_BizAppsContracts.ContractTemplateType')).map((r) => [r.Name, r.ID]),
    );
    const ordersByNum = Object.fromEntries(
        (await q('SELECT ID, OrderNumber FROM __mj_BizAppsOrders.OrderHeader')).map((r) => [r.OrderNumber, r.ID]),
    );

    // 1. Standard Agreement Templates + Numbered Provisions (draft -> clauses -> publish)
    const masterTpl = await ensureTemplate({
        name: 'ICF Master Exhibitor & Sponsorship Agreement',
        typeId: templateTypes['Master Agreement'],
        versionLabel: 'v2026.1',
        introducedDate: '2026-01-01',
        sourceUrl: 'https://legal.morecheese.org/templates/icf-master-exhibitor-v2026-1',
        description: 'Standard commercial terms incorporated by World Cheese Congress Order Forms and Associate Membership Payment Links.',
    });
    const sowTpl = await ensureTemplate({
        name: 'ICF Sensory Accreditation & Lab Services SOW',
        typeId: templateTypes['Statement of Work'],
        versionLabel: 'v2026.1',
        introducedDate: '2026-01-01',
        sourceUrl: 'https://legal.morecheese.org/templates/icf-sensory-lab-sow-v2026-1',
        description: 'Standard scope and calibration deliverables for regional creamery accreditation and cave microbiome testing.',
    });
    const masterTplId = masterTpl.id;
    const sowTplId = sowTpl.id;

    // If a prior aborted run published templates without provisions, temporarily reset to Draft
    for (const tid of [masterTplId, sowTplId]) {
        const pCount = (await q('SELECT COUNT(*) AS C FROM __mj_BizAppsContracts.ContractTemplateProvision WHERE ContractTemplateID = @t', { t: tid }))[0].C;
        if (pCount === 0) {
            await q("UPDATE __mj_BizAppsContracts.ContractTemplate SET Status = 'Draft' WHERE ID = @t", { t: tid });
        }
    }

    const provisions = {};
    for (const p of [
        { key: 'P1_1', tpl: masterTplId, num: '1.1', title: 'Pavilion & Exhibition Space Allocation', text: 'ICF assigns booth dimensions, cold-chain electrical service, and tasting counter layouts per the executed Order Form.', desc: 'Physical floor space and cold-chain utility rights.' },
        { key: 'P2_1', tpl: masterTplId, num: '2.1', title: 'Payment Terms & Net Settlement', text: 'All undisputed invoices are due Net 30 from Order Confirmation in USD via wire, ACH, or approved card settlement.', desc: 'Standard Net 30 invoicing and late-payment terms.' },
        { key: 'P3_2', tpl: masterTplId, num: '3.2', title: 'Auto-Renewal & Cancellation Notice', text: 'Annual memberships and pavilion reservations automatically renew for 12-month terms with up to 5% CPI uplift unless written non-renewal notice is delivered prior to the notice deadline.', desc: 'Renewal cadence, annual uplift cap, and cancellation window.' },
        { key: 'P4_1', tpl: masterTplId, num: '4.1', title: 'Appellation Trademark & Signage Rights', text: 'Sponsor may display the ICF Seal of Appellation on approved exhibition signage and Congress delegate materials during the active term.', desc: 'Brand licensing and keynote co-branding guardrails.' },
        { key: 'P5_3', tpl: masterTplId, num: '5.3', title: 'Limitation of Liability & Force Majeure', text: 'Aggregate liability under this Agreement shall not exceed fees paid in the preceding 12 months, excluding gross negligence or willful misconduct.', desc: 'Standard 1x annual fee liability cap.' },
        { key: 'S1_1', tpl: sowTplId, num: '1.1', title: 'Calibration Kit Delivery & Cold-Chain SLA', text: 'ICF Sensory Labs ships temperature-logged calibration kits within 10 business days of SOW execution.', desc: 'Hardware and reagent delivery timeline.' },
        { key: 'S2_1', tpl: sowTplId, num: '2.1', title: 'Blind Tasting Confidentiality', text: 'All raw-milk microbiome assay readings and sensory panel scores remain strictly confidential to the accredited creamery.', desc: 'Lab test confidentiality obligations.' },
        { key: 'S3_1', tpl: sowTplId, num: '3.1', title: 'Accreditation Term & Re-Certification', text: 'Sensory Lab accreditation remains valid for 12 months and requires annual calibration renewal.', desc: 'Certification lifecycle and renewal rules.' },
    ]) {
        provisions[p.key] = await ensureProvision({
            templateId: p.tpl,
            number: p.num,
            title: p.title,
            text: p.text,
            description: p.desc,
        });
    }
    await publishTemplate(masterTplId);
    await publishTemplate(sowTplId);
    console.log('  ✔ 2 Published Standard Agreement Templates & 8 numbered Provisions ready');

    // 2. 7 ICF Contracts across Order Form, Change Order (child), SOW, Payment Link
    const contractSpecs = [
        {
            num: 'ICF-MSA-2026-001',
            type: 'ORDER_FORM',
            org: 'Alpine Heritage Cheese Co-op',
            tpl: masterTplId,
            effective: '2026-01-16',
            executed: '2026-01-10',
            end: '2027-01-15',
            autoRenew: true,
            noticeDays: 30,
            cancelWindow: 30,
            increasePct: 4.0,
            hasMods: false,
            riskBand: 'Low',
            riskScore: 0.12,
            signUrl: 'https://sign.morecheese.org/icf-msa-2026-001',
            desc: 'FY2026-2027 World Cheese Congress Platinum Pavilion & Producer Creamery Membership Order Form.',
            notes: 'Anchor flagship member co-op; renewal proposal already aligned with Claire Dubois.',
            orders: ['ORD-000001'],
        },
        {
            num: 'ICF-CO-2026-001A',
            type: 'CHANGE_ORDER',
            parentNum: 'ICF-MSA-2026-001',
            org: 'Alpine Heritage Cheese Co-op',
            tpl: null,
            effective: '2026-10-08',
            executed: '2026-10-08',
            end: '2027-01-15',
            autoRenew: false,
            noticeDays: 15,
            cancelWindow: 15,
            increasePct: 0.0,
            hasMods: true,
            riskBand: 'Low',
            riskScore: 0.08,
            signUrl: 'https://sign.morecheese.org/icf-co-2026-001a',
            desc: 'Change Order adding Opening Night Keynote Tasting Salon co-branding & expanded cold-chain storage.',
            notes: 'Amends parent ICF-MSA-2026-001 trademark signage provision 4.1.',
            mods: [
                {
                    provKey: 'P4_1',
                    text: 'Sponsor is granted exclusive Opening Night Raw-Milk Keynote Tasting Salon co-branding signage across Main Hall A and digital delegate passes.',
                    notes: 'Approved by ICF Executive Board Oct 2026.',
                },
            ],
        },
        {
            num: 'ICF-MSA-2026-002',
            type: 'ORDER_FORM',
            org: 'Novacek Starter Cultures GmbH',
            tpl: masterTplId,
            effective: '2026-01-21',
            executed: '2026-01-14',
            end: '2027-01-20',
            autoRenew: true,
            noticeDays: 45,
            cancelWindow: 30,
            increasePct: 5.0,
            hasMods: true,
            riskBand: 'High',
            riskScore: 0.68,
            signUrl: 'https://sign.morecheese.org/icf-msa-2026-002',
            desc: 'Associate Supplier Membership & Platinum Culture Pavilion Agreement with negotiated payment and liability terms.',
            notes: 'Notice deadline approaching in December 2026; legal reviewing Net 45 & 2x liability cap renewal carry-over.',
            orders: ['ORD-000006'],
            mods: [
                {
                    provKey: 'P2_1',
                    text: 'Payment terms extended from Net 30 to Net 45 from invoice issuance to align with EMEA treasury settlement cycles.',
                    notes: 'Finance Director Bianca Fonseca approved for FY2026-2027.',
                },
                {
                    provKey: 'P5_3',
                    text: 'Mutual aggregate liability cap increased from 1x to 2x trailing 12-month fees for cold-chain starter culture spoilage claims.',
                    notes: 'Countersigned by legal counsel on Jan 14, 2026.',
                },
            ],
        },
        {
            num: 'ICF-MSA-2026-003',
            type: 'ORDER_FORM',
            org: 'Hokkaido Artisan Dairy Guild',
            tpl: masterTplId,
            effective: '2026-10-10',
            executed: null, // Awaiting Executed Document!
            end: '2027-10-09',
            autoRenew: true,
            noticeDays: 60,
            cancelWindow: 30,
            increasePct: 3.5,
            hasMods: false,
            riskBand: 'Medium',
            riskScore: 0.34,
            signUrl: null,
            desc: 'Asia-Pacific Guild Platinum Pavilion & Associate Supplier Order Form — awaiting final countersigned PDF.',
            notes: '50% pavilion deposit settled on ORD-000004; awaiting Kenji Sato countersigned signature page.',
            orders: ['ORD-000004'],
        },
        {
            num: 'ICF-MSA-2026-004',
            type: 'ORDER_FORM',
            org: 'Verhoeven & Daughters Creamery',
            tpl: masterTplId,
            effective: '2026-10-15',
            executed: '2026-10-12',
            end: '2027-10-14',
            autoRenew: true,
            noticeDays: 30,
            cancelWindow: 30,
            increasePct: 3.0,
            hasMods: true,
            riskBand: 'Low',
            riskScore: 0.14,
            signUrl: 'https://sign.morecheese.org/icf-msa-2026-004',
            desc: 'Producer Creamery Membership & Artisan Booth Agreement with 3% renewal uplift cap.',
            notes: 'Multi-year loyalty member with $2,500 stored-value credit on file.',
            orders: ['ORD-000002'],
            mods: [
                {
                    provKey: 'P3_2',
                    text: 'Annual auto-renewal price uplift is capped at 3.0% (reduced from standard 5.0% CPI ceiling) for consecutive renewal terms.',
                    notes: 'Granted for 5-year founding member tenure.',
                },
            ],
        },
        {
            num: 'ICF-SOW-2026-005',
            type: 'STATEMENT_OF_WORK',
            org: 'Vermont Cave Affineurs Collective',
            tpl: null,
            effective: '2026-11-18',
            executed: null, // Awaiting Executed Document + upcoming renewal!
            end: '2027-01-10',
            autoRenew: false,
            noticeDays: 30,
            cancelWindow: 15,
            increasePct: 0.0,
            hasMods: false,
            riskBand: 'Critical',
            riskScore: 0.82,
            signUrl: null,
            desc: 'Regional Aging-Cave Microbiome Calibration & Raw-Milk Standards SOW — awaiting countersignature.',
            notes: 'Short-term winter accreditation sprint expiring Jan 10, 2027; follow up with Sophie Laurent.',
            orders: ['ORD-000005'],
        },
        {
            num: 'ICF-PL-2026-006',
            type: 'PAYMENT_LINK',
            org: 'Womack Farmstead Dairy',
            tpl: masterTplId,
            effective: '2026-11-01',
            executed: '2026-11-01',
            end: '2027-10-31',
            autoRenew: true,
            noticeDays: 15,
            cancelWindow: 15,
            increasePct: 3.0,
            hasMods: false,
            riskBand: 'Low',
            riskScore: 0.09,
            signUrl: null, // Payment Link: RequiresExecutedDocument = false!
            desc: 'Self-serve Producer Creamery Membership & Sensory Kit checkout governed by ICF Master Agreement v2026.1.',
            notes: 'Paid in full via card checkout (ORD-000003); no paper signature required by Payment Link type policy.',
            orders: ['ORD-000003'],
        },
    ];

    const contractIdsByNum = {};
    for (const c of contractSpecs) {
        const party = orgs[c.org];
        const existing = (await q(
            'SELECT ID FROM __mj_BizAppsContracts.Contract WHERE ContractNumber = @n AND CompanyID = @co',
            { n: c.num, co: icfHqID },
        ))[0];

        const rec = await md.GetEntityObject('MJ_BizApps_Contracts: Contracts', ownerUser);
        if (existing) {
            await rec.Load(existing.ID);
        } else {
            rec.NewRecord();
        }

        rec.ContractNumber = c.num;
        rec.ContractTypeID = contractTypes[c.type];
        rec.CompanyID = icfHqID;
        rec.CustomerOrganizationID = party.orgId;
        rec.PrimaryContactPersonID = party.personId;
        rec.ContractTemplateID = c.tpl ?? null;
        rec.ParentContractID = c.parentNum ? contractIdsByNum[c.parentNum] : null;
        rec.SigningProviderURL = c.signUrl ?? null;
        rec.EffectiveDate = new Date(`${c.effective}T00:00:00Z`);
        rec.ExecutedDate = c.executed ? new Date(`${c.executed}T00:00:00Z`) : null;
        rec.EndDate = new Date(`${c.end}T00:00:00Z`);
        rec.AutoRenew = Boolean(c.autoRenew);
        rec.RenewalNoticeDays = c.noticeDays;
        rec.CancellationWindowDays = c.cancelWindow;
        rec.AnnualIncreasePercent = c.increasePct;
        rec.HasModifications = Boolean(c.hasMods);
        rec.CarryDiscountOnRenewal = false;
        rec.Description = c.desc;
        rec.Notes = c.notes;
        rec.PredictedNonRenewalRisk = c.riskScore;
        rec.PredictedRenewalRiskBand = c.riskBand;
        rec.PredictedRenewalScoredAt = new Date();

        if (!(await rec.Save())) {
            throw new Error(`Contract ${c.num} failed: ${rec.LatestResult?.CompleteMessage}`);
        }
        contractIdsByNum[c.num] = rec.ID;

        // Idempotently seed negotiated provision modifications
        if (c.mods && c.mods.length > 0) {
            for (const m of c.mods) {
                const provId = provisions[m.provKey];
                const exMod = (await q(
                    'SELECT ID FROM __mj_BizAppsContracts.ContractTemplateModification WHERE ContractID = @cid AND ContractTemplateProvisionID = @pid',
                    { cid: rec.ID, pid: provId },
                ))[0];
                const mod = await md.GetEntityObject('MJ_BizApps_Contracts: Contract Template Modifications', ownerUser);
                if (exMod) {
                    await mod.Load(exMod.ID);
                } else {
                    mod.NewRecord();
                }
                mod.ContractID = rec.ID;
                mod.ContractTemplateProvisionID = provId;
                mod.ModificationText = m.text;
                mod.Notes = m.notes;
                if (!(await mod.Save())) {
                    throw new Error(`Modification on ${c.num} failed: ${mod.LatestResult?.CompleteMessage}`);
                }
            }
        }

        // Idempotently link ContractOrders to live ICF Orders
        for (const ordNum of c.orders ?? []) {
            const ordId = ordersByNum[ordNum];
            if (!ordId) continue;
            const exLink = (await q(
                'SELECT ID FROM __mj_BizAppsContracts.ContractOrder WHERE ContractID = @cid AND OrderID = @oid',
                { cid: rec.ID, oid: ordId },
            ))[0];
            if (!exLink) {
                const link = await md.GetEntityObject('MJ_BizApps_Contracts: Contract Orders', ownerUser);
                link.NewRecord();
                link.ContractID = rec.ID;
                link.OrderID = ordId;
                if (!(await link.Save())) {
                    throw new Error(`ContractOrder ${c.num} -> ${ordNum} failed: ${link.LatestResult?.CompleteMessage}`);
                }
            }
        }

        console.log(
            `  ✔ ${c.num.padEnd(16)} | ${c.type.padEnd(17)} | Risk=${c.riskBand.padEnd(8)} | ${c.executed ? 'Executed' : 'Awaiting'} | ${c.org}`,
        );
    }

    console.log('\nPASS — More Cheese (ICF) BizApps Contracts showcase world is ready.\n');
    await pool.close();
}

main().catch(async (err) => {
    console.error('\n[seed:showcase] FAILED:', err);
    await pool.close().catch(() => {});
    process.exit(1);
});
