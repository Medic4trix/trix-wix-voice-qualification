# Recurring Wix to Google staging authentication — decision proposal

Status: authorized single key created; actual Wix key-based token issuance and private health/readiness probe PASS, according to operator output.

## Verified baseline

Actual Wix backend functional testing returned health 200, readiness 200 and authenticated=true.
Operator reported removal of the temporary test secret and clipboard clearing.
Temporary minting authority was removed. The dedicated service account has one direct
roles/run.invoker binding on trix-api-staging. The service remains private.
No actual page flow or production release is qualified by these probes.

## Missing recurring identity

The successful manual token expires and cannot serve as ongoing authentication.
Google documents WIF for a compatible external workload identity, and service-account keys
as an alternative when WIF is unsuitable. Searches of official Wix and Google documentation
have not established compatible ambient Wix workload credentials in this qualification.
This is an unresolved capability, not a claim that federation is impossible.

## Authorized minimal staging plan

- Identity: trix-wix-staging@aerial-valor-456218-n9.iam.gserviceaccount.com.
- Keep only the existing single-service roles/run.invoker grant; no project role,
  direct SQL permission, Secret Manager permission or API service identity reuse.
- One service-account key was created under Fabio's explicit staging authorization.
- Transfer its credential JSON through process memory/clipboard into the Wix backend
  secret TRIX_GOOGLE_STAGING_CREDENTIALS; never into public code, chat,
  logs, repository, frontend parameters or a downloaded local credential file.
- Use the established Google authentication library in the Wix backend to obtain
  and renew audience-bound ID tokens. No custom cryptographic implementation.
- Validate the credential type, project, account and token endpoint before library use.
- Initially expose only the admin health/readiness probe. No automatic site publication,
  patient access, text activation or production promotion.
- Record key identifier and lifecycle metadata only, never private key material.
- Revoke the key and remove the Wix secret when staging qualification ends or this
  design is replaced. Continued production use requires its own operational decision.
- This replaces hourly operator token copying with automatic short-lived token renewal,
  but introduces a long-lived private credential that requires protection and rotation.

## Alternative

Keep the zero-permanent-key boundary and continue establishing a documented federation
path or another explicitly reviewed architecture. No public gateway is introduced by default.
Scope/time cannot be promised until compatible workload identity is demonstrated.

Sources:
- https://docs.cloud.google.com/run/docs/authenticating/service-to-service
- https://docs.cloud.google.com/iam/docs/workload-identity-federation-with-other-providers
- https://docs.cloud.google.com/iam/docs/best-practices-for-using-workload-identity-federation
- https://dev.wix.com/docs/overview/auth-permissions/identities

## Fabio's authorization

User instruction: "Autorizo a chave restrita para homologação".

This accepts the staging plan above. It is not production authorization, site publication,
a grant of project-wide roles, direct SQL access, or permission to reuse an administrative
user credential. No further confirmation is required for necessary preparation, creation,
secure transfer and staging qualification within this scope.

Next action: install and verify the official google-auth-library package in the existing Wix
Editor before creating the credential. Record the actual installed version and verify backend
import/runtime compatibility. Then prepare a one-key creation/transfer path and an admin-only
renewable-token health/readiness probe. The credential value must not enter this repository.

## Actual Wix qualification result

google-auth-library 11.4.1 was installed; its import/constructor check returned LIBRARY_READY.
Operator created exactly one user-managed key, metadata ID aaa719402f55ab8042062c37c6006284ad2a10c5,
and saved its credential in Wix Secrets Manager. No local credential file or new IAM role was reported.
The short secret name TRIX_GOOGLE_STAGING_CREDENTIALS is used by the successful implementation.

The initial default-library transport failed with ENOTDIR, stat, path tail
cjs/src/node_modules/node-fetch. A documented Gaxios adapter now sends only the library-generated
OAuth JWT grant to https://oauth2.googleapis.com/token using Wix fetch. Signing and token
authentication remain in the established Google library; no custom signing implementation exists.
Mock validation covered the two-round flow, outbound destination/method/grant rejection and
absence of tokens/assertions from results.

Operator returned:
```json
{"status":"PASS","token_source":"GOOGLE_LIBRARY_WITH_WIX_TRANSPORT","independent_client_rounds":"[...]","manual_token_required":false}
```
The successful source returns PASS only after two independently constructed JWT clients and
four HTTP 200 health/readiness calls. The nested array was not expanded in the supplied output.
This proves automatic issuance without manually copying short-lived tokens; it does not by itself
test a cached token expiring and refreshing after an hour.

Next: compose the existing page/controller/session modules with a fixed-route Wix backend
transport for administrative staging preview. Keep Google credentials and Google ID tokens
exclusively in backend code; retain canonical TRIX human authentication, consent and funds controls.
Do not publish or claim production readiness. No actual page flow is qualified yet.
The staging key remains active and governed by the existing end-of-qualification revocation plan.
