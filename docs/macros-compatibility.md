# Macros 2.0 compatibility
Reference: https://docs.sillytavern.app/usage/core-concepts/macros/

Spectrum implements a bounded, side-effect-controlled subset of the documented language. This is not the SillyTavern engine or full parity.

Supported: nested arguments, colon/space separators, conditional branches, comments, scoped setvar and text transformations, whitespace flag, legacy names, scalar local-variable shorthand and operators, read-only global values, common character and context fields, whitespace and reverse helpers. Existing explicit chat-variable mutations remain transactional.

Differences: ordinary setvar and local shorthand are request-local for compatibility with existing presets; global mutation is not committed from prompt expansion; unknown macros remain diagnostics; runtime/UI/extension macros, structured variable access, full scoped grammar, exact example formatting, random/pick parity, time semantics and exact random/dice replay parity remain outstanding. Source history is not evaluated as executable macros. Preview must never mutate persisted state.

`roll` supports standard NdM, NdM+K, NdM-K and numeric shorthand with the space, colon or double-colon forms. Invalid or out-of-bound formulas yield an empty string. Bounds: 1–1000 dice, 1–1000000 sides, safe integer totals. Rolls are seeded within the compilation rather than using SillyTavern's droll RNG; this is syntax/range compatibility, not identical random outcomes.

## Portable macro expansion pass
Added character/variable aliases, inline if/else, scoped trim, bounded indexed local JSON variables and read-only indexed globals, alternate greetings, swipe indices, common time macros, and the correct disabled-instruct/unsupported-ST-extension behavior for this chat-completion-only runtime. Time formatting uses a documented common-token subset and server timezone/English locale; it is not full Moment.js parity. Indexed data are limited and global writes remain explicit transactions. The `banned` macro is empty on Chat Completion, as in ST; no text-completion banning is implemented. Known gaps include exact parser grammar and random/pick, firstIncludedMessageId, firstDisplayedMessageId, isMobile, active system/context-template macros, extension-specific macros and full persistence semantics. No full 2.0 parity claim.
