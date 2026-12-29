/**
 * @mj-biz-apps/contracts-ng — the CLIENT BOOTSTRAP package.
 *
 * This is the package named in mj-app.json under packages.client with role "bootstrap". When the app
 * is installed (or dev-linked), MJExplorer's auto-generated open-app-bootstrap.generated.ts gains a
 * static `import '@mj-biz-apps/contracts-ng';` — ESBuild bundles it and module evaluation fires the
 * @RegisterClass decorators that make our components discoverable.
 *
 * WHAT LIVES HERE
 *   src/lib/generated/    — CodeGen Angular output (one form per entity; do not edit)
 *   src/lib/form-panels/  — BaseFormPanel contributions (plan §6.4) — our UX, layered onto the
 *                           GENERATED forms rather than replacing them
 *   src/lib/pages/        — BaseResourceComponent surfaces the nav points at (list, watchlist, …)
 *
 * THE V2 SHAPE, AND WHY IT IS SMALLER THAN V1'S. v1 replaced the generated Contract form with a
 * custom one at priority 2 and hand-rolled a workspace/tab shell around it. v2 keeps every generated
 * form registered and contributes panels into its slots — orders' current direction, adopted
 * wholesale (plan §6.4). A full form replacement is a last resort; contracts expects to need none.
 */

/* ============================================================================
 * GENERATED FORMS. The side-effect imports fire the @RegisterClass decorators; the re-exports are
 * what MJExplorer's class-registration manifest imports BY NAME. Without these exports the Explorer
 * bundle fails to compile with TS2305 'has no exported member'.
 * ========================================================================== */
import { LoadContractsEngine } from '@mj-biz-apps/contracts-entities';
import './lib/generated/generated-forms.module';
import { GeneratedFormsModule } from './lib/generated/generated-forms.module';
import { mjBizAppsContractsContractFormComponent } from './lib/generated/Entities/mjBizAppsContractsContract/mjbizappscontractscontract.form.component';
import { mjBizAppsContractsContractOrderFormComponent } from './lib/generated/Entities/mjBizAppsContractsContractOrder/mjbizappscontractscontractorder.form.component';
import { mjBizAppsContractsContractTemplateFormComponent } from './lib/generated/Entities/mjBizAppsContractsContractTemplate/mjbizappscontractscontracttemplate.form.component';
import { mjBizAppsContractsContractTemplateModificationFormComponent } from './lib/generated/Entities/mjBizAppsContractsContractTemplateModification/mjbizappscontractscontracttemplatemodification.form.component';
import { mjBizAppsContractsContractTemplateProvisionFormComponent } from './lib/generated/Entities/mjBizAppsContractsContractTemplateProvision/mjbizappscontractscontracttemplateprovision.form.component';
import { mjBizAppsContractsContractTemplateTypeFormComponent } from './lib/generated/Entities/mjBizAppsContractsContractTemplateType/mjbizappscontractscontracttemplatetype.form.component';
import { mjBizAppsContractsContractTypeFormComponent } from './lib/generated/Entities/mjBizAppsContractsContractType/mjbizappscontractscontracttype.form.component';

export { GeneratedFormsModule } from './lib/generated/generated-forms.module';
export { mjBizAppsContractsContractFormComponent } from './lib/generated/Entities/mjBizAppsContractsContract/mjbizappscontractscontract.form.component';
export { mjBizAppsContractsContractOrderFormComponent } from './lib/generated/Entities/mjBizAppsContractsContractOrder/mjbizappscontractscontractorder.form.component';
export { mjBizAppsContractsContractTemplateFormComponent } from './lib/generated/Entities/mjBizAppsContractsContractTemplate/mjbizappscontractscontracttemplate.form.component';
export { mjBizAppsContractsContractTemplateModificationFormComponent } from './lib/generated/Entities/mjBizAppsContractsContractTemplateModification/mjbizappscontractscontracttemplatemodification.form.component';
export { mjBizAppsContractsContractTemplateProvisionFormComponent } from './lib/generated/Entities/mjBizAppsContractsContractTemplateProvision/mjbizappscontractscontracttemplateprovision.form.component';
export { mjBizAppsContractsContractTemplateTypeFormComponent } from './lib/generated/Entities/mjBizAppsContractsContractTemplateType/mjbizappscontractscontracttemplatetype.form.component';
export { mjBizAppsContractsContractTypeFormComponent } from './lib/generated/Entities/mjBizAppsContractsContractType/mjbizappscontractscontracttype.form.component';

