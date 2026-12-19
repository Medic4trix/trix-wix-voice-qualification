import { Permissions, webMethod } from 'wix-web-module';
import { fetch } from 'wix-fetch';
import { secrets } from 'wix-secrets-backend.v2';
import { elevate } from 'wix-auth';
import { JWT } from 'google-auth-library';

const PROJECT = 'aerial-valor-456218-n9';
const ACCOUNT = 'trix-wix-staging@aerial-valor-456218-n9.iam.gserviceaccount.com';
const KEY_ID = 'aaa719402f55ab8042062c37c6006284ad2a10c5';
const ORIGIN = 'https://trix-api-staging-szj4l7qc5q-rj.a.run.app';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const readSecret = elevate(secrets.getSecretValue);

async function wixTokenAdapter(options) {
  if (String(options.url) !== TOKEN_URL ||
      String(options.method).toUpperCase() !== 'POST') {
    throw new Error('TOKEN_DESTINATION_REJECTED');
  }

  const source = options.data ?? options.body;
  const form = new URLSearchParams(source);
  const names = [...form.keys()];
  if (names.length !== 2 ||
      !names.includes('grant_type') || !names.includes('assertion') ||
      form.get('grant_type') !== 'urn:ietf:params:oauth:grant-type:jwt-bearer' ||
      !form.get('assertion')) {
    throw new Error('TOKEN_REQUEST_REJECTED');
  }

  const response = await fetch(TOKEN_URL, {
    method: 'post',
    redirect: 'error',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form.toString()
  });

  if (response.url !== TOKEN_URL || !Number.isInteger(response.status)) {
    throw new Error('TOKEN_RESPONSE_REJECTED');
  }

  const data = await response.json();
  return {
    data,
    status: response.status,
    statusText: '',
    headers: new Headers({ 'content-type': 'application/json' }),
    config: options
  };
}

export const probeRenewableGoogleStaging = webMethod(
  Permissions.Admin,
  async () => {
    let stage = 'READ_SECRET';
    try {
      const stored = await readSecret('TRIX_GOOGLE_STAGING_CREDENTIALS');
      const raw = typeof stored === 'string' ? stored : stored?.value;
      const credential = JSON.parse(raw);
      if (
        credential.type !== 'service_account' ||
        credential.project_id !== PROJECT ||
        credential.client_email !== ACCOUNT ||
        credential.private_key_id !== KEY_ID ||
        credential.token_uri !== TOKEN_URL ||
        typeof credential.private_key !== 'string' ||
        !credential.private_key.startsWith('-----BEGIN PRIVATE KEY-----')
      ) return { status: 'CREDENTIAL_SCOPE_REJECTED' };

      const rounds = [];
      for (let round = 1; round <= 2; round++) {
        stage = 'CREATE_CLIENT_' + round;
        const client = new JWT({
          email: ACCOUNT,
          key: credential.private_key,
          keyId: KEY_ID
        });
        client.transporter.defaults.adapter = wixTokenAdapter;
        client.transporter.defaults.retry = false;

        stage = 'FETCH_ID_TOKEN_' + round;
        const token = await client.fetchIdToken(ORIGIN);
        if (typeof token !== 'string' ||
            !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)) {
          return { status: 'GOOGLE_TOKEN_NOT_CONFIRMED', stage };
        }

        const statuses = [];
        for (const path of ['/health', '/ready']) {
          stage = 'HTTP_ROUND_' + round + path;
          const url = ORIGIN + path;
          const response = await fetch(url, {
            method: 'get',
            redirect: 'error',
            headers: {
              'Cache-Control': 'no-store',
              'X-Serverless-Authorization': 'Bearer ' + token
            }
          });
          if (response.url !== url || response.status !== 200) {
            return {
              status: 'HTTP_NOT_CONFIRMED',
              stage,
              http_status: Number.isInteger(response.status) ? response.status : null
            };
          }
          statuses.push(response.status);
        }
        rounds.push({ round, health_http: statuses[0], ready_http: statuses[1] });
      }

      return {
        status: 'PASS',
        token_source: 'GOOGLE_LIBRARY_WITH_WIX_TRANSPORT',
        independent_client_rounds: rounds,
        manual_token_required: false
      };
    } catch (error) {
      const code = error?.code;
      const http = error?.response?.status;
      const oauth = error?.response?.data?.error;
      return {
        status: 'BLOCKED',
        stage,
        error_code: typeof code === 'string' &&
          /^[A-Z0-9_]{1,64}$/.test(code) ? code : null,
        google_http: Number.isInteger(http) ? http : null,
        oauth_error: [
          'invalid_grant', 'invalid_client', 'invalid_scope',
          'unauthorized_client', 'invalid_request'
        ].includes(oauth) ? oauth : null
      };
    }
  }
);
