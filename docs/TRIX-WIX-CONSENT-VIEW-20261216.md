# Consent panel candidate — 2026-12-16

createTrixConsentView receives the canonical prepareNotice parser through page injection. It displays title and notice using plain text properties. Presentation readiness requires successful rendering and serverCollectionEnabled; rendering cannot activate canonical flags. The panel is initialized with await reset(). Missing or unsupported required elements produce an ID-specific error.

Elements: txtTrixConsentTitle, txtTrixConsentNotice, txtTrixWithdrawPrompt, btnTrixConfirmWithdraw, btnTrixCancelWithdraw. confirmConsentWithdrawal resolves true only on explicit confirmation; cancellation/reset resolves false, duplicate opens are rejected and late clicks after reset do not restore confirmation. Visibility transitions are serialized for asynchronous Wix methods.

User-reported Windows notebook run at 3174a91a395380f64f747ae8689fa4b83a3ab113: node --test tests/trix-wix-consent-view.test.mjs tests/trix-wix-consent-notice.test.mjs. Result: 20 passed, 0 failed, 0 skipped, duration 319.8587 ms. Final worktree clean; zero external calls and real consent records; Wix site unchanged.

Evidence is local with simulated elements, separate from CI or Wix Preview. Pending: installation of elements, connecting authenticated server notice responses and logout/reset lifecycle to this view, end-to-end verification with the existing controller/binding and local backend, and session re-entry lifecycle. No canonical UI/runtime gate activation or production authorization.
