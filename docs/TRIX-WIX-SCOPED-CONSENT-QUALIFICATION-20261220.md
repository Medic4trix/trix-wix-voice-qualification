# TRIX Wix scoped consent qualification candidate

Baseline: Wix dc7a30976e932a36929cd6d462e75a8b7b83598c.
Core contract: trix.scoped.consent.read.v1 / trix.scoped.consent.write.v1,
qualified candidate following 3b60c6a75aa03e0b4c47e247a167c1630463f240.
Ordinary consent remains on the existing page/controller and endpoint.

The optional panel requires the explicit boolean
`scopedConsentQualificationEnabled: true` in both the page binding and the
HTTP session bridge. The bridge only permits this setting with the reserved
synthetic origin `https://api.synthetic.invalid`, using an injected local test
transport. No Google backend allowlist, Wix web method, production settings or
existing ordinary-consent activation is changed.

Panel element IDs on the existing page (not installed by this patch):
- Text: txtTrixScopedConsentStatus, txtTrixHealthConsent, txtTrixTransferConsent.
- Checkbox: checkTrixHealthConsent, checkTrixTransferConsent.
- Button: btnTrixScopedConsentRefresh, btnTrixHealthConsent, btnTrixTransferConsent.

Default element configuration must be hidden/collapsed; checkboxes must be
unchecked. The qualification-only view exposes independent actions after
authenticated server read and requires explicit checkbox confirmation for each
action. It displays plain text, validates the scoped notice and server receipt,
and requires matching readback before presenting a transition as confirmed.
No entitlement, balance, ordinary-conversation acceptance or provider invocation
is required to access the scoped authorizations.
A revoked version is not resurrected; no new-version re-consent flow is added.
Logout and session rejection invalidate outstanding results. Unknown results
require a fresh read, not automatic retries.

This candidate is local synthetic preparation, not actual Wix Preview or
hosted/clinical qualification. The approved privacy notice and legal/contractual
gates remain separate. No Wix publication, real collection, provider calls or
clinical egress are authorized.
