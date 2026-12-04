import { describe, expect, it } from 'vitest';
import '../index.js';
import { IntegrationCheckRegistry } from '@memberjunction/testing-integration/registry';

describe('Contracts integration test bundles', () => {
    it('registers the eight v2, MJ Docs, and overview-render bundles', () => {
        const names = IntegrationCheckRegistry.Instance.GetBundleNames();
        expect(names).toContain('contracts-world');
        expect(names).toContain('contracts-mj-docs');
        expect(names).toContain('contracts-overview-render');
        expect(names).toContain('contracts-graph-save');
        expect(names).toContain('contracts-numbering');
        expect(names).toContain('contracts-provisions');
        expect(names).toContain('contracts-watchlist');
        expect(names).toContain('contracts-renewal-terms');

        const overviewChecks = IntegrationCheckRegistry.Instance.GetBundle('contracts-overview-render');
        expect(overviewChecks.map((c) => c.Id)).toEqual([
            'contracts-overview-render.OV1',
            'contracts-overview-render.OV2',
            'contracts-overview-render.OV3',
            'contracts-overview-render.OV4',
        ]);
    });
});
