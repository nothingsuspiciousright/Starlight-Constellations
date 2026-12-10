# Macros 2.0 compatibility
Reference: https://docs.sillytavern.app/usage/core-concepts/macros/

Spectrum implements a bounded, side-effect-controlled subset of the documented language. This is not the SillyTavern engine or full parity.

Supported: nested arguments, colon/space separators, conditional branches, comments, scoped setvar and text transformations, whitespace flag, legacy names, scalar local-variable shorthand and operators, read-only global values, common character and context fields, whitespace and reverse helpers. Existing explicit chat-variable mutations remain transactional.

Differences: ordinary setvar and local shorthand are request-local for compatibility with existing presets; global mutation is not committed from prompt expansion; unknown macros remain diagnostics; runtime/UI/extension macros, structured variable access, full scoped grammar, exact example formatting, random/pick parity, time semantics and exact random/dice replay parity remain outstanding. Source history is not evaluated as executable macros. Preview must never mutate persisted state.

`roll` supports standard NdM, NdM+K, NdM-K and numeric shorthand with the space, colon or double-colon forms. Invalid or out-of-bound formulas yield an empty string. Bounds: 1–1000 dice, 1–1000000 sides, safe integer totals. Rolls are seeded within the compilation rather than using SillyTavern's droll RNG; this is syntax/range compatibility, not identical random outcomes.
