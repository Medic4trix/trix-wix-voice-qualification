import { createTrixPageController } from "public/trixPageController";
import { bindTrixPage } from "public/trixPageBinding";
import { prepareTrixConsentNotice } from "public/trixConsentNotice";
import { createTrixConsentView } from "public/trixConsentView";
import { createTrixAccessMonitor } from "public/trixAccessMonitor";
import { createTrixHttpSessionBridge } from "public/trixHttpSessionBridge";
import { createTrixWixBackendFetch } from "public/trixWixBackendFetch";
import { dispatchGoogleStaging, dispatchGoogleScopedConsentStaging } from "backend/trixGoogleStagingTransport.web";
import wixWindowFrontend from "wix-window-frontend";

let accessMonitor = null;

$w.onReady(async function () {
    console.log("TRIX_INIT_STARTED");

    try {
        if (accessMonitor) {
            accessMonitor.stop();
            accessMonitor = null;
        }

        const configured = wixWindowFrontend.viewMode === "Preview";

        const consentView = createTrixConsentView($w, {
            prepareNotice: prepareTrixConsentNotice
        });

        await consentView.reset();

        const fetchImpl = createTrixWixBackendFetch({
            invoke: configured ? dispatchGoogleScopedConsentStaging : dispatchGoogleStaging,
            hostedScopedConsentQualificationEnabled: configured
        });

        const controller = bindTrixPage($w, {
            createController: createTrixPageController,
            configured: configured,
            scopedConsentQualificationEnabled: configured,
            createBridge: configured ? () => createTrixHttpSessionBridge({
                apiOrigin: "https://trix-api-staging-szj4l7qc5q-rj.a.run.app",
                fetchImpl: fetchImpl,
                timeoutMs: 60000,
                hostedScopedConsentQualificationEnabled: true
            }) : undefined,
            randomId: configured ? () => globalThis.crypto.randomUUID() : undefined,
            consentView: consentView
        });

        if (configured) {
            accessMonitor = createTrixAccessMonitor(controller, {
                schedule: (callback, delay) => setTimeout(callback, delay),
                cancel: (handle) => clearTimeout(handle),
                intervalMs: 15000
            });

            accessMonitor.start();
            console.log("TRIX_GOOGLE_SCOPED_CONSENT_ADMIN_PREVIEW_READY");
        } else {
            console.log("TRIX_ACCESS_MONITOR_DISABLED");
        }

        console.log("TRIX_INIT_OK");
    } catch (error) {
        if (accessMonitor) {
            accessMonitor.stop();
            accessMonitor = null;
        }

        console.error(
            "TRIX_INIT_FAILED",
            error && error.message
                ? error.message
                : "Erro de inicialização"
        );
    }
});
