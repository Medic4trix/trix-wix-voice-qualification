# Independent logout qualification — 2026-12-15

Operator-supplied local evidence from Fabio Gomes; not an agent rerun or a CI claim.

- Wix executable: ba0ea62464d2787ad282f05022bedcb50e468354.
- Core executable: edb477e222e7c610e9085c4b9265924fc49abe5f.
- Node v24.24.0: 27 passed, zero failures/skips (20 existing + 7 logout cases), 477.5453 ms. Covers immediate token clearing, exact revocation request, unavailable/malformed server response, pending login and late response invalidation.
- Browser logout-only qualification: PASS. Runner verifies session HTTP 200 before logout, confirmed logout response, old token HTTP 401 after logout, and rejection of subsequent bridge requests.
- Synthetic PostgreSQL database trix_r5e6_migration_synthetic, loopback port 55432 only. Session token used by the probe stays in memory and is not printed or stored.
- OpenAI transport calls: 0. Servers stopped; ports 8775/8776 closed; both worktrees clean.

The existing Core revocation endpoint is reused without changing its implementation. Closing the local bridge alone is not server revocation. On revocation failure the bridge remains locally unauthenticated and reports failure; server revocation is not claimed. No Wix page publication, real OTP delivery, provider call, production route activation or release authorization.

Wix logout is stacked on the independent identity candidate (PR 10); integration of that parent is a separate prerequisite. Existing qualification modules remain synthetic-only.
