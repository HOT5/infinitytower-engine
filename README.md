# Infiniti Tower Engine

Local design baseline on main. No runtime, tooling installation or release. The existing game remains the playable authority until parity and cutover are approved.

Start with [rules](AGENTS.md) and [constitution](.specify/memory/constitution.md). Feature 001 contains the [specification](specs/001-parallel-core/spec.md), [plan](specs/001-parallel-core/plan.md) and [tasks](specs/001-parallel-core/tasks.md). Begin with T001, the synthetic reference trace.

| Decision package | Purpose |
| --- | --- |
| [ADR 01](docs/decision.md) | Fresh host, module ownership, diagram and lifecycle |
| [ADR 02](docs/scale.md) | Catalog, multiblocks, recursive orders and benchmark targets |
| [Capabilities](docs/capabilities.md) | Scope, original interactions and extension examples |
| [Migration](docs/migration.md) | Pinned source, T1, port ledger, save protection and rollback |

Legacy reference is HOT5/infinitytower at d56ee39cbd4a763731c5e3a43bf1690d21e5d01d. Source paths in the ledger belong to that game. This repository owns the new design. The two repositories have independent histories.
