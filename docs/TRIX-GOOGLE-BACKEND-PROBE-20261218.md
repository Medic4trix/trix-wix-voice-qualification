# Wix backend connectivity preparation — 2026-12-18

Status: PREPARED; execution in Wix pending.

Resume from Core PR #503: existing Wix modules passed 196 offline tests and the real
Google staging API qualification in local Node. Those results do not qualify Wix runtime.

This admin-only web method performs one anonymous GET to the fixed staging /health URL.
It accepts no destination, credential or payload from the caller; reads no secrets or response
body; changes no Cloud IAM, service, database, page code or publication.
HTTP 401/403 is reported as PRIVATE_ACCESS_BLOCKED, with authenticated=false.
This is only an initial backend HTTP reachability observation, not proof of an authenticated
Wix-to-Google connection, readiness, browser CORS or release eligibility.

Validation here: the function was instantiated with mocked Wix wrappers/fetch; 401/403
were classified as blocked, and 200 as unexpected. Actual Wix permission enforcement and
Wix Fetch behavior remain untested until operator functional testing.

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
