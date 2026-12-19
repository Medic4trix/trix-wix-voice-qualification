import { Permissions, webMethod } from 'wix-web-module';
import { fetch } from 'wix-fetch';
import { secrets } from 'wix-secrets-backend.v2';
import { elevate } from 'wix-auth';

const ORIGIN = 'https://trix-api-staging-szj4l7qc5q-rj.a.run.app';
const SECRET_NAME = 'TRIX_GOOGLE_STAGING_PROBE_TOKEN';
const readSecret = elevate(secrets.getSecretValue);

export const probeAuthenticatedGoogleStaging = webMethod(
  Permissions.Admin,
  async () => {
    let token;
    try {
      const stored = await readSecret(SECRET_NAME);
      token = typeof stored === 'string' ? stored : stored?.value;
      if (typeof token === 'string') token = token.trim();
    } catch {
      return { status: 'TOKEN_NOT_CONFIGURED', authenticated: false };
    }

    if (typeof token !== 'string' ||
        !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)) {
      return { status: 'TOKEN_INVALID_FORMAT', authenticated: false };
    }

    const readStatus = async (path) => {
      const url = ORIGIN + path;
      const response = await fetch(url, {
        method: 'get',
        redirect: 'error',
        headers: {
          'Cache-Control': 'no-store',
          'X-Serverless-Authorization': 'Bearer ' + token
        }
      });
      if (response.url !== url ||
          !Number.isInteger(response.status) ||
          response.status < 100 || response.status > 599) {
        throw new Error('TRIX_PROBE_RESPONSE_INVALID');
      }
      return response.status;
    };

    try {
      const health = await readStatus('/health');
      if (health !== 200) {
        return {
          status: 'GOOGLE_ACCESS_NOT_CONFIRMED',
          health_http: health,
          ready_http: null,
          authenticated: false
        };
      }
      const ready = await readStatus('/ready');
      return {
        status: ready === 200 ? 'PASS' : 'READINESS_NOT_CONFIRMED',
        health_http: health,
        ready_http: ready,
        authenticated: true
      };
    } catch {
      return { status: 'UNAVAILABLE', authenticated: false };
    } finally {
      token = null;
    }
  }
);
