# ✧ Handoff — current development checkpoint
Updated 2026-12-06. Read this first, then [TODO](TODO.md) and [release packages](docs/RELEASE-PACKAGES.md).

- Active branch `dev/first-light-0.0.2`, unchanged for BAT updater. Package v0.1.3-dev.1 (P04 preview). Exact current commit is branch head. Main untouched.
- P01 CI 47702043337 core/browser/Windows passed and owner smoke successful. P02 owner reports works; P03 rerun passed previous library and narrative tests.
- P03 CI [47703987411](https://github.com/nothingsuspiciousright/Starlight-Constellations/actions/runs/47703987411): core/Windows passed, 42/44 browser passed including native Facet/lore workflow. Both remaining failures are ambiguous background opacity slider label, before actual upload. Fixed locator in P04, not yet verified.
- P04 native safe display parser and Markdown subset, RU/EN, mobile_header, statblocks, exact lower poses bracket, transitions, paper blocks, saved reasoning, opening drop cap, raw mode, session fold state, book mode, display regex worker/editor. No prompt mutation or external HTML execution. See [Celestial Manuscript](docs/CELESTIAL-MANUSCRIPT.md).
- New P04 CI pending. First Light dev.5 CI benchmark (10k mobile-emulated index 407ms, warm p95 8.9ms, swipe p95 50ms) is historical; not current rich-renderer evidence. Actual Android, G1/G2, P02 mutation benchmarks and recovery, P03 card compatibility/thumbnail/deletion, P04 full Markdown/import/TOC remain open.
- Next: inspect P04 CI, verify new parser and raw/display separation, backgrounds, book mode and long-history benchmark. Owner visual review. P05 Silver Grimoire & Horizon follows. Preserve mobile first, no group chats, ordinary multiple NPCs in one story. Update TODO/HANDOFF with evidence; no private data or keys in Git.

- Owner requested populated test data in P04: Library button seeds three explicitly marked demo worlds, original+working copies, 3 characters, 3 personas with two Facets each, 3 lorebooks and six locally generated emblem PNGs. Repeat-safe, no overwriting user data. New demo tests pending. No automatic population; click button once.
