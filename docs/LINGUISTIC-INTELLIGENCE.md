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
