# Administrative Wix page transport preparation — 2026-12-18

Status: PASS for administrative Wix Preview login, exact funds display, operator-confirmed logout UI cleanup and independent read-only database closeout on 2026-12-19.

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
5. velo/conversation-page-google-staging.js: installed in the actual Dr. TRIX page and qualified in administrative Preview.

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
At preparation time real Wix execution was pending. Subsequent sections record actual module/page execution and database closeout; rejection of a non-admin Wix caller remains untested.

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

## Operator qualification and pause — 2026-12-18 America/Sao_Paulo

Fabio requested a checkpoint and pause after confirming that Sair cleared the page.
Observed sequence:
- Operator Windows Node v22.23.5 regression: 224/224 PASS, 0 skipped.
- Four modules installed in the expected Backend/Public sections, according to operator screenshot.
- Actual backend missing-session functional test: status 401, body null.
- Actual Dr. TRIX Preview initialized with TRIX_GOOGLE_ADMIN_PREVIEW_READY and TRIX_INIT_OK.
- Canonical synthetic password recovery completed without delivery, preserving consent and finance.
- Actual page reached post-login consent-required state with acceptance disabled.
- Missing output elements were identified and added: txtTrixBalance and txtTrixAccess,
  visible and expanded. Button IDs btnTrixBalance and btnTrixAccess remain unchanged.
- Actual page displayed available BRL 33.00, reserved 7.00, total 40.00 and Basic plan.
- After Sair, Fabio confirmed: "Sim, limpou tudo." This confirms operator-observed UI cleanup.
  No independent post-logout database readback or post-logout HTTP trace was supplied.
- No site publication or production authorization occurred.

### Exact resume point

1. Perform a read-only Cloud SQL closeout: trix_staging / UTC / Alembic 0135_br02,
   zero active synthetic sessions, retained withdrawn consent history and expected synthetic finance.
   Establish actual evidence rather than claiming the screenshot proved server revocation.
2. Preserve the qualified page/backend composition and update remaining evidence.
3. Review the visible legacy Falar com Dr. TRIX / TRIX_REALTIME_HTML_READY component
   before any release; voice, text/bootstrap activation and production remain outside this qualification.

Do not recreate enrollment, rerun migrations, reset the synthetic password, mint a manual Google
token or create another service-account key merely to resume. A new canonical recovery is needed
only if a later explicit manual login test requires a password no longer available.
The last issued synthetic password was clipboard-only and must not be assumed retained.

### Resources retained at pause

- Cloud Run trix-api-staging and Cloud SQL trix-postgres-staging remain deployed.
- Credential secret: TRIX_GOOGLE_STAGING_CREDENTIALS in Wix, value never recorded here.
- Exactly one authorized user-managed key was created for trix-wix-staging:
  metadata ID aaa719402f55ab8042062c37c6006284ad2a10c5.
  The key remains active for staging and must be revoked at qualification end or replacement.
- Existing single-service roles/run.invoker grant remains. No new project role or direct SQL grant.
- Temporary token secret was previously removed, operator-reported; preserve the current staging credential secret.
- OPENAI_API_KEY and trixRealtime.web.js remain untouched by this sequence.
- Proxy 127.0.0.1:55435 was used for the password preparation; termination has not been confirmed.
  Inspect the local listener before reuse. Clipboard clearing after the final password handoff
  has not been independently confirmed.
- PR #24 and Core PR #503 remain draft/unmerged as last recorded; no merge was performed in this sequence.
- GAP-003/GAP-004 and production-release gates remain unchanged.

## Independent database closeout — 2026-12-19 — PASS

Operator executed the read-only closeout SQL in Cloud SQL Studio and supplied all four results:
- trix_staging / UTC / transaction_read_only=on / Alembic 0135_br02 / one synthetic enrollment.
- Unrevoked synthetic sessions: 0. Valid synthetic sessions: 0.
- Consent history: revision 1 accepted=true revoked=false; revision 2 accepted=true revoked=true.
- Funds: total 40.00000000, reserved 7.00000000, available 33.00000000, frozen=false.
- Synthetic tenant wallet entries: 2. Reservations: 1.

This closes the pending independent state readback after the actual Wix page logout.
No replay of the former browser bearer was supplied, and no claim of that separate test is made.
The current database state matches the retained synthetic fixture and expected revocation state.
No new password, enrollment, migration, credential or financial write was needed on the notebook C/E.

### Next active task

Read-only inventory of the existing voice/HTML component visible on the Dr. TRIX page.
Its status marker TRIX_REALTIME_HTML_READY was visible in operator screenshots.
A connected-repository search for that exact marker returned no matches in the default branch.
The repository realtime-preflight.html is an isolated microphone/WebRTC preflight with a
different UI; it is not evidence of the actual deployed editor widget source.
Obtain the actual editor backend/trixRealtime.web.js and the visible widget's element ID
and source before proposing changes. Do not invoke the microphone/provider, delete the widget,
alter OPENAI_API_KEY, activate text/bootstrap, publish or claim production release by inference.
The authorized Google staging credential remains available for continuing staging qualification.
