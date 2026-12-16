# Withdrawal button binding — 2026-12-16

Optional element: btnTrixWithdrawConsent. The view labels it Retirar consentimento, hides it before login and enables it for a ready session. An injected confirmConsentWithdrawal callback must return exactly true; its default returns false. No real confirmation dialog is installed by this change. Missing optional elements remain supported.

A single outstanding confirmation is allowed. Logout or another rendered state while confirmation is pending invalidates that confirmation. The controller then owns immediate send blocking, WITHDRAW revision handling and independent readback. An unconfirmed server result stays blocked and is never displayed as successful withdrawal.

User-reported Windows notebook qualification at fedef9b5149269a0ff2c9e5ba6fe8d7564221643: node --test tests/trix-wix-velo-page-binding.test.mjs tests/trix-wix-consent-withdrawal.test.mjs. Node portable v24.24.0. Result: 20 passed, 0 failed, 0 skipped, duration 430.5839 ms. Final worktree clean. Simulated transport; zero real backend/OpenAI calls. Wix site unchanged.

Pending: actual confirmation UI installation, canonical notice presentation binding, local backend end-to-end qualification and re-entry/session lifecycle. Canonical collection/runtime activation flags remain unchanged. This evidence does not authorize production or imply deployed Wix functionality. CI evidence is separate from this local result.
