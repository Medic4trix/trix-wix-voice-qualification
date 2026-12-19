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

export async function getGoogleStagingBearer() {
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
  ) throw new Error('TRIX_STAGING_CREDENTIAL_SCOPE_REJECTED');

  const client = new JWT({
    email: ACCOUNT,
    key: credential.private_key,
    keyId: KEY_ID
  });
  client.transporter.defaults.adapter = wixTokenAdapter;
  client.transporter.defaults.retry = false;
  const token = await client.fetchIdToken(ORIGIN);
  if (typeof token !== 'string' ||
      !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)) {
    throw new Error('TRIX_GOOGLE_TOKEN_NOT_CONFIRMED');
  }
  return 'Bearer ' + token;
}

