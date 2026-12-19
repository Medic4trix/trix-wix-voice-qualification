# Existing Wix voice component — read-only review — 2026-12-19

Status: INITIAL SOURCE REVIEW; actual HTML and complete wiring still pending.
No provider call, microphone action, code replacement, secret change or publication performed.

## Actual editor evidence received

Fabio supplied the current backend/trixRealtime.web.js and a Properties & Events screenshot.
The visible voice widget is an HtmlComponent with element ID html1.
The unmodified supplied backend source is preserved in
evidence/voice-editor-snapshot-20261219/trixRealtime.web.js. It contains the secret name
OPENAI_API_KEY, not its value.

## Findings established from source

- createRealtimeClientSecret and testRealtimeBackend require Permissions.SiteMember.
  This is a Wix site-member check; the functions do not consume or validate the canonical
  TRIX human bearer used in the qualified Google staging page.
- Both functions read the existing OpenAI secret in the backend and make an actual POST
  to the OpenAI realtime/client_secrets endpoint. The test-named method is not offline.
- The first function returns the response value as clientSecret and its expiry.
  A temporary client credential returned to a client is not, by itself, proof of a flaw;
  the missing TRIX admission checks are the relevant architectural gap here.
- Neither function reads canonical TRIX consent, creates/validates the canonical conversation
  binding, checks or reserves canonical economic funds, or records usage through the
  already qualified Core path.
- The source requests model gpt-realtime-2.1-mini and an expires_after value of 600 seconds.
  These are source configuration observations, not a claim of current model availability,
  endpoint acceptance, pricing or a successful real session.
- The source uses raw exception.message logging in two handlers; no runtime exposure is
  asserted from that fact alone.

The current installed page source supplied by the operator and versioned in
velo/conversation-page-google-staging.js imports the canonical page transport and has
no html1.onMessage handler or import of these realtime web methods. It therefore does not
establish a connection between the HTML voice widget and the qualified page controller.
Other site/master-page wiring and the HTML's own behavior have not been inspected.

## Boundary

The administrative login/session/consent/funds/logout closeout remains PASS.
It does not qualify this direct Wix-to-OpenAI voice path.
TRIX independent login does not establish Wix membership by inference.
Do not change the module permission to Anyone merely to make voice work.
Do not infer that the visible voice button is active or safe from its appearance.
No claim of public unauthenticated provider access, real billing, or actual audio transmission
is made without runtime/source evidence.

## Next source required

Obtain the complete HTML configured in the existing html1 component, without any credential
values. Review postMessage directions/origin checks, microphone lifecycle, token requests,
provider connection, interruption and actual links to the page/backend before proposing a change.
Preserve the existing component and OPENAI_API_KEY during this read-only inventory.


## Actual HTML supplied and source review completed

Fabio supplied the complete current html1 HTML on 2026-12-19 and clarified that it
was a microphone test widget. Visual design is deliberately deferred until the
functional integration is complete. No request to generate a visual mockup yet.

The supplied widget requests getUserMedia before requesting a client secret.
It sends TRIX_REALTIME_REQUEST_CLIENT_SECRET to window.parent using wildcard
targetOrigin. Its message listener accepts TRIX_REALTIME_CLIENT_SECRET without
checking event.source, event.origin or a pending request correlation identifier.
There is no credential wait timeout, cancellation generation, or guard against
a delayed response after cancellation. Stop is only shown after channel open.
cleanup closes the channel/peer and stops the current stream, but leaves the
created audio element and its srcObject; connection/channel failure handlers do
not consistently call cleanup. A successful channel open immediately sends
response.create. This is source analysis, not an observed provider session.

The installed page source was independently fetched again from the working
branch: it has no html1.onMessage receiver and no realtime backend import.
Other site/master-page wiring remains outside this inspection.

## Existing Core and lifecycle artifacts checked

Core main 491694a16ec8b0ca7563fe0e6ce013be7794e00c:
- apps/api/independent_application.py explicitly excludes audio from its factory.
  There is no admitted voice route in that composition.
- config/model-gateway/trix-v1-realtime-mini-voice-prep.json records voice selection,
  with provider-session/audio-egress authority false and transport unqualified.
- packages/model_gateway/voice_bridge_synthetic_001.py requires canonical binding,
  consent, cost bounds and approved-text binding; it is synthetic-only.
- packages/runtime/native_voice_synthetic_integration_001.py delegates to existing
  text admission and only prepares a synthetic spoken response from freshly
  approved NONCLINICAL text. It neither generates audio nor authorizes a provider.
  Historical Native names do not authorize restoring the abandoned Native app,
  Cognito or Wix Members as TRIX identity.
- Text-only commercial valuation does not qualify Realtime/audio billing.

Wix repository historical v004-c9.html already contains local cancellation,
late microphone release, pagehide/background handling and resource release
checks. Reuse the relevant lifecycle work after reviewing its test provenance;
do not create another independent microphone qualification project. Local
browser capture and RMS detection are not evidence of hosted provider admission.

## Concrete implementation boundary

Do not attach the old direct client-secret method to the qualified page as the
final integration. Frontend consent/saldo flags are not server authorization.
The production-shaped voice path still needs authoritative TRIX identity,
canonical consent, conversation binding, economic reservation/usage provenance,
revocation/termination and approved spoken-content enforcement. Browser cleanup
must not be reported as provider cancellation or financial settlement.

Next: locate the existing checkout and Node runtime on notebook C/E using a
read-only inventory, then reuse the versioned lifecycle work and qualify its
integration offline before editing the actual Wix page. Execution tools in this
agent session currently fail before process launch because the Windows sandbox
backend is unavailable. No local test execution is claimed for this review.

No new key, password reset, migration, cloud change, provider call, microphone
activation, publication or live voice authority was performed by this review.
