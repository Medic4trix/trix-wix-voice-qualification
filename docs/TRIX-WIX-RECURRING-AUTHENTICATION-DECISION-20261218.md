# Recurring Wix to Google staging authentication — decision proposal

Status: PROPOSED; no persistent credential created.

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

## Concrete minimal staging proposal, awaiting Fabio's decision

- Identity: trix-wix-staging@aerial-valor-456218-n9.iam.gserviceaccount.com.
- Keep only the existing single-service roles/run.invoker grant; no project role,
  direct SQL permission, Secret Manager permission or API service identity reuse.
- Create one service-account key only if this proposal is accepted.
- Transfer its credential JSON through process memory/clipboard into the Wix backend
  secret TRIX_GOOGLE_STAGING_INVOKER_CREDENTIALS_JSON; never into public code, chat,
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
