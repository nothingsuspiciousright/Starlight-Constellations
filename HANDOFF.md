# ✧ Handoff — current development checkpoint
Updated 2026-12-06. Read this first in a new chat, then [TODO](TODO.md).

- Stable main baseline: b28399921048a086075367c576d8ebc2772421e4.
- Active branch: `dev/first-light-0.0.2`; package v0.0.2-dev.2. Exact latest commit is branch head.
- Last verified baseline: a57269aea8fd298a6db6f714e33aa118bec31cc3; core CI [47697946727](https://github.com/nothingsuspiciousright/Starlight-Constellations/actions/runs/47697946727) success. New dev.2 tests not yet verified.
- Product: mobile first, routine owner testing on Windows PC. [Policy](docs/MOBILE-FIRST.md). Windows: Start-Starlight-update.bat fast-forwards current tracked branch, then starts app.
- Current package: logical/physical scroll segment (2,000,000px span), viewport-first window, logical anchor and deferred offset restoration, DOM order, diagnostic report, Playwright desktop + mobile-emulated Chromium tests, unit segment tests. Production runtime still zero npm dependencies; browser test tooling is dev/CI only.
- TODO FL01/02/03/04/05/06/07/08/09/10/11/12: implemented in part, not marked complete pending browser CI and real user tests. FL13 Android still pending. F00.6 previous CI verified, Windows startup pending.
- Known limits: no actual Android or Windows launcher verification; 20,000 message file limit and 16MiB JSONL record limit remain; single enormous DOM text remains expensive; byte cap is soft for visible rows; ordinary 40 row cap can expand if viewport itself needs more; physical scrollbar tracks local segment, use message number for whole-history jump. Metrics estimate cached text bytes, heap optional, no worker RSS/FPS benchmark yet.
- Next: inspect dev.2 CI (core + browser), repair failing tests, capture desktop benchmark and targeted Windows smoke; then actual Android gate and storage ADR. Do not mark checklist complete from implementation alone. No live library migration, no generation yet.
- Update handoff after each package: branch, verified commit/run, task IDs, tests, blockers and next action. Never commit real chat logs or keys.
