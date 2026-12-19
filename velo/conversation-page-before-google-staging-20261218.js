import { createTrixPageController } from "public/trixPageController";
import { bindTrixPage } from "public/trixPageBinding";
import { prepareTrixConsentNotice } from "public/trixConsentNotice";
import { createTrixConsentView } from "public/trixConsentView";
import { createTrixAccessMonitor } from "public/trixAccessMonitor";

let accessMonitor = null;

$w.onReady(async function () {
    console.log("TRIX_INIT_STARTED");

    try {
        if (accessMonitor) {
            accessMonitor.stop();
            accessMonitor = null;
        }

        const configured = false;

        const consentView = createTrixConsentView($w, {
            prepareNotice: prepareTrixConsentNotice
        });

        await consentView.reset();

        const controller = bindTrixPage($w, {
            createController: createTrixPageController,
            configured: configured,
            createBridge: undefined,
            randomId: undefined,
            consentView: consentView
        });

        if (configured) {
            accessMonitor = createTrixAccessMonitor(controller, {
                schedule: (callback, delay) => setTimeout(callback, delay),
                cancel: (handle) => clearTimeout(handle),
                intervalMs: 15000
            });

            accessMonitor.start();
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
