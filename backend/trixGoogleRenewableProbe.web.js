import { Permissions, webMethod } from 'wix-web-module';
import { fetch } from 'wix-fetch';
import { secrets } from 'wix-secrets-backend.v2';
import { elevate } from 'wix-auth';
import { JWT } from 'google-auth-library';

const PROJECT = 'aerial-valor-456218-n9';
const ACCOUNT = 'trix-wix-staging@aerial-valor-456218-n9.iam.gserviceaccount.com';
const KEY_ID = 'aaa719402f55ab8042062c37c6006284ad2a10c5';
const ORIGIN = 'https://trix-api-staging-szj4l7qc5q-rj.a.run.app';
const readSecret = elevate(secrets.getSecretValue);

export const probeRenewableGoogleStaging = webMethod(
  Permissions.Admin,
  async () => {
    let stage = 'READ_SECRET';
    try {
      const stored = await readSecret('TRIX_GOOGLE_STAGING_CREDENTIALS');
      const raw = typeof stored === 'string' ? stored : stored?.value;
      if (typeof raw !== 'string') return { status: 'CREDENTIAL_NOT_CONFIGURED' };

      stage = 'VALIDATE_CREDENTIAL';
      const credential = JSON.parse(raw);
      if (
        credential.type !== 'service_account' ||
        credential.project_id !== PROJECT ||
        credential.client_email !== ACCOUNT ||
        credential.private_key_id !== KEY_ID ||
        credential.token_uri !== 'https://oauth2.googleapis.com/token' ||
        typeof credential.private_key !== 'string' ||
        !credential.private_key.startsWith('-----BEGIN PRIVATE KEY-----')
      ) return { status: 'CREDENTIAL_SCOPE_REJECTED' };

      const rounds = [];
      for (let round = 1; round <= 2; round++) {
        stage = 'CREATE_JWT_CLIENT_' + round;
        const client = new JWT({
          email: ACCOUNT,
          key: credential.private_key,
          keyId: KEY_ID
        });

        stage = 'FETCH_ID_TOKEN_' + round;
        const token = await client.fetchIdToken(ORIGIN);
        if (
          typeof token !== 'string' ||
          !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)
        ) return { status: 'GOOGLE_TOKEN_NOT_CONFIRMED', stage };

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
          if (response.url !== url || !Number.isInteger(response.status)) {
            return { status: 'RESPONSE_NOT_CONFIRMED', stage };
          }
          if (response.status !== 200) {
            return { status: 'HTTP_NOT_CONFIRMED', stage, http_status: response.status };
          }
          statuses.push(response.status);
        }
        rounds.push({ round, health_http: statuses[0], ready_http: statuses[1] });
      }

      return {
        status: 'PASS',
        token_source: 'GOOGLE_AUTH_LIBRARY_JWT',
        independent_client_rounds: rounds,
        manual_token_required: false
      };
    } catch (error) {
      const allowedOAuth = [
        'invalid_grant', 'invalid_client', 'invalid_scope',
        'unauthorized_client', 'invalid_request'
      ];
      const oauth = error?.response?.data?.error;
      const code = typeof error?.code === 'string' &&
        /^[A-Z0-9_]{1,64}$/.test(error.code) ? error.code : null;
      const http = error?.response?.status;
      const message = typeof error?.message === 'string' ? error.message : '';
      let diagnostic = 'UNCLASSIFIED';
      if (/not a function|not a constructor/i.test(message)) diagnostic = 'LIBRARY_API_UNAVAILABLE';
      else if (/crypto|sign|private key|PEM|decoder|openssl/i.test(message)) diagnostic = 'KEY_OR_CRYPTO_RUNTIME';
      else if (/fetch|network|DNS|ECONN|ENOTFOUND|timeout/i.test(message)) diagnostic = 'NETWORK_REQUEST';

      return {
        status: 'BLOCKED',
        stage,
        diagnostic,
        error_code: code,
        google_http: Number.isInteger(http) ? http : null,
        oauth_error: allowedOAuth.includes(oauth) ? oauth : null
      };
    }
  }
);

export const diagnoseGoogleTokenRuntime = webMethod(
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
        credential.token_uri !== 'https://oauth2.googleapis.com/token' ||
        typeof credential.private_key !== 'string' ||
        !credential.private_key.startsWith('-----BEGIN PRIVATE KEY-----')
      ) return { status: 'CREDENTIAL_SCOPE_REJECTED' };

      stage = 'FETCH_ID_TOKEN';
      const client = new JWT({
        email: ACCOUNT,
        key: credential.private_key,
        keyId: KEY_ID
      });
      await client.fetchIdToken(ORIGIN);
      return { status: 'TOKEN_REQUEST_COMPLETED', token_returned: false };
    } catch (error) {
      const chain = [error, error?.cause, error?.cause?.cause];
      const fsError = chain.find(item => typeof item?.path === 'string');
      const codeError = chain.find(item => typeof item?.code === 'string');
      const path = fsError?.path;
      const safePath = typeof path === 'string' &&
        /^[A-Za-z0-9_@./\\:-]{1,500}$/.test(path)
          ? path.split(/[\\/]/).slice(-4).join('/')
          : null;
      const syscall = fsError?.syscall;
      const code = codeError?.code;

      return {
        status: 'DIAGNOSTIC',
        stage,
        error_code: typeof code === 'string' &&
          /^[A-Z0-9_]{1,64}$/.test(code) ? code : null,
        filesystem_operation: typeof syscall === 'string' &&
          /^[A-Za-z_]{1,40}$/.test(syscall) ? syscall : null,
        filesystem_path_tail: safePath,
        token_returned: false
      };
    }
  }
);
