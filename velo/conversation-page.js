import { createTrixPageController } from "public/trixPageController";
import { bindTrixPage } from "public/trixPageBinding";

$w.onReady(function () {
    bindTrixPage($w, {
        createController: createTrixPageController,
        configured: false,
        createBridge: undefined,
        randomId: undefined,
    });
});
