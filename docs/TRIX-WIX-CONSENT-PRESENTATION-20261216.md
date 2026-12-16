# Consent presentation preparation — 2026-12-16

prepareTrixConsentNotice consumes the existing native.conversation.consent.read.v1 server response. It validates the canonical ordinary-conversation artifact identity/version/purpose/locale, preserves all six notice text fields in order and returns presentation data and server revision. Render the text in a plain Text element; do not truncate or inject HTML.

Source reviewed: Core 23f38f619bbaae4318c725283cae7f8e35b285e3, config/native/native-ordinary-conversation-notice-v1.json. The canonical artifact still has user_interface_enabled:false and runtime_gate_enabled:false, while collection_endpoint_enabled:true. Presentation must not change these flags or be described as authorization to collect real consent or serve real users. Tests use clearly synthetic notice text and do not change the artifact.

This step adds no network access or consent mutation and is not installed in the Wix Editor. Next: bind the actual server notice to a dedicated plain text area, respect the returned collection gate, and add withdrawal control through the existing server transition contract. Existing configured:false remains in effect. Canonical UI/runtime activation remains a separate release prerequisite. No new legal text or consent version is created.