/* ============================================================================
 * EXPLORER SECTIONS — the three top-level tabs. Each @RegisterClass key must match a DriverClass in
 * metadata/applications/.contracts-application.json; that pairing is the entire wiring, and both
 * halves are required — metadata without a class renders a dead tab, a class without metadata never
 * appears.
 * ========================================================================== */
import {
    ContractsConfigurationSectionResource,
    ContractsSectionResource,
    ContractsTemplatesSectionResource,
} from './lib/sections/contracts-sections.component';
export {
    MJCSectionBaseComponent,
    ContractsSectionResource,
    ContractsTemplatesSectionResource,
    ContractsConfigurationSectionResource,
} from './lib/sections/contracts-sections.component';
export { MJCSectionShellComponent } from './lib/sections/section-shell.component';
export * from './lib/sections/section-nav.model';
export * from './lib/data/entity-names';
export * from './lib/data/grid-preset';
export * from './lib/data/agent-context';
export * from './lib/data/dashboard-primitives';

/* ============================================================================
 * FORM PANELS — the app's UX, contributed onto the GENERATED forms (plan §6.4) rather than replacing
 * them. Every one of these mounts itself: the slot host discovers registrations, so nothing here is
 * referenced by a template. That is exactly why the anchors at the bottom are load-bearing.
 * ========================================================================== */
import {
    MJCContractDatesPanel,
    MJCContractHeroPanel,
    MJCContractLineagePanel,
    MJCContractRenewalPanel,
} from './lib/form-panels/contract.panels';
import { MJCContractSupersedePanel } from './lib/form-panels/supersede.panel';
import { MJCContractExecutedAgreementPanel } from './lib/form-panels/executed-agreement.panel';
import {
    ContractDocumentPreviewComponent,
    MJCContractDocumentPreviewPanel,
} from './lib/form-panels/contract-document-preview.panel';
import { ContractFormPolicy } from './lib/form-panels/contract-form.policy';
import {
    MJCContractAgreementPanel,
    MJCContractLifecyclePanel,
    MJCContractModificationsPanel,
    MJCContractNotesPanel,
    MJCContractOverviewPanel,
    MJCContractPartiesPanel,
    MJCContractProvenanceFieldsPanel,
} from './lib/form-panels/contract-form.panels';
import { MJCOrganizationAgreementsPanel } from './lib/form-panels/organization.panels';
import { MJCPersonAgreementsPanel } from './lib/form-panels/person.panels';
import {
    MJCContractTypeDefaultsPanel,
    DEFAULT_AUTO_RENEW_OPTIONS,
    FormatDefaultAutoRenew,
    ParseDefaultAutoRenewOption,
    ToDefaultAutoRenewOption,
    type DefaultAutoRenewChoice,
    type DefaultAutoRenewOption,
} from './lib/form-panels/contract-type.panels';

export {
    MJCContractHeroPanel,
    MJCContractDatesPanel,
    MJCContractRenewalPanel,
    MJCContractLineagePanel,
} from './lib/form-panels/contract.panels';
export { MJCContractSupersedePanel } from './lib/form-panels/supersede.panel';
export { MJCContractExecutedAgreementPanel } from './lib/form-panels/executed-agreement.panel';
export {
    CONTRACT_DOC_PREVIEW_EXPANDED_PREF_KEY,
    BuildUnlinkedDocumentPreviewState,
    ContractDocumentPreviewComponent,
    LoadContractDocumentPreviewState,
    MJCContractDocumentPreviewPanel,
    ReadOwnProperty,
    ResolveContractDocumentIconClass,
    StripMarkdownToPlainText,
    type ContractDocumentArtifactSummary,
    type ContractDocumentArtifactVersionSummary,
    type ContractDocumentPreviewState,
    type ContractDocumentPreviewStatus,
} from './lib/form-panels/contract-document-preview.panel';
export { ContractFormPolicy } from './lib/form-panels/contract-form.policy';
export {
    MJCContractOverviewPanel,
    MJCContractAgreementPanel,
    MJCContractPartiesPanel,
    MJCContractNotesPanel,
    MJCContractProvenanceFieldsPanel,
    MJCContractLifecyclePanel,
    MJCContractModificationsPanel,
} from './lib/form-panels/contract-form.panels';
export { MJCOrganizationAgreementsPanel } from './lib/form-panels/organization.panels';
export { MJCPersonAgreementsPanel } from './lib/form-panels/person.panels';
export {
    MJCContractTypeDefaultsPanel,
    DEFAULT_AUTO_RENEW_OPTIONS,
    FormatDefaultAutoRenew,
    ParseDefaultAutoRenewOption,
    ToDefaultAutoRenewOption,
    type DefaultAutoRenewChoice,
    type DefaultAutoRenewOption,
} from './lib/form-panels/contract-type.panels';

