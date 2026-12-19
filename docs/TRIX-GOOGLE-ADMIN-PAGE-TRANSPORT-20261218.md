# Administrative Wix page transport preparation — 2026-12-18

Status: PREPARED. No actual page integration PASS claimed.

The operator supplied the current Dr. TRIX page source with configured=false.
It is preserved in velo/conversation-page-before-google-staging-20261218.js.
The candidate page preserves consent presentation, bindings, navigation and 15-second access
monitoring, and configures the new bridge only when wix-window-frontend.viewMode is Preview.
The viewMode check is a UI gate, not an authorization boundary; the backend web method
separately requires Permissions.Admin. Production visitor invocation is not enabled.

## Modules

1. backend/trixGoogleStagingAuth.js: PRIVATE backend .js file, reusing the credential scope,
   official JWT library and fixed OAuth endpoint Wix adapter already tested in Wix.
2. backend/trixGoogleStagingTransportCore.js: pure transport validator, no secrets imported.
3. backend/trixGoogleStagingTransport.web.js: admin-only wrapper; no caching configured.
4. public/trixWixBackendFetch.js: browser-side adapter for the injected web method.
5. velo/conversation-page-google-staging.js: candidate page code, NOT yet installed.

The browser sends only fixed method/path, canonical human bearer and serialized body.
Only the backend reads the credential and inserts X-Serverless-Authorization.
No Google ID token, private key, response headers, error bodies or arbitrary URLs are returned
to the frontend. Successful canonical TRIX login returns its human session token to the
existing private session-bridge closure, as required by the existing authentication design.

Only password login, session read, logout, access read and canonical consent GET/POST are
forwarded. Unknown destinations, caller-supplied Google headers, account substitutions,
malformed/oversized bodies and extra authority fields are rejected before secret access.
Bootstrap and text return 503 locally, without Google credentials or upstream requests.
An aborted browser operation cannot restore frontend state; RPC cancellation does not claim
to cancel server execution or roll back a completed server request.

## Validation

Local executor Node v24.24.0: 224 tests PASS, 0 failed, 0 skipped.
Includes the existing 196 tests plus 28 new tests: credential scope, outbound boundaries,
response sanitization, late cancellation, unchanged controller/bridge lifecycle and Preview/Site gates.
Mock integrated flow: login, WITHDRAWN revision 2, exact 40/7/33 balance, 409 reactivation,
logout and local clear. No real Google or database request was made by these local tests.
Real Wix SDK permission enforcement, module imports, page preview and real transport remain pending.

## Installation sequence

Install the first four modules as NEW files in the specified sections. Keep the existing
page unchanged until backend import and missing-bearer smoke testing passes.
Backend functional test dispatchGoogleStaging with:
{"request":{"method":"GET","path":"/v1/independent/access","headers":{}}}
Expected: {"status":401,"body":null}; no secret or upstream access.

After this, install the candidate page and qualify preview initialization. Prepare the existing
synthetic identity's password through the canonical recovery path only when the page is ready.
Do not repeat enrollment, copy an old database, change consent withdrawal or move funds.
The synthetic password from the previous one-shot qualifier is no longer available.
Do not publish, activate text, or claim production authorization.
