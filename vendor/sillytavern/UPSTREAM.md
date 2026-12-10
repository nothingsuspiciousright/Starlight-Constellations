# SillyTavern upstream snapshot

Source: https://github.com/SillyTavern/SillyTavern/tree/staging

- `public/scripts/sse-stream.js`: upstream Git blob `2e702f0a557b5490a31a57ef4e5b44da8ab885a2`.
- `LICENSE`: upstream Git blob `0ad25db4bd1d86c452db3f9602ccdbe172438f52`.

The source file is retained verbatim under its original license. Its upstream imports (`power-user.js`, `utils.js`) have not been vendored. This snapshot is not wired into Starlight's runtime or exposed as a browser asset. No compatibility or execution claim is made. Any future integration must preserve upstream attribution and comply with applicable AGPL terms.

## Character card data compatibility (independent of generation)

- `public/scripts/char-data.js`: upstream Git blob `ad074ceb75c97d65147a7b20ec634cb75abf15ae`.
- `src/character-card-parser.js`: upstream Git blob `dd63b00d804e80104d5efb6c5ae268b4e99ed0a5`.
- `src/png/encode.js`: upstream Git blob `d4cac7540b8121277eb356bf1bdfb9066ba7a581`.
- `src/validator/TavernCardValidator.js`: upstream Git blob `82593d0aabda8b17363f892cc7119a005eefae77`.

`char-data.js` and `TavernCardValidator.js` have no imports. The PNG parser requires `png-chunks-extract` and `png-chunk-text` (upstream package ranges ^1.0.0 for both), plus the vendored `src/png/encode.js`, which requires `crc` (^4.3.2). Dependencies are not installed by this snapshot. No runtime integration or behavioral equivalence is claimed. Starlight's existing validation and storage are unchanged.

## Original card validator test suite

- `tests/tavern-card-validator.test.js.upstream`: exact upstream `tests/tavern-card-validator.test.js`, Git blob `6eadae6d2f5f5f7870be20aea499281ed613c6c3`. The archive suffix prevents the existing Node test runner from discovering a Jest-only file. The original suite uses `@jest/globals` and extensionless imports. 47/47 cases evaluated in an isolated synchronous assertion harness; Jest itself and runtime integration were not run.

## Advisory runtime integration

The exact upstream `TavernCardValidator.js` is now imported by `lib/card-compatibility.js`. `GET /api/identity/:id/compatibility` checks the saved character card; the character editor provides a manual check. The adapter and UI are Starlight-specific and not upstream copies. Existing save/import validation and generation remain unchanged. The validator is advisory, not an import gate. Four adapter cases passed an isolated JavaScript execution; the full Node and browser test suites have not been run.

## Express host integration

Reference: SillyTavern `src/server-main.js` (blob `bcf5bed8d6248af1db5ed0d59796e2c284bde95b`) and `src/server-startup.js` (blob `4bfc843b86ef76102889a4d931204f8ed04e3b61`). Express uses the same upstream package range `^4.21.0`. `lib/express-server.js` is a Starlight-specific adapter, not a verbatim upstream module. The original Starlight request handler is mounted on the root Express application, and HTTP server creation now uses `http.createServer(app)`. No body parser, authentication replacement, or provider transport change was introduced. Existing same-origin checks and byte limits remain in the handler. This is host-layer integration, not full SillyTavern architecture parity. Installation and runtime testing require network access to install dependencies; the development environment could not resolve github.com and Express was unavailable. The new Node test suite is committed but has not been executed.
