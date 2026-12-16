# Periodic access verification candidate — 2026-12-16

The synthetic identity bridge adds checkSession(), using its private closure token for the existing GET authentication/session route. It returns only authenticated state, invalidates token on 401 and rejects late responses after logout/generation changes. Other server/network failures are not authentication success.

The page controller adds checkAccess(), with at most one concurrent check while READY/CONSENT_REQUIRED. Rejection or unavailable verification invalidates pending page responses, clears local history/binding/notice and requires new manual login. It does not claim server revocation on network failure or automatically retry login. A late check cannot restore access after logout.

createTrixAccessMonitor uses injected schedule/cancel, defaults to 15 seconds, serializes checks and exposes start/stop. Nothing schedules automatically; no page installation or binding activation is included yet. Inactive/signed-out controller checks make no server calls. No password or token storage, provider calls or canonical activation changes.

Limits: browser timers can be delayed; detection is not instantaneous. Backend request authentication remains authoritative before detection. A stopped monitor does not cancel already-admitted work. Distinct tabs sharing a bearer are not distinguished by this token check; that coordination is still pending. Actual backend verification of the new bridge method and final Wix installation remain pending. Existing application configured:false is preserved.
