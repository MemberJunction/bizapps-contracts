---
"@mj-biz-apps/contracts-entities": patch
---

Move `@mj-biz-apps/contracts-actions` from `packages.shared` to `packages.server` in `mj-app.json`. Because it imports `@memberjunction/actions` (server-only), listing it under `shared` caused MJExplorer's browser build to pull in server-only dependencies.
