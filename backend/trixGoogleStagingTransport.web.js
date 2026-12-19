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
