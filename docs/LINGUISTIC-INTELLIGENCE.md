# ✧ Chronicle · Linguistic Intelligence — first native increment

Source: [Sola Chronicle pinned private edition](https://github.com/nothingsuspiciousright/Recap-Chronicle/tree/4cbba23d8fb5f75e9aedc7a367a42735bf58f853). The 534 files total 145,005,866 bytes; manifest records 178,461 Russian and 147,982 English terms, 59,905 Russian and 117,791 English synsets, and 23,146 ILI mappings matched by sense key. The combined resources are for local personal noncommercial use; see original THIRD_PARTY_LICENSES.md and included notices, especially unresolved RuWordNet terms. Do not redistribute.

## Install from an existing local Chronicle checkout

From the Constellations project directory, with Node.js 22+:

```sh
npm run linguistic:install -- "/path/to/Recap-Chronicle"
```

On Windows use the actual checkout path, e.g. `D:\\Sola\\Recap-Chronicle`. The source must contain the pinned resource files. The installer reads each file, checks exact size and Git blob hash against the pinned tree, stages the copy and publishes only after all 534 checks pass. It never uses the network, edits the original, or overwrites an existing installed pack. The target `linguistic-local/` is gitignored, outside the web root and normal story backups. No resources are transferred to GitHub by this increment. A fresh machine requires separate local installation.

## Native runtime

Only optional Deep Archive retrieval in Chronicle mode with Stable Memory enabled, a positive recall budget, and reviewed capsule(s) requests local linguistic analysis. The existing compiler worker reads the small manifest, loads only queried FNV-1a word shards (max 48 read attempts, 24 cached shards and 8 MiB serialized cache), initializes the original verified Az morphology on first Russian query, and releases everything when the worker terminates. The 8 MiB number is serialized shard bytes, not JS heap or total morphology memory. A 1.2 s optional preparation deadline returns baseline recall if exceeded, subject to normal worker limits; actual Android timing/heap not measured. Query expansion is bounded to 24 recent unique terms; context distinguishes ambiguous senses; shared translations are used conservatively. Only verified source-bound archived volumes can become candidates; optional recall still cannot displace allocated history or required hidden evidence. No dictionary text or expansion is injected as instructions. Missing or partial resources fall back to existing recall and are visible in Inspect current recall.

## Scope / limitations

This is first integration, not full original Linguistics/Semantic Bridge parity. WordNet/RuWordNet and Az loader are wired; complete real-resource installation, cold/warm Android measurements, document-side morphology, multiword lexical lookup, WikDict, Cognition/Resonance/Navigator/Precision and evidence retrieval integration remain open. No embeddings, no automatic downloads, no paid requests. Fixture tests use small simulated shards, not the full private pack; a successful CI does not prove full-pack behavior. Source branch/knowledge/mandatory-memory rules unchanged.

## Phase II — Precision & local semantic spans

Original Sola CORE/PHRASES and precision normalization/numeric primitives ported from the pinned source. Core bilingual lookup works even without the private resource pack. Dictionary queries now use newest-first local clauses, English lexical forms, exact contiguous multiword dictionary entries, 96 shard-read attempts per query, and a 2048-entry morphology analysis cache. Semantic ranking requires co-occurrence within 22 source words, distinct query and source anchors, or a specific fixed phrase; typed currencies, amounts, dates and rooms are independent ranking signals; polarity and competing numeric values are soft penalties only. These are heuristics, not proof of facts or true semantic embeddings. Source identity, secret handling, archive acceptance and budget rules are unchanged.

The linguistic worker is now separate from disposable prompt compilation, capped at 128 MiB old-generation heap, reused across requests while active, and terminated after 60 seconds idle or a 3.5 second preparation timeout. No full history is sent to this worker, only the bounded local query. Cache is dictionary and morphology data, not per-chat facts. Startup still lazy; phase I timing/cache description above is superseded by this phase. No actual full-pack runtime benchmark or Android RSS measurement has been done. Original Navigator/Cognition/Resonance and evidence UI remain separate pending tasks.

## Phase III — Cognition, Resonance & Semantic Navigator (native first increment)

Ports the original Cognition rule vocabulary and rival groups, original Resonance concept vocabulary and directed non-contrast graph, and original Semantic Bridge phrase engine from the pinned Sola Chronicle revision. Native retrieval scans source-validated approved volume excerpts and exact-quote-verified reviewed evidence, not proposed candidates. Excerpts carry volume source ranges and exact text offsets, not invented original-message citations. Verified evidence carries exact current message number, quote, scope and knowledge holders. Direction queries `A → B: topic` require unique approved names and explicit reviewed relationship wording; ordinary prose direction is not inferred. Scope filters do not reclassify unknown passages. Reviewed links are displayed only when all three fact references remain verified.

Manual search is local and read-only, with separate preview path and author-only HIDDEN labels. No provider request, prompt modification, memory mutation, or automatic relation/identity creation. Search is bounded (2400 excerpts round-robin, 96 shortlisted documents, 40 displayed matches with per-volume diversity); partial search is disclosed. Automatic Deep Archive recall receives a bounded event-ranking bonus only for supported matches in already accepted compacted volumes; graph-only associations are not sufficient. Full-volume injection and existing source/budget/secret guards remain unchanged; this phase does not inject arbitrary excerpts or semantic hints as instructions. No claim of full parity with original structured ledger metadata, fingerprint extraction, Navigator hierarchy, or independent real-pack benchmark. Those remain later tasks.

Phase III follow-up: explicit Russian forest/water inflections added to the original water-spring concept, keeping its rival guard; graph expansion remains at two hops (photography is three hops from fleeting beauty via nostalgia and keepsake). Soft time budget: 850ms automatic / 3s manual, checked at document/shortlist boundaries; partial results are reported. Not a hard real-time guarantee.
