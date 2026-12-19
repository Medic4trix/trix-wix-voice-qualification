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
