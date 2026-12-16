# Wix Preview installation evidence — 2026-12-16

User supplied Editor and Preview screenshots after installing the four public modules from 6e384f331de9a51ab8f2b8cbf44eeeec518f76f2: trixPageController.js, trixPageBinding.js, trixConsentNotice.js and trixConsentView.js. Page code creates the canonical notice view, awaits reset(), and supplies it to bindTrixPage with configured:false and no bridge/randomId.

Observed in Preview: TRIX_INIT_STARTED and TRIX_INIT_OK; Entrar disabled; preparation status displayed; added consent elements hidden. User reports all six new elements hidden and collapsed on load. The notice element contains a placeholder dot because an empty text element is removed by the Editor; reset clears this text.

This confirms Preview initialization only. No authenticated login, consent collection/withdrawal, backend journey or production readiness is established by these screenshots. The old embedded Realtime prototype remains visible and separate; do not use it as evidence of Core-governed voice. No publication was requested. Local backend end-to-end qualification with the new view remains pending.
