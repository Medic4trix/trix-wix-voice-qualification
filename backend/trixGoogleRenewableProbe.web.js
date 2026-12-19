import { Permissions, webMethod } from 'wix-web-module';
import { GoogleAuth } from 'google-auth-library';

export const checkGoogleAuthLibrary = webMethod(
  Permissions.Admin,
  async () => {
    try {
      if (typeof GoogleAuth !== 'function') {
        return { status: 'LIBRARY_EXPORT_UNAVAILABLE' };
      }

      const auth = new GoogleAuth({
        projectId: 'aerial-valor-456218-n9'
      });

      return {
        status: typeof auth.getIdTokenClient === 'function'
          ? 'LIBRARY_READY'
          : 'ID_TOKEN_CLIENT_UNAVAILABLE',
        credentials_created: 0,
        authentication_requested: false
      };
    } catch {
      return { status: 'LIBRARY_INITIALIZATION_FAILED' };
    }
  }
);
