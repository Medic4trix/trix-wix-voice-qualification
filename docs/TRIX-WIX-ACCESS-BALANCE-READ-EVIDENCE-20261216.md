# Access and balance control execution evidence — 2026-12-16

User-reported D/F computer execution at 990f57865a1d60252889c218eb0daa0a7646f7e2: 44 tests passed, 0 failed, 0 skipped, duration 792.7435 ms. Command: node --test tests/trix-wix-access-balance-read.test.mjs tests/trix-wix-page-controller.test.mjs tests/trix-wix-velo-page-binding.test.mjs tests/trix-wix-independent-identity-offline.test.mjs.

Thirteen new scenarios cover fixed private-bearer read, 401 invalidation, exact eight-decimal strings, unavailable versus zero, malformed material, network failure without fabricated balance, signed-out query blocking, stale response after logout, duplicate refresh suppression, plain-text rendering without rounding, no consent/bootstrap grant from positive balance, and default-disabled controls. Existing controller/binding/identity regression contributes 31 cases.

Final worktree clean; transport simulated; real backend/OpenAI calls 0; Wix site and D/F backups preserved. This confirms isolated code behavior only. Actual local backend end-to-end read and editor installation remain pending. Core endpoint evidence is PR #488; display remains separate from paid-purchase proof, financial admission, provider invocation, entitlement and consent authority. No production activation or supplier consolidation work.