/* ============================================================================
 * THE ONE SHARED CUSTOM COMPONENT (D-22) — the modification editor, rendered inline by the contract's
 * Modifications panel. It is NOT a form replacement: the modification's own form is the GENERATED one.
 *
 * It used to be both. A priority-2 `BaseFormComponent` replacement (`MJCModificationFormComponent`)
 * rendered this editor as the modification's whole form, loading the PARENT contract first so the
 * editor could work through `contract.Modifications`. Opening a modification then showed nothing but
 * "Loading the contract this modification belongs to…" — the parent load never completed the render,
 * so the form had no fields, no dropdowns and no way to save. Deleted rather than debugged, because
 * the generated form is strictly better here: CodeGen already emits `ContractID` and
 * `ContractTemplateProvisionID` as `LinkType="Record"` fields, which `mj-form-field` renders as
 * SEARCHABLE FK dropdowns, plus a `Modification Details` section holding `ModificationText` and
 * `Notes`. That is exactly the shape a modification wants, and it is the same shape as creating a
 * provision — which is what makes the two feel like one app.
 *
 * The lesson: replacing a form costs you every generated affordance (FK search, section grouping,
 * validation display). Reach for a PANEL unless you are replacing all of it deliberately.
 * ========================================================================== */

/* Pages are exported so another app (or a dashboard) can host one directly; the sections resolve them
 * internally, so nothing here depends on these being exported. */
export * from './lib/pages/contract-grid.page';
export { MJCModificationsPageComponent } from './lib/pages/modifications.page';
export { MJCContractsDashboardPageComponent } from './lib/pages/contracts-dashboard.page';
export { MJCAgreementVersionsPageComponent, MJCAllProvisionsPageComponent } from './lib/pages/templates.page';
export {
    MJCContractTypesPageComponent,
    MJCTemplateTypesPageComponent,
} from './lib/pages/configuration.page';

/* ============================================================================
 * PLUGGABLE DASHBOARD WIDGETS — registered under BaseDashboardPart for MJ P13 discovery.
 * ========================================================================== */
