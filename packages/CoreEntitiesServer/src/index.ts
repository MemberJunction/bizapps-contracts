/**
 * @mj-biz-apps/contracts-core-entities-server — SERVER-ONLY entity subclasses. This package must
 * NEVER be imported by client code; it is a dependency of the Server package only.
 *
 * WHAT BELONGS HERE, AND WHAT DOES NOT (plan §6.3). A rule lives here only when it CANNOT run in the
 * browser — it needs a transaction, a lock, or a cross-entity read the client has no business doing.
 * Everything the browser should be able to preflight lives on the SHARED subclass in
 * @mj-biz-apps/contracts-entities instead, so the user sees the error before the round trip.
 *
 * Dependency shape in package.json: the sibling app package (@mj-biz-apps/contracts-entities) is a
 * HARD dependency pinned to the same version (all app packages version together via changesets
 * `fixed`); every @memberjunction/* package is a PEER (^X.Y.Z).
 *
 * A SMALL SERVER SURFACE. v1 had nine server subclasses plus ContractsEngine, ChildCollection,
 * BillingDraft and seven remote operations — the billing engine wholesale. v2 is a record-keeping app
 * and MJ 6's graph save replaced the composition machinery, so what is left is the server subclasses
 * loaded below (the contract number, server-side defaults, and the rules that need cross-entity
 * reads) and ONE remote operation, `Contracts.Supersede` (`SupersedeOperation.ts`).
 */
import { LoadContractsEngine } from '@mj-biz-apps/contracts-entities';
import { LoadContractEntityServer } from './ContractEntityServer.js';
import { LoadContractOrderEntityServer } from './ContractOrderEntityServer.js';
import { LoadContractTemplateEntityServer } from './ContractTemplateEntityServer.js';
import { LoadContractTemplateProvisionEntityServer } from './ContractTemplateProvisionEntityServer.js';
import { LoadContractTypeEntityServers } from './ContractTypeEntityServers.js';
import { LoadContractTemplateModificationEntityServer } from './ContractTemplateModificationEntityServer.js';

import { LoadSupersedeOperation } from './SupersedeOperation.js';

export { ContractEntityServer, IsNewlySelected, LoadContractEntityServer } from './ContractEntityServer.js';
export { ContractOrderEntityServer, LoadContractOrderEntityServer } from './ContractOrderEntityServer.js';
export * from './renewal-terms.js';
export * from './contracts-notifications.js';
export {
    ContractTemplateModificationEntityServer,
    LoadContractTemplateModificationEntityServer,
} from './ContractTemplateModificationEntityServer.js';
export { ContractTemplateEntityServer, LoadContractTemplateEntityServer } from './ContractTemplateEntityServer.js';
export {
    ContractTemplateProvisionEntityServer,
    LoadContractTemplateProvisionEntityServer,
} from './ContractTemplateProvisionEntityServer.js';
export {
    ContractTemplateTypeEntityServer,
    ContractTypeEntityServer,
    LoadContractTypeEntityServers,
} from './ContractTypeEntityServers.js';
export * from './delete-guard.js';

/**
 * Called by the server bootstrap. The imports above are what fire @RegisterClass; these calls are
 * anti-tree-shake anchors — without a live reference a production build can drop the import and the
 * subclasses silently never register, so every invariant in them stops existing with no error.
 */
export function LoadMjBizappsContractsEntitiesServer(): void {
    LoadContractsEngine();
    LoadContractEntityServer();
    // Copies the contract's renewal terms to a newly linked order's subscriptions (issue #77).
    LoadContractOrderEntityServer();
    LoadSupersedeOperation();
    LoadContractTemplateModificationEntityServer();
    // R-8's delete guards. These have NO Validate/Save rules at all, so a dropped registration is
    // completely silent: deletes keep being refused by the FK, just with a constraint name again.
    LoadContractTemplateEntityServer();
    LoadContractTemplateProvisionEntityServer();
    LoadContractTypeEntityServers();
}

// Re-papering: the cross-record write the browser must not do itself (see the file header, and MJ#4002).
export { SupersedeOperation, LoadSupersedeOperation } from './SupersedeOperation.js';
export type { SupersedeInput, SupersedeOutput } from './SupersedeOperation.js';
