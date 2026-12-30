# 001 · Implementation plan

[Spec](spec.md) · [Tasks](tasks.md) · [Constitution](../../.specify/memory/constitution.md)

Use a small TypeScript test harness and Vitest compatible with the legacy fixtures. Establish a separate reference runner at the pinned revision. Exchange only synthetic JSON traces with decimal strings. The new implementation has no runtime dependency on the old build.

Follow [ADR 01](../../docs/decision.md) for registry and state boundaries and the [proof script](../../docs/migration.md) for exact inputs. Use an in-memory generation store and resident catalog. Implement a unique-producer acyclic expansion for the two-node fixture. Refuse ambiguous recipes. Retain the graph shape specified in [ADR 02](../../docs/scale.md).

Constitution check passes by design through pure transitions, isolated IDs, unchanged player files and no UI dependency. Validate those claims in CI. Any timing divergence stays recorded and blocks production promotion. Later ledger stages require their own specs.
