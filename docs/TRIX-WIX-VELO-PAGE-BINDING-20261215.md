# Velo page binding candidate — 2026-12-15

Not installed or published. The public/trixPageBinding.js module receives the existing controller factory; it adds no HTTP client, backend secret or balance authority. velo/conversation-page.js uses Wix public-module import syntax and remains configured:false. Keep that setting until a reviewed HTTPS bridge is supplied. Do not pass the synthetic bridge as an operational transport.

Required editable elements: inputTrixCpf and inputTrixPassword (single-line TextInput), txtTrixStatus (Text), btnTrixLogin (Button). Optional prepared IDs: btnTrixCadastro, btnTrixLogout, btnTrixVoice, btnTrixSend, btnTrixEnd, btnTrixConsent, checkTrixConsent (single Checkbox), inputTrixMessage, txtTrixConversation (plain Text), txtTrixAccess, txtTrixBalance. Missing message input/history keeps sending disabled. Existing plans/signup navigation links are not rewritten; do not assign editor links to buttons handled by this module.

Login fields appear only before entry; consent controls appear when required; message controls appear after the server bootstrap. Voice stays disabled. End means close the local view and request authentication logout; it does not delete retained data or end a separate voice session. The balance label explicitly says it has not been consulted; no fictitious balance is shown.

Acceptance additionally requires isCurrentNoticePresented()===true from the eventual canonical-notice presentation binding. Its default is false. Marking a checkbox alone never submits acceptance. Do not replace this callback with a constant true. The canonical notice presenter, a UI to withdraw consent, actual HTTPS transport and real Wix runtime verification remain pending. The existing server withdrawal endpoint is unchanged.

Installation after review: create Public files trixPageController.js and trixPageBinding.js, paste their complete reviewed contents, then replace only the conversation page code with velo/conversation-page.js. Preserve the prior prototype code separately and do not publish. Tests use fake Wix elements and a simulated bridge, not the Wix runtime. Field and layout behavior must be checked in Preview.

Official references reviewed: https://dev.wix.com/docs/develop-websites/articles/workspace-tools/velo-workspace/wix-ide/wix-studio-about-the-wix-ide and https://dev.wix.com/docs/develop-websites/articles/coding-with-velo/overview/where-do-i-put-my-code . Public imports must use the public/name form rather than relative imports in Velo.
