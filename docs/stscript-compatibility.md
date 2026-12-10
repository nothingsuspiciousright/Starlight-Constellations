# ✧ Spectrum · STscript (initial headless package)

Reference: https://docs.sillytavern.app/usage/st-script/ and upstream commit c96a1d0c6a8fccf458591829146f9df4acea4d9f.

Install the existing npm dependencies, then explicitly run:

    node scripts/stscript.mjs '/pass Hello, World! | /echo'
    node --test test/stscript.test.js

The original parser, closure execution and lexical scope classes are used, with Macros 2.0 and Starlight host callbacks. Available initial commands: /pass, /return, /echo, /let, /var, /run, /:name, /times, /if (explicit closures), /len, /abort, variable operations and their global counterparts. Pipes, pipe breakers, parser flags, quoted arguments and closure syntax are handled by the upstream parser. The first package is a CLI/test runner only. It does not write to chat or settings, contact providers, execute shell/JS, or run scripts automatically from imported files. Variables are temporary copies within the script run. Native chat input, Quick Replies, generation commands, model/preset/lorebook commands, interactive popups, persisted variables, full command coverage, UI completion and exact semantics are pending. Do not mistake the port of the language engine for completion of all host commands. Existing Starlight generation is unchanged. The new integration tests have been authored but require a real Node environment with dependencies installed.

## Initial Command Atlas / Workshop / migration increment
The Quick Replies settings panel now provides an explicitly invoked isolated STscript preview, a source-derived core command catalogue and v2 set import preview. The latter flattens visible entries into named native quick replies, retains text, and reports omitted hidden entries/automation/context links. Saving is explicit. The original arithmetic callbacks from the pinned variables.js are used with bounded lists and local snapshot resolution. Literal replace only; regex, real chat operations and persistent script mutations are not implemented. The preview worker is bounded and independent of gameplay. Tests are authored but full Node integration is not verified in this environment.

## Active-story execution
The `/stscript` composer command and explicitly typed STscript Quick Replies run in a bounded worker with the selected chat snapshot, character/persona, local/global variables and named script replies. The default text reply behavior is unchanged; imports remain text until the user changes the type. Successful scripts can persist local OR global changes with revision checks. Mixed writes are refused before either store is changed; there is no cross-store atomic journal yet. Aborted/failed scripts do not commit. No model calls, chat append/delete, automatic triggers, or external effects are registered. The runner checks story and global revisions before commit, but cross-store read/write isolation is not fully serializable. Only selected context is supplied, not full chat/preset runtime. Tests are authored; real engine and browser validation remain pending.
