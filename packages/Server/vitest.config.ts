/**
 * Package-local Vitest config so `vitest run` in `packages/Server` does not inherit the repo
 * root's `packages/*\/src/**\/*.test.ts` glob (which resolves against this directory and matches
 * nothing).
 */
import { defineConfig } from 'vitest/config';

export default defineConfig({
    test: {
        include: ['src/**/__tests__/**/*.test.ts'],
        environment: 'node',
        globals: false,
    },
});
