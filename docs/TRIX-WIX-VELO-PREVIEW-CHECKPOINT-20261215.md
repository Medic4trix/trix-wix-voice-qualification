# Wix Preview checkpoint — 2026-12-15

Fabio Gomes supplied 8/8 local Node test passes at 4cb994bd8e2218faf1d67370bf2c54626cdc202d, 0 failures/skips, 184.0692 ms. This replaces the six-case evidence for the corrected binding (six original plus two selection-object cases, not fourteen distinct cases).

Actual Wix Preview initially reported missing createBridge/randomId arguments in page code, then runtime element.hide is not a function. The page now supplies the unconfigured arguments explicitly; the binding accepts only selections with matching element IDs, ignores missing optional elements and reports unsupported operations with their ID.

Operator screenshot after installation shows TRIX_INIT_STARTED and TRIX_INIT_OK, disabled Entrar, hidden Enviar/Encerramento controls and the preparation message. This verifies initialization and observed unconfigured presentation only, not login, canonical consent, actual transport or full Wix behavior. The old embedded Realtime HTML widget remains separate and visible; do not invoke or publish it as part of this qualification.

The diagnostic page bootstrap is preserved in velo/conversation-page.js. Before pause, save the Wix Editor draft without publishing. Git backups preserve code/recipes/evidence; they are not a full export of Wix design or an automatic backup of unexported draft content.

Remaining: canonical notice presentation, withdrawal UI, actual HTTPS transport, balance/permission linkage, final visual design, live model/voice/OTP qualification, deployment and production gates. No production authorization.
