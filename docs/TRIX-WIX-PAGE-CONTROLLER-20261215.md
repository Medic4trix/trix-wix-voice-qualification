# Conversation page state controller — 2026-12-15

Candidate preparation, not installed in the Wix Editor or published. public/trixPageController.js organizes UI state over an injected bridge exposing login/request/logout/close. No network client, API origin, credentials, storage, money balance or voice connection is embedded. The tested qualification bridge is not relabeled as a production transport.

States: UNCONFIGURED (default), SIGNED_OUT, CONSENT_REQUIRED and READY, plus busy/message/pending flags. Only these presentation fields and in-memory conversation text are emitted to the renderer. CPF, password, bearer and binding identifiers are not emitted. History clears on logout. Render text through plain text properties, not raw HTML.

Login reads the server conversation consent independently of enrollment consent. Explicit checked/reviewed UI input is required for acceptance, which is sent to the server and read back before bootstrap. These UI flags are not legal or backend authority. The adapter must present the exact current notice before setting noticeReviewed. The server remains authoritative for identity, commercial access and consent. A stale consent revision requires re-entry to refresh it; no automatic acceptance retry is performed.

Text is allowed only after a server bootstrap. Unconfirmed sends retain their original IDs/idempotency key and text for an explicit retry; changed text is blocked until the prior send is resolved or the user signs out. Clinical material is not rendered. 401 resets local access; 403 blocks further messages. No automatic network retries.

Remaining work: bind this controller to the existing provisional Velo elements, present the canonical notice, add the message input/history display in the afternoon, and supply the actual configured HTTPS transport after backend homologation. The default must stay unconfigured until that transport is reviewed. Existing payment pages/app links remain in place. No publication, real account login, model call or cloud resource is authorized by offline controller tests.
