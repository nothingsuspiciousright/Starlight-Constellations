# Starlight Conformance Suite

The initial history suite runs Starlight and SillyTavern 1.14.0 (commit 9c9be90821ffd6132b40b5f04982522a61d7ad30) simultaneously on a GitHub-hosted Linux runner, in separate temporary data directories bound to localhost. Both services receive a synthetic, harmless JSONL conversation.

The suite checks import, exact message bodies including Unicode and braille blank, role/order preservation, JSONL export, and persistence of selected alternatives with their metadata. It compares a defined history projection against the fixture as well as each application, so two identical errors cannot pass as agreement. It exercises HTTP storage APIs, not browser swipe gestures or the model/compiler.

No provider requests, user chats, API keys, or production settings are involved. Existing authorization and CSRF checks remain enabled. The reference commit is deliberately pinned; updating it is an explicit review step. Logs and TAP output are published as a short-lived CI artifact.

Trigger on the audit branch with a commit containing `[conformance-ci]`, or use the manual workflow when available. The existing First Light checks remain separate. Initial workflow execution is needed to validate integration on a real runner.
