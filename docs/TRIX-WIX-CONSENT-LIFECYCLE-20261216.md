# Consent view lifecycle — 2026-12-16

The optional consentView binding supplies authenticated consent read bodies to view.present before login or acceptance advances to a ready session. Invalid material rejects advancement. Readiness is derived from the view, including the canonical UI collection flag. Withdrawal confirmation uses the same view; controller resets invoke view.reset to clear notice and cancel outstanding confirmation. Existing callers without the view retain prior behavior; production configuration remains disabled.

Initialization contract: create the consent view with the canonical prepareTrixConsentNotice parser, await view.reset(), then supply consentView to bindTrixPage. This change does not install page elements or publish Wix code. No legal notice text or canonical activation flags are changed.

User-reported Windows notebook qualification at 7ab70d75ca78127c511ac0d24220a8d2064f39c7: node --test tests/trix-wix-consent-lifecycle.test.mjs tests/trix-wix-page-controller.test.mjs tests/trix-wix-velo-page-binding.test.mjs tests/trix-wix-consent-withdrawal.test.mjs. 38 passed, 0 failed, 0 skipped; duration 655.2508 ms. Final worktree clean. Transport simulated; zero real backend/OpenAI calls; Wix site unchanged.

Six composed scenarios cover blocked canonical UI, explicitly enabled synthetic acceptance, malformed accepted notice rejection, logout clearing, confirmed withdrawal with readback, and logout cancellation of pending confirmation. Existing controller/binding/withdrawal regression contributes 32 cases.

Pending: installation and actual Wix Preview, authenticated backend-local end-to-end qualification using these updated view components, session resume/re-entry lifecycle and operational infrastructure. The broader launch gates remain unchanged. This is local synthetic evidence, not CI or production qualification.
