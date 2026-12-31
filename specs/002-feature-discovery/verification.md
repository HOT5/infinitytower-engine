# 002 · Verification

[Spec](spec.md) · [Plan](plan.md) · [Tasks](tasks.md)

The pre-port pin is engine main 13c01d884b907e0157ac79b8d07ee73f347d35a5 with design 0789310dfdbc63c1e29282d88e7f247fcfb32c64 applied. The deterministic fixture uses clock 0, the resulting steam-0 stream and explicit order IDs A and B. Scale uses seed 4701. The legacy oracle stays pinned to d56ee39cbd4a763731c5e3a43bf1690d21e5d01d.

Before feature or state changes, the three new acceptance suites failed to collect. Main had no startup discovery or persisted Outpost composition module. Existing legacy fixtures are the baseline for unchanged gathers.

## Functional evidence

| Acceptance | Observed |
| --- | --- |
| F1 | Reversed sources produce the same generation and ordered command bindings. Missing providers, an optional bridge, incompatible versions, a dependency cycle and a duplicate schema have targeted checks. Rejected staging leaves the original generation usable. |
| F2 | The generated imports start three features. Both data-only winding recipes use a compiled pressure hook. Mixed media, an invalid selector union, stale and competing overrides, invalid tiers and unsupported hook majors reject before play. |
| F3 | Missing installation yields no plan or debit. Shared batches hold two leases at 12 power and rotate at 6. An eligible writer blocks later readers, including after 100 simultaneous readers. A writer's prerequisite reader can use the circuit before the writer itself becomes eligible. |
| F4 | One-tick, bulk and reopened traces match at elapsed seconds 2, 4 and 8. Queued cancellation releases stock. Running cancellation delivers the started batch once. Interrupted writes preserve the previous snapshot, and mismatched generations or holders preserve raw recovery bytes. |
| F5 | All Spec 001 suites pass. Original fixtures exercise reference-only, bounded source, ordinary and zero-draw transforms, and powered demand. No reference catalog data enters the preview or benchmarks. |

`npm run ci` passed typecheck, lint, generated import verification, build and 39 tests. The playable composition uses Forest gather from Spec 001. The migrated v21 fixture stays on its existing proof path. Browser storage uses an isolated key, persists committed snapshots with Web Locks when available, and retains bytes for export on recovery. Future engine builds with a different behavior fingerprint require a compatible build or a tested migration to open these snapshots.

## Browser play

Serve `dist/pages` under `/infinitytower-engine/` and start a fresh Chromium context. Open Play from the landing. Queue without a circuit and confirm the missing-installation message. Gather four wood, install the circuit, queue twice and wait for the pressure blocker. Raise pressure to 3, confirm one exclusive holder and a queued order, then reload while active. Expect two windings, no duplicate payout and the same circuit in the socket.

On touch, gather four wood and prepare two runs' worth of stock with the strip bench and coolant trap. Set power to 12 and pressure to 3, queue two read-only windings, reload with both lanes held and verify two windings in inventory. Exercise the installed rules panel. Chromium 161 on Windows showed no failed assets, uncaught exceptions, console errors or horizontal overflow in the final loopback run. Viewports were 1440 × 900, 1024 × 600, 390 × 844 and 844 × 390. A held Enter key gathered once. Touch was browser emulation.

## Scale probe

Run `npm run bench:features` for all four synthetic catalog sizes, or add `-- required` for the required catalog. For each admitted load the probe compares an eight-hour bulk advance with 28,800 explicit ticks and checks all final orders and leases. It measures 100 posting lookups per catalog, 100 quotes at each plan size per nonempty admitted load, and the first 1,000 explicit step timings. The required catalog has 20 replay samples per admitted load. Other catalogs have one replay per admitted load. Seed 4701 selects work and gates half of the large catalogs by circuit. Each larger catalog has ten packs.

The run at b5b0ff1 used Node 24.14.0 on Windows build 26200, Ryzen 7 9800X3D and 31,849 MiB RAM. Times are milliseconds. Memory is process RSS growth sampled after compilation, including generated inputs. Catalog size is uncompressed input JSON. The timings are for resident in-process indexes and the pure reducer.

| Catalog | Recipes | Multiblock / single | Input bytes | Cold compile | RSS increase | Posting p95 | Required-load replay |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Proof | 3 | 0 / 3 | 2,325 | 14 | 1 MiB | 0.003 | 52.004 |
| Medium | 30,000 | 175 / 750 | 12,724,695 | 754 | 179 MiB | 0.003 | 42.547 |
| Required | 120,000 | 700 / 3,000 | 50,930,197 | 3,217 | 580 MiB | 0.003 | 46.911 p95 |
| Stress | 240,000 | 1,400 / 6,000 | 101,964,297 | 5,344 | 648 MiB | 0.005 | 48.915 |

With 10,000 placed stations, 1,000 running and 500 queued, the required catalog recorded scheduler p95 0.306 ms and max 7.24 ms. Quote p95 was 2.470 ms for 100 nodes and 4.312 ms for 1,000 nodes. Its matched final digest is `440261ba7513a16dd52697ae204cef90b9b4d7ec26d60b0c51fa36ffd051704b`. The stress load exceeds the configured 2,000 open-order limit. The current resident catalog exceeds the 256 MiB budget numerically in this probe. Paged decoding, browser launch and painting, production memory and the physical Intel N100 benchmark remain scale-rollout gates. The 120,000-row catalog ships only as synthetic benchmark input generated on demand.

The preview uses fixed station placement, deterministic outputs and one ready batch at a time per order. Recipes share station lanes across orders. The release excludes a world editor, catalog installation, Steam adoption and late executable delivery.

## Release

1. Start from updated `origin/main` on an isolated branch. Run `npm ci` and `npm run ci` with Node 24. The exact static deploy root is `dist/pages`.
2. Push and open a PR. Verify its exact head SHA and successful `Engine CI and Pages / ci`. Download the `infiniti-tower-pages` artifact from that run to check the static output independently. With GitHub CLI, use `gh run download RUN_ID -n infiniti-tower-pages -D preview/infinitytower-engine` and serve with `python -m http.server 8080 --bind 127.0.0.1 --directory preview`. Open `http://127.0.0.1:8080/infinitytower-engine/`.
3. After merge authorization and any required reviews, merge with `gh pr merge PR_NUMBER --merge --match-head-commit VERIFIED_HEAD_SHA`. The push to main runs CI again and passes the same built tree to Pages. The `github-pages` job uses the main branch ref guard.
4. Open the Actions run for the exact merged SHA and check the successful deployment. Follow Play on the public landing page and verify the game loads its CSS and JavaScript. Gather wood from a fresh context and reload to verify the save. For rollback, revert through a reviewed main PR so the corresponding main run builds and deploys the reverted tree.
