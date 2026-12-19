import { Permissions, webMethod } from 'wix-web-module';
import { fetch } from 'wix-fetch';

// Administrative connectivity check only. No credentials or page activation.
const TARGET = 'https://trix-api-staging-szj4l7qc5q-rj.a.run.app/health';

export const probePrivateGoogleStaging = webMethod(
  Permissions.Admin,
  async () => {
    try {
      const response = await fetch(TARGET, {
        method: 'get',
        headers: { 'Cache-Control': 'no-store' }
      });
      if (response.url !== TARGET ||
          !Number.isInteger(response.status) ||
          response.status < 100 || response.status > 599) {
        throw new Error('TRIX_PROBE_RESPONSE_INVALID');
      }
      return {
        schema_version: 'trix.google.backend.probe.v1',
        execution: 'WIX_BACKEND',
        status: [401, 403].includes(response.status)
          ? 'PRIVATE_ACCESS_BLOCKED'
          : 'UNEXPECTED_HTTP_STATUS',
        http_status: response.status,
        authenticated: false
      };
    } catch {
      return {
        schema_version: 'trix.google.backend.probe.v1',
        execution: 'WIX_BACKEND',
        status: 'UNAVAILABLE',
        http_status: null,
        authenticated: false
      };
    }
  }
);
