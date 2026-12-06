# ✧ Starlight Constellations — Roadmap

> Every story is a star. Every world, a constellation.

A local-first, mobile-first workspace for long-form literary AI roleplay. An independent implementation, built for long stories and safe migration rather than feature parity at any cost.

**Current:** First Light v0.0.1, read-only reader prototype. Core window mathematics checked on synthetic histories; Android performance and browser integration are not yet verified.

| Milestone | Target series | Goal | Status |
| --- | --- | --- | --- |
| Foundation | 0.0.x | Principles, architecture, repository, reference design | Started |
| First Light | 0.0.x | Continuous reader for 3,000+ messages, bounded rendering, random access, lazy swipes | Prototype |
| Library Orbit | 0.1.x | Safe library, lossless import/export, transactional storage, branch identity and backups | Planned |
| Reading Constellation | 0.1.x | Novel-like reading, bookmarks, typography, search and saved positions | Planned |
| Spectrum | 0.2.x | Prompt engine, presets, lorebooks, streaming, composer and usage diagnostics | Planned |
| Memory Era | 0.3.x | Chronicle, Genesis, Anima, context budgets and evidence-aware continuity | Planned |
| Identity & Luminance | 0.4.x | Facets, world dossiers, collections, advanced Observatory and quality-of-life tools | Planned |
| Constellations Beta | 0.5.x | Verified migration, recovery, mobile UX and real-device performance | Planned |

Version ranges are planning targets, not deadlines or guarantees.

## Release principles

- Read all history without rendering all history.
- Keep original data, display transforms and model context independent.
- Preserve every original message, swipe, unknown field and branch during migration.
- Keep credentials on the local server and bind to loopback by default.
- Prioritize measured responsiveness, correctness and recovery over visual effects.
- Write an independent implementation; credit NexusTavern's architectural inspiration without transplanting code.

## Project navigation

- [Development roadmap](docs/DEVELOPMENT-ROADMAP.md): acceptance criteria and technical checklist.
- [First Light](docs/FIRST-LIGHT.md): current prototype and limitations.
- [UI reference](design/reference/README.md): design language, attribution and usage.
- [Original reference stylesheet](design/reference/starlight-echo-tarot.css): archived visual reference, **not** runtime CSS.

## Mandatory native mechanics

All 15 selected source mechanics are required built-in capabilities for the full beta, not external installation requirements. See [Native mechanics register](docs/NATIVE-MECHANICS.md) for source links, subsystem ownership, milestone targets and acceptance tests.

- [St-Scene-Finder](https://github.com/nothingsuspiciousright/St-Scene-Finder) — Library / Scene Finder (0.1.x → 0.4.x)
- [ST-facets](https://github.com/nothingsuspiciousright/ST-facets) — Identity / Persona (0.2.x → 0.4.x)
- [Recap-Chronicle](https://github.com/nothingsuspiciousright/Recap-Chronicle) — Memory / Chronicle, Genesis, Anima (0.3.x)
- [ST-Gemini-cache](https://github.com/nothingsuspiciousright/ST-Gemini-cache) — Observatory / Provider Layer (0.2.x → 0.4.x)
- [ST-Palimpest](https://github.com/nothingsuspiciousright/ST-Palimpest) — Memory / Manual Memory Book (0.2.x → 0.3.x)
- [ST-Recap-Savings](https://github.com/nothingsuspiciousright/ST-Recap-Savings) — Observatory / Context Engine (0.2.x → 0.3.x)
- [ST-extension-order](https://github.com/nothingsuspiciousright/ST-extension-order) — Settings / Workspace (0.1.x → 0.4.x)
- [ST-counter](https://github.com/nothingsuspiciousright/ST-counter) — Reader / Observatory (0.0.x → 0.2.x)
- [ST-Diverse-Origin](https://github.com/nothingsuspiciousright/ST-Diverse-Origin) — Narrative / Opening Engine (0.2.x)
- [ST-Arcana-Fate-Deck](https://github.com/nothingsuspiciousright/ST-Arcana-Fate-Deck) — Narrative / Arcana (0.2.x → 0.4.x)
- [ST-weather-effects-extension](https://github.com/nothingsuspiciousright/ST-weather-effects-extension) — Atmosphere / Visual (0.4.x)
- [ST-incognito-mode](https://github.com/nothingsuspiciousright/ST-incognito-mode) — Privacy / Presentation (0.1.x → 0.4.x)
- [ST-ambient-soundscape](https://github.com/nothingsuspiciousright/ST-ambient-soundscape) — Atmosphere / Audio (0.4.x)
- [ST-Corvus-Dark-Academia-Engine](https://github.com/nothingsuspiciousright/ST-Corvus-Dark-Academia-Engine) — Narrative / Corvus + Atmosphere (0.3.x → 0.4.x)
- [SillyTavern-PicturePrompt](https://github.com/RetroVioletRed/SillyTavern-PicturePrompt/tree/main) — Identity / Celestial Gallery / Multimodal Prompt Engine (0.2.x → 0.4.x); independently designed native equivalent.

## Mandatory core requirements

[Core Requirements](docs/CORE-REQUIREMENTS.md) defines baseline functionality (C01–C11): storage/history, reader, characters/personas, lorebook activation, Prompt Manager, independent display/prompt regex, macros/commands, chat/branching, provider settings, workspace and recovery. Full beta requires both the core acceptance gates and the 15 native mechanics. Compatibility claims require pinned-version fixtures and tests.

**Appearance Studio (required):** native customizable background and panel blur, typography, spacing, colors, transparency, layout and saved theme profiles with live preview. Basic controls in Reading Constellation (0.1.x), full studio in Identity & Luminance (0.4.x); see [Core Requirements](docs/CORE-REQUIREMENTS.md).

## Implementation queue

[Master TODO](TODO.md) consolidates the approved roadmap and requirements into ordered tasks with stable IDs, dependencies and release gates. Start with First Light reader hardening; all later functionality remains in scope.