import {
    ContractsRenewalPipelineWidgetComponent,
    LoadContractsRenewalPipelineWidget,
} from './lib/widgets/contracts-renewal-pipeline-widget.component';
import {
    ContractsPendingSignaturesWidgetComponent,
    LoadContractsPendingSignaturesWidget,
} from './lib/widgets/contracts-pending-signatures-widget.component';
import {
    ContractsPortfolioSummaryWidgetComponent,
    LoadContractsPortfolioSummaryWidget,
} from './lib/widgets/contracts-portfolio-summary-widget.component';
import {
    ContractsExpiringSoonWidgetComponent,
    LoadContractsExpiringSoonWidget,
} from './lib/widgets/contracts-expiring-soon-widget.component';
import {
    ContractsRecentModificationsWidgetComponent,
    LoadContractsRecentModificationsWidget,
} from './lib/widgets/contracts-recent-modifications-widget.component';
export {
    CONTRACTS_RENEWAL_PIPELINE_WIDGET_CLASS,
    CONTRACTS_RENEWAL_PIPELINE_WIDGET_METADATA,
    CONTRACTS_WIDGET_SOURCE_APP,
    DEFAULT_MAX_RENEWAL_ITEMS,
    DEFAULT_RENEWAL_HORIZON_DAYS,
    MAX_RENEWAL_HORIZON_DAYS,
    MAX_RENEWAL_ITEMS_CAP,
    MIN_RENEWAL_HORIZON_DAYS,
    RENEWAL_PIPELINE_FIELDS,
    RENEWAL_PIPELINE_ORDER,
    RENEWAL_PIPELINE_QUERY_LIMIT,
    BuildRenewalPipelineFilter,
    BuildRenewalPipelineSummary,
    ClampBoundedInteger,
    ContractsRenewalPipelineWidgetComponent,
    LoadContractsRenewalPipelineWidget,
    ResolveRenewalPipelineStage,
    type ContractsWidgetDiscoveryMetadata,
    type ContractsWidgetHostContext,
    type ContractsWidgetHostProps,
    type ContractsWidgetInvokeActionRequest,
    type ContractsWidgetInvokeActionResult,
    type ContractsWidgetJsonObject,
    type ContractsWidgetJsonValue,
    type ContractsWidgetNotifyRequest,
    type ContractsWidgetOpenRecordRequest,
    type ContractsWidgetSettingsSchema,
    type ContractsWidgetSizeClass,
    type ContractsWidgetSurface,
    type RenewalPipelineItem,
    type RenewalPipelineStageId,
    type RenewalPipelineStageViewModel,
    type RenewalPipelineSummary,
} from './lib/widgets/contracts-renewal-pipeline-widget.component';
export {
    CONTRACTS_PENDING_SIGNATURES_WIDGET_CLASS,
    CONTRACTS_PENDING_SIGNATURES_WIDGET_METADATA,
    DEFAULT_MAX_PENDING_SIGNATURES_ITEMS,
    DEFAULT_PENDING_SIGNATURE_OVERDUE_DAYS,
    MAX_PENDING_SIGNATURES_ITEMS_CAP,
    MAX_PENDING_SIGNATURE_OVERDUE_DAYS,
    MIN_PENDING_SIGNATURE_OVERDUE_DAYS,
    PENDING_SIGNATURES_FIELDS,
    PENDING_SIGNATURES_ORDER,
    PENDING_SIGNATURES_QUERY_LIMIT,
    BuildOverduePendingSignaturesFilter,
    BuildPendingSignatureItem,
    BuildPendingSignaturesFilter,
    BuildPendingSignaturesSummary,
    ContractsPendingSignaturesWidgetComponent,
    LoadContractsPendingSignaturesWidget,
    ResolvePendingSignatureStatus,
    type ContractsPendingSignaturesWidgetDiscoveryMetadata,
    type PendingSignatureItemViewModel,
    type PendingSignatureRow,
    type PendingSignaturesSummary,
    type PendingSignatureStatusResolution,
    type PendingSignaturesWidgetSurface,
    type PendingSignatureUrgency,
} from './lib/widgets/contracts-pending-signatures-widget.component';
export {
    CONTRACTS_PORTFOLIO_SUMMARY_WIDGET_CLASS,
    CONTRACTS_PORTFOLIO_SUMMARY_WIDGET_METADATA,
    DEFAULT_PORTFOLIO_NOTICE_DAYS,
    MAX_PORTFOLIO_NOTICE_DAYS,
    MIN_PORTFOLIO_NOTICE_DAYS,
    BuildPortfolioCountQueries,
    BuildPortfolioSummaryViewModel,
    ContractsPortfolioSummaryWidgetComponent,
    CreateEmptyPortfolioCounts,
    LoadContractsPortfolioSummaryWidget,
    type ContractsPortfolioSummaryWidgetDiscoveryMetadata,
    type PortfolioCountDescriptor,
    type PortfolioHealthRowViewModel,
    type PortfolioKpiTileViewModel,
    type PortfolioMetricCounts,
    type PortfolioMetricKey,
    type PortfolioSummaryViewModel,
    type PortfolioSummaryWidgetSurface,
} from './lib/widgets/contracts-portfolio-summary-widget.component';
export {
    CONTRACTS_EXPIRING_SOON_WIDGET_CLASS,
    CONTRACTS_EXPIRING_SOON_WIDGET_METADATA,
    DEFAULT_EXPIRING_SOON_WINDOW_DAYS,
    DEFAULT_MAX_EXPIRING_SOON_ITEMS,
    EXPIRING_SOON_FIELDS,
    EXPIRING_SOON_ORDER,
    EXPIRING_SOON_QUERY_LIMIT,
    MAX_EXPIRING_SOON_ITEMS_CAP,
    MAX_EXPIRING_SOON_WINDOW_DAYS,
    MIN_EXPIRING_SOON_WINDOW_DAYS,
    BuildExpiringSoonFilter,
    BuildExpiringSoonItem,
    BuildExpiringSoonSummary,
    ContractsExpiringSoonWidgetComponent,
    LoadContractsExpiringSoonWidget,
    type ContractsExpiringSoonWidgetDiscoveryMetadata,
    type ExpiringSoonFilterId,
    type ExpiringSoonItemViewModel,
    type ExpiringSoonSummary,
    type ExpiringSoonTileViewModel,
    type ExpiringSoonWidgetSurface,
} from './lib/widgets/contracts-expiring-soon-widget.component';
export {
    CONTRACTS_RECENT_MODIFICATIONS_WIDGET_CLASS,
    CONTRACTS_RECENT_MODIFICATIONS_WIDGET_METADATA,
    DEFAULT_MAX_RECENT_MODIFICATIONS_ITEMS,
    DEFAULT_RECENT_MODIFICATIONS_DAYS,
    MAX_RECENT_MODIFICATIONS_DAYS,
    MAX_RECENT_MODIFICATIONS_ITEMS_CAP,
    MAX_TOP_PROVISION_CHIPS,
    MIN_RECENT_MODIFICATIONS_DAYS,
    RECENT_MODIFICATIONS_FIELDS,
    RECENT_MODIFICATIONS_ORDER,
    RECENT_MODIFICATIONS_QUERY_LIMIT,
    BuildRecentModificationsSummary,
    BuildRecentModificationsWindowFilter,
    ContractsRecentModificationsWidgetComponent,
    LoadContractsRecentModificationsWidget,
    type ContractsRecentModificationsWidgetDiscoveryMetadata,
    type ProvisionModificationTally,
    type RecentModificationItemViewModel,
    type RecentModificationRow,
    type RecentModificationsSummary,
} from './lib/widgets/contracts-recent-modifications-widget.component';

