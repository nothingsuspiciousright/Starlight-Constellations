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

Source pin only. Starlight's existing `/api/generate` remains unchanged and continues to accept the story/revision/connection request and return NDJSON. The upstream route instead consumes the SillyTavern provider request format and depends on its authenticated user context, configuration, secrets, converters, and upstream response handling. A runtime adapter, lifecycle integration, and tests against a mock provider are required before switching the active generation route. Do not treat this commit as an enabled generation backend. Provider refusals and block outcomes must remain intact across any response adapter.
