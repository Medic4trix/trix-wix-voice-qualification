# Page controller local evidence — 2026-12-15

Operator-supplied Windows result from Fabio Gomes at executable commit 4c2bf01b3f0b90103b40ead01498bf380618a648: Node portable v24.24.0, 12 passed, 0 failed/skipped, 722.9053 ms. Final worktree clean. External calls 0; Wix site unchanged.

The scenarios cover unconfigured state without bridge creation, login/consent separation, no credentials in visual state, checked/reviewed consent requirement, server confirmation and bootstrap, nonclinical-only rendering, exact idempotency identity after an ambiguous send, rejection of changed pending text, late login suppression after logout, 403 and 401 blocking, clearing history when revocation is unconfirmed, and recovery after bridge setup failure.

These tests use an injected simulated bridge. They do not establish an operational HTTPS client, actual Wix element binding, canonical notice presentation, real account login, model response, published Wix page or production authorization. No prior tests need to be repeated just because the operator changes computers. Before updating the second computer, inspect its repository paths and worktree state.
