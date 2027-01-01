/**
 * Package-local Vitest config so `vitest run` in `packages/Actions` runs this package's unit tests.
 */
import { defineConfig } from 'vitest/config';

export default defineConfig({
    test: {
        include: ['src/**/__tests__/**/*.test.ts'],
        environment: 'node',
        globals: false,
    },
});
