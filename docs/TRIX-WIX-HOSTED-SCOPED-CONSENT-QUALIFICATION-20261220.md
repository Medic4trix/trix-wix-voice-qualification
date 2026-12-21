# TRIX Wix administrative hosted scoped consent qualification candidate

Baseline: d304e264aea7fd79e96482741cdcaa3ee70281a1.
Core hosted candidate: 101 directed offline tests reported PASS by Fabio.
Private staging schema: 0136_uc01, four validated constraints, two
ordinary history rows retained; no new scoped rows.

The original administrative web method and original page snapshot are
unchanged in behavior. A separate admin-only qualification web method
uses the existing private Google credential and fixed staging origin,
with an independent disabled-by-default transport opt-in. Only GET/POST
for the exact health-memory and international-transfer scopes are added.
Requests and qualification-only receipts are validated, errors are
sanitized, and no Google credential is returned to the browser.
Bootstrap/text/OTP are not forwarded. Neither Members Wix nor a new
identity or credential is introduced.

The additional page source is a candidate derived from the existing
administrative Preview page; it is NOT an installed page or a claim
that the live editor source is identical. Before editor installation,
reconcile its actual source to preserve any later voice/UI changes.
Use the existing page and the scoped element IDs documented in
TRIX-WIX-SCOPED-CONSENT-QUALIFICATION-20261220.md, hidden/collapsed and
unchecked by default. In Site mode the candidate remains unconfigured.
Permissions.Admin remains the actual authorization boundary; Preview
mode is only a UI gate.

No hosted request, build, secret read, deployment, editor modification,
public visitor admission, clinical processing, international transfer
or publication is authorized by this candidate. Actual admin Preview
with the new private runtime remains to be demonstrated. No claim of
production readiness or formal GAP-003 closure.