export function LoadMjBizappsContractsClient(): void {
    // Importing the modules above is what registers everything; the references below are
    // ANTI-TREE-SHAKE ANCHORS. Without a live use, a production build can drop an import whose class is
    // never referenced — and a dropped registration is a nav tab that mounts nothing, or a panel that
    // silently never appears, with no error either way. One anchor per registration, every time.
    void GeneratedFormsModule;
    void mjBizAppsContractsContractFormComponent;
    void mjBizAppsContractsContractOrderFormComponent;
    void mjBizAppsContractsContractTemplateFormComponent;
    void mjBizAppsContractsContractTemplateModificationFormComponent;
    void mjBizAppsContractsContractTemplateProvisionFormComponent;
    void mjBizAppsContractsContractTemplateTypeFormComponent;
    void mjBizAppsContractsContractTypeFormComponent;
    LoadContractsEngine();

    // Sections — each is a nav tab.
    void ContractsSectionResource;
    void ContractsTemplatesSectionResource;
    void ContractsConfigurationSectionResource;

    // Panels — none of these is referenced by any template, so they exist only because of this.
    void MJCContractHeroPanel;
    void ContractFormPolicy;
    void MJCContractOverviewPanel;
    void MJCContractAgreementPanel;
    void MJCContractPartiesPanel;
    void MJCContractNotesPanel;
    void MJCContractProvenanceFieldsPanel;
    void MJCContractLifecyclePanel;
    void MJCContractModificationsPanel;
    void MJCContractDatesPanel;
    void MJCContractRenewalPanel;
    void MJCContractLineagePanel;
    void MJCContractSupersedePanel;
    void MJCContractExecutedAgreementPanel;
    void ContractDocumentPreviewComponent;
    void MJCContractDocumentPreviewPanel;
    void MJCOrganizationAgreementsPanel;
    void MJCPersonAgreementsPanel;
    void MJCContractTypeDefaultsPanel;

    // Pluggable Dashboard Widgets — retained so BaseDashboardPart ClassFactory discovery never drops them.
    void ContractsRenewalPipelineWidgetComponent;
    LoadContractsRenewalPipelineWidget();
    void ContractsPendingSignaturesWidgetComponent;
    LoadContractsPendingSignaturesWidget();
    void ContractsPortfolioSummaryWidgetComponent;
    LoadContractsPortfolioSummaryWidget();
    void ContractsExpiringSoonWidgetComponent;
    LoadContractsExpiringSoonWidget();
    void ContractsRecentModificationsWidgetComponent;
    LoadContractsRecentModificationsWidget();
}
