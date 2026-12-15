import { createTrixPageController } from "public/trixPageController";
import { bindTrixPage } from "public/trixPageBinding";

$w.onReady(function () {
    console.log("TRIX_INIT_STARTED");
    try {
        bindTrixPage($w, {
            createController: createTrixPageController,
            configured: false,
            createBridge: undefined,
            randomId: undefined,
        });
        console.log("TRIX_INIT_OK");
    } catch (error) {
        console.error(
            "TRIX_INIT_FAILED",
            error && error.message ? error.message : "Erro de inicialização"
        );
    }
});
