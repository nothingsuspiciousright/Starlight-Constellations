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
