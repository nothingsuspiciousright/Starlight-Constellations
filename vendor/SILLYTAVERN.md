# SillyTavern upstream generation source

This branch pins the complete upstream SillyTavern source tree as an unmodified Git submodule at `vendor/sillytavern`.

- Upstream: https://github.com/SillyTavern/SillyTavern
- Revision: c96a1d0c6a8fccf458591829146f9df4acea4d9f (staging, package version 1.19.1)
- Original route: `POST /api/backends/chat-completions/generate`
- Original router: `src/endpoints/backends/chat-completions.js`, Git blob `22b0f92ecdfc8a72efc04f5cec5c87b78ee70e99`
- License: upstream GNU AGPL v3, included in the submodule.

Initialize and verify the source:

```sh
git submodule update --init --recursive vendor/sillytavern
git -C vendor/sillytavern rev-parse HEAD
git -C vendor/sillytavern hash-object src/endpoints/backends/chat-completions.js
```

The values must match the revision and blob above. No upstream handler or helper is patched. The full upstream checkout preserves its original dependencies and license rather than copying just a detached router.

## Integration status

The active Starlight chat generation service on this branch passes OpenAI-compatible requests through the unmodified upstream Custom chat-completions router, hosted for one request on a private loopback socket. No upstream files have been changed. The existing Starlight prompt compiler, cancellation, SSE/JSON parser, history commit and Recovery Vault remain in place. Native Gemini and Anthropic profiles are not automatically rerouted: active chat generation with those profiles returns an explicit unsupported-route error.

Install the exact source dependencies before testing:

```sh
git submodule update --init --recursive vendor/sillytavern
npm install --ignore-scripts --no-audit --no-fund --package-lock=false
npm ci --prefix vendor/sillytavern --omit=dev --ignore-scripts --no-audit --no-fund
node --test test/silly-upstream.test.js
npm start
```

Only the Custom provider transport is replaced; Starlight request compilation and user interface are not byte-identical to SillyTavern. The pre-router body is not labeled as an actual outbound payload in Observatory; actual wire capture is not implemented in this branch. Upstream structured refusals and block outcomes remain subject to the existing Starlight response validation. The integration does not modify safety settings or retry refused requests. A private temporary credential directory is removed when the response is consumed, cancelled or the worker fails; an unclean process kill may leave a private temporary directory.
