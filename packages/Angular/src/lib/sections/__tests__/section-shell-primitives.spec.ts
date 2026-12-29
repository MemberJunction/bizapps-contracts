/**
 * Unit tests for Contracts section shells and MJ UI Primitives adoption.
 */
import '@angular/compiler';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import {
    MJC_ENTITIES,
} from '../../data/entity-names';
import {
    BuildLeftNavSections,
    CONTRACTS_SUB_PAGES,
    TEMPLATES_SUB_PAGES,
    CONFIGURATION_SUB_PAGES,
} from '../section-nav.model';
import { MJCSectionShellComponent } from '../section-shell.component';

const SHELL_PATH = fileURLToPath(new URL('../section-shell.component.ts', import.meta.url));
const SECTIONS_PATH = fileURLToPath(new URL('../contracts-sections.component.ts', import.meta.url));
const CONTRACTS_KIT_CSS_PATH = fileURLToPath(new URL('../../styles/contracts-kit.css', import.meta.url));
const ANGULAR_PKG_PATH = fileURLToPath(new URL('../../../../package.json', import.meta.url));

class TestableSectionShell extends MJCSectionShellComponent {
    public get ExposedActivePageLabel(): string | null {
        return this.ActivePageLabel;
    }

    public TriggerItemClick(item: { id: string; label: string; disabled?: boolean }): void {
        this.onItemClicked(item);
    }
}

describe('MJCSectionShellComponent & Contracts section primitives', () => {
    it('resolves ActivePageLabel from NavSections for each section rail and ignores disabled/active clicks', () => {
        const shell = new TestableSectionShell();
        shell.NavSections = BuildLeftNavSections(CONTRACTS_SUB_PAGES, {
            RenewalsDue: 4,
            AwaitingDocuments: 2,
            Modified: 3,
        });
        shell.ActivePageId = 'renewals';

        expect(shell.ExposedActivePageLabel).toBe('Renewals & expiry');

        const emitted: string[] = [];
        shell.PageSelected.subscribe((id) => emitted.push(id));

        // Clicking current active item or disabled item is a no-op.
        shell.TriggerItemClick({ id: 'renewals', label: 'Renewals & expiry' });
        shell.TriggerItemClick({ id: 'awaiting', label: 'Awaiting documents', disabled: true });
        expect(emitted).toEqual([]);

        // Clicking another enabled item emits its id.
        shell.TriggerItemClick({ id: 'awaiting', label: 'Awaiting documents' });
        expect(emitted).toEqual(['awaiting']);

        // Resolves Templates and Configuration labels cleanly.
        shell.NavSections = BuildLeftNavSections(TEMPLATES_SUB_PAGES);
        shell.ActivePageId = 'provisions';
        expect(shell.ExposedActivePageLabel).toBe('All provisions');

        shell.NavSections = BuildLeftNavSections(CONFIGURATION_SUB_PAGES);
        shell.ActivePageId = 'contract-types';
        expect(shell.ExposedActivePageLabel).toBe('Contract types');

        shell.ActivePageId = 'missing-id';
        expect(shell.ExposedActivePageLabel).toBeNull();
    });

    it('composes <mj-surface> and <mj-badge> inside MJCSectionShellComponent while preserving <mj-page-body-interior> and <mj-page-layout>', () => {
        const shellSrc = readFileSync(SHELL_PATH, 'utf8');
        const sectionsSrc = readFileSync(SECTIONS_PATH, 'utf8');

        expect(shellSrc).toContain("from '@memberjunction/ui-primitives-core/angular'");
        expect(shellSrc).toContain('<mj-surface');
        expect(shellSrc).toContain('mjSurfaceBody');
        expect(shellSrc).toContain('<mj-badge');
        expect(shellSrc).toContain('<mj-page-body-interior [Padding]="false">');
        expect(shellSrc).toContain('ChangeDetectionStrategy.OnPush');

        expect(sectionsSrc).toContain('<mj-page-layout>');
        expect(sectionsSrc).toContain('BaseResourceComponent');
        expect(sectionsSrc).toContain('this.NotifyLoadComplete()');
        expect(sectionsSrc).toContain('UserInfoEngine.Instance');
        expect(sectionsSrc).not.toMatch(/\blocalStorage\b|\bsessionStorage\b/);
        expect(MJC_ENTITIES.Contract).toBe('MJ_BizApps_Contracts: Contracts');
    });

    it('declares @memberjunction/ui-primitives-core and @memberjunction/ng-dashboard-viewer as 6.3-line peerDependencies', () => {
        const pkg = JSON.parse(readFileSync(ANGULAR_PKG_PATH, 'utf8')) as {
            peerDependencies?: Record<string, string>;
        };
        expect(pkg.peerDependencies?.['@memberjunction/ui-primitives-core']).toMatch(/^>=6\.3\.0.*<6\.4\.0$/);
        expect(pkg.peerDependencies?.['@memberjunction/ng-dashboard-viewer']).toMatch(/^>=6\.3\.0.*<6\.4\.0$/);
        // Ensure zero unused vi reference
        expect(typeof vi.fn).toBe('function');
    });

    it('overrides active left-nav foreground with --mj-status-info-text for WCAG 2 AA contrast', () => {
        const kitCss = readFileSync(CONTRACTS_KIT_CSS_PATH, 'utf8');
        expect(kitCss).toContain('mjc-section-shell .mj-left-nav .mj-left-nav__item.mj-left-nav__item--active');
        expect(kitCss).toContain('color: var(--mj-status-info-text);');
    });
});
