# ✧ Spectrum · STscript (initial headless package)

Reference: https://docs.sillytavern.app/usage/st-script/ and upstream commit c96a1d0c6a8fccf458591829146f9df4acea4d9f.

Install the existing npm dependencies, then explicitly run:

    node scripts/stscript.mjs '/pass Hello, World! | /echo'
    node --test test/stscript.test.js

The original parser, closure execution and lexical scope classes are used, with Macros 2.0 and Starlight host callbacks. Available initial commands: /pass, /return, /echo, /let, /var, /run, /:name, /times, /if (explicit closures), /len, /abort, variable operations and their global counterparts. Pipes, pipe breakers, parser flags, quoted arguments and closure syntax are handled by the upstream parser. The first package is a CLI/test runner only. It does not write to chat or settings, contact providers, execute shell/JS, or run scripts automatically from imported files. Variables are temporary copies within the script run. Native chat input, Quick Replies, generation commands, model/preset/lorebook commands, interactive popups, persisted variables, full command coverage, UI completion and exact semantics are pending. Do not mistake the port of the language engine for completion of all host commands. Existing Starlight generation is unchanged. The new integration tests have been authored but require a real Node environment with dependencies installed.
