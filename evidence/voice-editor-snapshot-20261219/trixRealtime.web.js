import { Permissions, webMethod } from "wix-web-module";
import { secrets } from "wix-secrets-backend.v2";
import { elevate } from "wix-auth";
import { fetch } from "wix-fetch";

const elevatedGetSecretValue = elevate(secrets.getSecretValue);

async function getOpenAIKey() {
  const result = await elevatedGetSecretValue("OPENAI_API_KEY");
  return result && result.value;
}

export const createRealtimeClientSecret = webMethod(
  Permissions.SiteMember,
  async () => {
    try {
      const apiKey = await getOpenAIKey();

      if (!apiKey) {
        throw new Error("OPENAI_API_KEY nao encontrado.");
      }

      const response = await fetch(
        "https://api.openai.com/v1/realtime/client_secrets",
        {
          method: "POST",
          headers: {
            Authorization: "Bearer " + apiKey,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            expires_after: {
              anchor: "created_at",
              seconds: 600,
            },
            session: {
              type: "realtime",
              model: "gpt-realtime-2.1-mini",
              instructions:
                "Voce e o Dr. TRIX, um cuidador digital cordial, claro e atento. Esta e uma sessao de qualificacao tecnica de conversacao por voz.",
            },
          }),
        }
      );

      if (!response.ok) {
        console.error(
          "TRIX_REALTIME_OPENAI_ERROR_STATUS",
          response.status
        );

        return {
          ok: false,
          error: "OPENAI_REALTIME_REQUEST_FAILED",
        };
      }

      const data = await response.json();

      if (!data || !data.value) {
        console.error("TRIX_REALTIME_CLIENT_SECRET_MISSING");

        return {
          ok: false,
          error: "CLIENT_SECRET_MISSING",
        };
      }

      return {
        ok: true,
        clientSecret: data.value,
        expiresAt: data.expires_at,
      };
    } catch (error) {
      console.error(
        "TRIX_REALTIME_CLIENT_SECRET_ERROR",
        error && error.message ? error.message : "unknown"
      );

      return {
        ok: false,
        error: "CLIENT_SECRET_CREATION_FAILED",
      };
    }
  }
);

export const testRealtimeBackend = webMethod(
  Permissions.SiteMember,
  async () => {
    try {
      const apiKey = await getOpenAIKey();

      if (!apiKey) {
        return {
          ok: false,
          stage: "SECRET",
          error: "OPENAI_API_KEY_NOT_FOUND",
        };
      }

      const response = await fetch(
        "https://api.openai.com/v1/realtime/client_secrets",
        {
          method: "POST",
          headers: {
            Authorization: "Bearer " + apiKey,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            expires_after: {
              anchor: "created_at",
              seconds: 600,
            },
            session: {
              type: "realtime",
              model: "gpt-realtime-2.1-mini",
              instructions:
                "TRIX qualification backend connectivity test.",
            },
          }),
        }
      );

      if (!response.ok) {
        return {
          ok: false,
          stage: "OPENAI",
          status: response.status,
          error: "OPENAI_REALTIME_REQUEST_FAILED",
        };
      }

      const data = await response.json();

      return {
        ok: true,
        stage: "COMPLETE",
        status: response.status,
        model:
          data && data.session && data.session.model
            ? data.session.model
            : "unknown",
        clientSecretReceived: Boolean(data && data.value),
        expiresAtPresent: Boolean(data && data.expires_at),
      };
    } catch (error) {
      console.error(
        "TRIX_REALTIME_BACKEND_TEST_ERROR",
        error && error.message ? error.message : "unknown"
      );

      return {
        ok: false,
        stage: "EXCEPTION",
        error: "BACKEND_TEST_FAILED",
      };
    }
  }
);
