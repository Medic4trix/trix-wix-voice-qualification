import { Permissions, webMethod } from 'wix-web-module';
import { fetch } from 'wix-fetch';
import { getGoogleStagingBearer } from 'backend/trixGoogleStagingAuth';
import { createGoogleStagingTransport } from 'backend/trixGoogleStagingTransportCore';

const transport = createGoogleStagingTransport({
 getGoogleBearer: getGoogleStagingBearer,
 fetchImpl: fetch
});

// Staging preview by the site administrator only. No web-method caching enabled.
export const dispatchGoogleStaging = webMethod(
 Permissions.Admin,
 async request => transport(request)
);


// Separate, admin-only qualification entry; unchanged original wrapper above.
const scopedQualificationTransport = createGoogleStagingTransport({
 getGoogleBearer: getGoogleStagingBearer,
 fetchImpl: fetch,
 hostedScopedConsentQualificationEnabled: true
});
export const dispatchGoogleScopedConsentStaging = webMethod(
 Permissions.Admin,
 async request => scopedQualificationTransport(request)
);
