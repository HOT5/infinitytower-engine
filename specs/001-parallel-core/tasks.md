# 001 · Ordered work

[Spec](spec.md) · [Plan](plan.md) · [Port sequence](../../docs/migration.md)

- [x] T001 · R1. Pin the source commit in tests/reference/manifest.json. Capture fresh and mixed-v21 forest-wood traces in tests/reference/wood.json using synthetic fixtures. Record before and after each command, RNG, time, counters, stock and blockers. Regenerate twice and compare bytes.
- [x] T002 · R1–R3. Add minimal TypeScript and Vitest tooling, Decimal wrapper and seeded vectors. Create tests/parity/wood.test.ts and tests/core/registry.test.ts against the expected contracts.
- [x] T003 · R1, R3. Build src/engine/next/{registry,host,builtins}.ts, stock and Steam gather handlers plus the fixture v21 decoder. Require both traces green.
- [x] T004 · R2. Add fixture production, press and orders modules, their pack and tests/orders/brace.test.ts. Register by composition alone and verify the two-node schedule.
- [x] T005 · R2–R4. Add tests/replay/restart.test.ts with in-memory snapshots, failed commits, duplicate input, repeated timestamps, bulk versus split and module removal.
- [x] T006 · R1–R4. Run CI, document differences, demonstrate removal of proof modules and confirm no legacy writes. Stop before any live switch.

[Local verification](verification.md)

Next specifications follow ledger stages 2–6, then full catalog and order load gates. R5 remains a release condition.
