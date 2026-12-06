# ✧ Handoff — current development checkpoint
Updated 2026-12-06. Read this first in a new chat, then [TODO](TODO.md).

- Stable main baseline: b28399921048a086075367c576d8ebc2772421e4; CI success [run 47697208084](https://github.com/nothingsuspiciousright/Starlight-Constellations/actions/runs/47697208084).
- Active development: `dev/first-light-0.0.2`, package v0.0.2-dev.1. Exact latest commit is the head of this branch; do not infer that main contains the changes.
- Product: mobile first, routine owner testing on Windows PC. [Policy](docs/MOBILE-FIRST.md).
- Current package: reader queue consolidation, request IDs, position fingerprint, cancel, byte-aware cache, swipe indices, fixtures, Windows launch/update scripts, core regression tests. **Implementation preview; new CI/browser/Windows/Android verification pending.**
- TODO F00.6: baseline CI verified, local startup pending. F00.7: fixture generator implemented, test report pending. FL02/03/07/08/09/10 partially implemented; do not mark whole tasks done. FL04/05/06/11/12/13 remain open, particularly segmented scroll, anchoring and browser benchmark.
- Next: check dev CI, test Windows launcher and 300/3000 fixtures, add automated desktop/mobile browser harness, fix observed issues, then FL04–FL06 and device gate. No live library migration, no generation yet.
- Before each handoff: record branch/commit, changed task IDs, actual test results, open blockers and exact next action. Update Master TODO only after evidence. No private chat texts or keys in Git.
- Preview follow-up: corrected Windows Node version check and allowed last-message jumps to align at viewport top. Browser/Windows validation remains open.
