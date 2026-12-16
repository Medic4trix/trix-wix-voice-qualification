# Consent withdrawal controller candidate — 2026-12-16

withdrawConsent({confirmed:true}) requests the existing consentWrite WITHDRAW transition with the server revision learned at login. It immediately invalidates pending display work, blocks further sends and requires a matching WITHDRAWN write response and independent consentRead with the same revision and active:false before displaying confirmation. A failed write/read remains blocked and is explicitly unconfirmed; no automatic retry or acceptance occurs.

Withdrawal may interrupt an in-flight text request locally; it does not cancel or undo processing already admitted by the server. The canonical backend owns the actual consent transition and admission ordering. Late text responses are not rendered after the request for withdrawal. Logout still clears the local session/history and suppresses late withdrawal updates.

This change adds no network transport or Wix button handler and does not activate canonical UI/runtime flags. Confirmation UI, the dedicated withdrawal button and live backend verification remain pending. Withdrawal is not data deletion or logout. Re-entry/new acceptance and resuming an existing server conversation session require the separate lifecycle integration; the new terminal consent states do not silently resume or create another session.
