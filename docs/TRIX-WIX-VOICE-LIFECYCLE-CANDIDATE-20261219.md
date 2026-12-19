# Voice lifecycle candidate — 2026-12-19

Status: OFFLINE CANDIDATE; NO LIVE ADAPTER; NOT INSTALLED IN WIX.

## Completed

Fabio's C/E notebook ran the isolated baseline at 7a08360: Node v24.24.0,
224 passed, 0 failed, 0 skipped/cancelled. Worktree:
C:\TRIX-WIX-GOOGLE-VOICE-20261219. The operator log is Texto colado(5).txt.

public/trixVoiceLifecycle.js adds local resource orchestration. The existing
v004-c9.html and its established tests remain unchanged. Its proven generation
invalidation and release-before-restart principles are retained; its local RMS
detector and local two-peer demo are not copied into the hosted voice path.

21 new behavioral cases passed in an isolated V8 functions harness. The harness
used a synthetic AbortController and fake adapters, streams, tracks and transport.
Fabio then ran the exact new file on Node v24.24.0 at 745b7c9: 21/21 passed,
0 failed/skipped/cancelled, duration 393.5078ms. Browser execution remains pending.
The 224 baseline and 21 new cases are separate runs, not one 245-case integrated run.

## Local contract and required future composition

The module itself cannot authenticate a user, grant consent, reserve money,
create a provider credential or approve speech. The injected authorize callback
must call authoritative server admission; allowed/handle is a local adapter
contract, not a new HTTP schema, signed authorization or UI security boundary.
The callback must not open provider/media resources. Any server reservation or
admission created by that callback requires separately qualified revocation,
expiry and reconciliation, including late/cancelled requests.

connect must revalidate server admission at the provider boundary and install
the actual local transport. No implementation is supplied yet. It must report
terminal peer/channel/track/playback failures through onTerminated, release
peer/channel/audio DOM resources on close, and acknowledge closed:true only
after verified LOCAL closure. This does not confirm provider cancellation,
billing cessation, economic settlement or fund release.

The module:
- requires an explicit start and serializes starts;
- waits for the admission adapter before microphone acquisition;
- invalidates startup on cancellation or its deadline;
- stops known microphone tracks immediately on local cancellation;
- releases late microphone/transport results rather than using them;
- prevents old-generation callbacks from affecting a new run;
- shares concurrent cleanup and blocks restart on unconfirmed local cleanup;
- permits explicit cleanup retry;
- supports logout, consent withdrawal, unconfirmed session, pagehide and
  background stop reasons when connected by the page composition;
- keeps resources and opaque admission handles out of rendered state;
- never retries or resumes a provider automatically.

Pending non-cancellable acquisition/connection promises hold STOPPING until
they settle and late resources are handled. The deadline invalidates the attempt,
but does not pretend to cancel a browser permission prompt or unresolved external
operation. No new start is admitted during that interval. Repeated stop cannot
claim cleanup completion while startup is unresolved.

## Remaining minimum work

1. DONE: the 21 added cases passed on the notebook Node. The 224-case baseline
   previously passed separately; no need to repeat it for this isolated module.
2. Complete the authoritative server voice admission and governed usage path,
   reusing canonical identity/consent/conversation/economic contracts. Check for
   existing unmerged implementations before adding a new route.
3. Enforce freshly approved spoken output through the provider transport. The
   old direct response.create path does not provide that enforcement.
4. Compose this lifecycle with the actual html1 and page controller, including
   context invalidation and origin/source/correlation checks; no client flag
   substitutes for server admission.
5. Run integration regression and then browser qualification before separately
   admitting any live provider test.
6. Only after functional completion prepare the requested visual suggestion.

No secret/key changes, password reset, migrations, model requests, microphone
activation, Wix publication or Google configuration change were performed.

Core candidate follow-up: Medic4trix/trix-v1 branch
trix-v1-google-wix-voice-20261219 reuses the shared synthetic voice checks with
independent TRIX text admission. Its Python tests are prepared, not yet executed.
This is not live provider admission or economic authorization.
