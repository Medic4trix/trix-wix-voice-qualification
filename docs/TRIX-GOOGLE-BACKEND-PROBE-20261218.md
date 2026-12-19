# Wix backend connectivity preparation — 2026-12-18

Status: operator-reported actual Wix backend anonymous and authenticated probes PASS. Cleanup reported complete. Renewable workload authentication and actual page flow remain pending.

Resume from Core PR #503: existing Wix modules passed 196 offline tests and the real
Google staging API qualification in local Node. Those results do not qualify Wix runtime.

This admin-only web method performs one anonymous GET to the fixed staging /health URL.
It accepts no destination, credential or payload from the caller; reads no secrets or response
body; changes no Cloud IAM, service, database, page code or publication.
HTTP 401/403 is reported as PRIVATE_ACCESS_BLOCKED, with authenticated=false.
This is only an initial backend HTTP reachability observation, not proof of an authenticated
Wix-to-Google connection, readiness, browser CORS or release eligibility.

Validation here: the function was instantiated with mocked Wix wrappers/fetch; 401/403
were classified as blocked, and 200 as unexpected. The operator subsequently ran functional testing in the actual Wix Editor. Anonymous HTTP
reachability is observed; unauthorized-caller permission enforcement was not separately tested.

Install only as a new Backend web module trixGoogleStagingProbe.web.js in the existing
site editor. Do not replace an existing file without review. Save, select the play icon beside
probePrivateGoogleStaging, use no arguments, and run functional testing. Do not publish.

After this observation, prepare authentication using a dedicated least-privilege invoker
and an explicit credential lifecycle. Administrative Google user tokens must not enter
frontend code. Permanent integration design and actual page preview remain pending.

Sources:
- https://dev.wix.com/docs/velo/apis/wix-web-module/web-method
- https://dev.wix.com/docs/velo/apis/wix-fetch/fetch
- https://dev.wix.com/docs/develop-websites/articles/workspace-tools/testing-monitoring/functional-testing/test-backend-functions-with-functional-testing
- https://docs.cloud.google.com/run/docs/authenticating/service-to-service

## Operator functional testing result — 2026-12-18 America/Sao_Paulo

The new file was created in Backend beside trixRealtime.web.js and executed with empty arguments.
Reported output:
```json
{"schema_version":"trix.google.backend.probe.v1","execution":"WIX_BACKEND","status":"PRIVATE_ACCESS_BLOCKED","http_status":403,"authenticated":false}
```
This confirms that the function ran in Wix and received the expected anonymous HTTP denial
at the fixed staging URL. It does not demonstrate authenticated access, application readiness
from Wix, frontend integration, CORS, or rejection of an unauthorized Wix web-method caller.
No publication was reported. Next: inspect current service invoker policy and service accounts
before preparing a dedicated, restricted caller and a short-lived credential for an administrative
authenticated probe. No permanent service-account key or frontend Google credential is needed
for that limited probe; long-term workload authentication remains a separate design task.

## Authenticated probe preparation

Operator created trix-wix-staging@aerial-valor-456218-n9.iam.gserviceaccount.com and
read back its single direct roles/run.invoker binding on trix-api-staging.
No permanent keys or tokens were reported created in that step.

The new backend/trixGoogleAuthenticatedProbe.web.js was created and executed in Wix.
Operator result: TOKEN_NOT_CONFIGURED, authenticated=false.
This observes missing-secret handling, not a successful secret read or Google authentication.

qualification/prepare-google-wix-probe-token.ps1 prepares the next administrative test.
It grants medicatrix2025@gmail.com only roles/iam.serviceAccountOpenIdTokenCreator
on the dedicated account, under a unique 15-minute condition, calls generateIdToken
with the fixed Cloud Run audience, verifies local /health and /ready HTTP 200, and copies
only the resulting ID token to the local clipboard. It removes that exact conditional binding
in finally, and reports a cleanup failure rather than claiming success.
The repaired script passed the operator's Windows PowerShell parser gate and completed issuance, local health/readiness checks and grant cleanup. See subsequent evidence records.
It does not create a service-account key or print token values.

Create only the test-specific Wix secret TRIX_GOOGLE_STAGING_PROBE_TOKEN.
Paste the clipboard value into its Value field, never into chat, code, parameters or logs.
Run the admin-only authenticated probe without publishing.
After qualification the operator reported completion of the requested test secret removal and clipboard clearing.
The token expires independently; removing the minting permission does not invalidate an issued token.
The dedicated service invoker binding remains until explicitly removed or reused under a reviewed design.
This short-lived manual probe does not establish renewable production workload authentication.

## Authenticated Wix functional test — PASS

Operator supplied:
```json
{"status":"PASS","health_http":200,"ready_http":200,"authenticated":true}
```
The function ran in the actual Wix backend functional tester, using the dedicated invoker's
short-lived Google ID token stored in the backend secret manager. The caller identity has
roles/run.invoker on the single private staging service; no permanent key was created.
Local token checks also returned /health 200 and /ready 200. The temporary minting grant
was removed, according to operator output. Token expiry: 2026-12-19T02:02:41Z.

Initial TOKEN_INVALID_FORMAT was resolved by accepting either a direct secret string
or its value property and trimming outer whitespace. No secret value or exact runtime object
was logged. This successful probe does not prove UI login, session, consent or funds behavior,
browser CORS, renewable workload identity, or production release eligibility.

Cleanup next: delete only TRIX_GOOGLE_STAGING_PROBE_TOKEN and clear the local clipboard.
Preserve unrelated secrets, including OPENAI_API_KEY, and existing trixRealtime.web.js.
Operator replied 'Pronto. Continue' after the explicit two cleanup instructions; cleanup is recorded as operator-reported, not independently inspected.
The dedicated invoker binding remains; no Cloud Run or SQL stop operation was performed.

## Resume after cleanup

User confirmed completion of the requested secret removal and clipboard clear.
Do not mint another temporary token or rerun completed probes merely to resume.
No permanent service-account key exists from the completed sequence.

Next design decision: recurring authentication from the external Wix backend to the private
Cloud Run service. Google recommends WIF when compatible ambient workload credentials
exist, and documents a service-account-key alternative when WIF is unsuitable.
Wix-compatible ambient identity has not been established in this qualification.
No claim of impossibility is made. A long-lived credential or a new public gateway must
not be silently introduced as a consequence of the successful temporary-token probe.
