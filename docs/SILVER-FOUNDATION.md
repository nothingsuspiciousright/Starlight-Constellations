# Starlight · Silver Foundation

Experimental integration branch: `experiment/silly-streaming`. Base: `dev/first-light-0.0.2` at e4b47b4c61ec83c4d4496df579e0d4cf6f1d9104. The development and a-la-silly branches are not modified by this experiment.

## Roadmap

| Phase | Scope | Status |
| --- | --- | --- |
| Silver Nexus | Upstream event bus and generation lifecycle | First browser integration implemented; full integration tests pending |
| Silver Regex | Original regex evaluator with existing worker isolation | Planned |
| Silver Lore | Original World Info activation engine | Planned |
| Silver Spectrum | Prompt collections and token-budget architecture | Planned |
| Silver Gateway | Provider-specific transport adapters | Planned |
| Silver Constellations | Extension API and ordered generation interceptors | Planned |

## Silver Nexus · first integration

Original upstream AGPL-3.0 code: `public/silly-eventemitter.js` and `public/silly-events.js` (only the latter's import path is adapted). Source blob IDs are retained in the file headers. `public/nexus.js` is the Starlight-specific lifecycle adapter.

| Event | Emission |
| --- | --- |
| APP_INITIALIZED, APP_READY | Browser shell initialization, with upstream late-subscriber replay |
| CHAT_CHANGED | Working story opened or cleared |
| GENERATION_STARTED | Before local generation fetch, after local eligibility checks |
| starlight:prompt-prepared | Server request metadata received, after compilation; no raw prompt or API key |
| STREAM_TOKEN_RECEIVED | Accumulated text from an actual streaming-mode delta; not emitted in nonstream mode |
| starlight:generation-committed | Valid server saved acknowledgment received |
| GENERATION_STOPPED | Aborted run without a known saved acknowledgment |
| GENERATION_ENDED | UI generation has settled, regardless of outcome |
| starlight:generation-settled | Outcome, story/revision, adoption state and model |

These are browser-local events, not an exactly-once server event log. If the connection closes before acknowledgment, the browser cannot assert whether the server committed. Existing Recovery Vault and revision checks remain authoritative. The custom committed and settled hooks are separate from SillyTavern's mutable prompt hooks. Upstream event-name definitions do not imply that all upstream events or argument contracts have been implemented.

Quick Replies is the first subscriber to the settled hook. It retains the original guard: only an adopted, successfully committed generation in the same active story/revision and with the automation enabled can launch the after-answer script. No new third-party extension loading or mutable prompt interception is introduced.

The original DOM events and existing storage, compiler, memory, provider selection, and reader modules remain intact. The current SSE streaming experiment remains in place. Future phases should be reviewed and tested against the base before any merge. Avoid putting slow work inside awaited per-token listeners. Never pass API keys or complete connection objects to the event bus.

## Acceptance

`node --test test/nexus.test.js test/silly-streaming.test.js`

The Nexus tests cover upstream listener ordering and priority, startup replay, successful lifecycle ordering, repeated terminal calls, cancellation, failure, and nonstream behavior. The complete Node and browser suites must be run before treating the branch as stable. No claim of arbitrary SillyTavern extension compatibility is made.
