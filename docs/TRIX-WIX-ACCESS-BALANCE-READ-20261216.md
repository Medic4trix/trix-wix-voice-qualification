# Authenticated access and balance display candidate — 2026-12-16

Synthetic identity bridge readAccess() uses its existing private token for fixed GET /v1/independent/access, accepts no caller account scope and invalidates the token on 401. Page controller refreshAccess validates schema, BASIC/PREMIUM consistency, BRL status and exact canonical eight-decimal strings; missing balance stays null. Read values are frozen display-only state. No automatic queries, provider calls, grants or new READY transition.

Optional existing-button mapping: btnTrixAccess (Situação do Acesso), btnTrixBalance (Saldo). Output elements: txtTrixAccess and txtTrixBalance. Both delegate the same authenticated read. Missing elements remain optional; disabled/unconfigured page cannot query. The binding renders plain text, trims only insignificant trailing fractional zeros while keeping at least cents, and never rounds genuine eight-place balances. This preparation changes no Wix editor or visual design.

Network/schema failure clears the readout to unavailable without displaying zero or granting/withdrawing unrelated consent. 401 clears local authentication, pending display work, history and notice. Logout suppresses stale read responses. A positive balance cannot bypass consent, bootstrap/session, entitlement, financial admission or provider gates.

Qualification candidate: tests/trix-wix-access-balance-read.test.mjs plus existing controller/binding/identity regression. Actual local backend contract is Core PR #488. Backend end-to-end query verification and editor installation remain pending. Supplier consolidation and isolated OpenAI normalization remain deferred. No cloud or production activation.
