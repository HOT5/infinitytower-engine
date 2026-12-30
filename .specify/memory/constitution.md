# Infiniti Tower Engine Constitution

Version 1.0.0 · Proposed baseline · 2026-12-30

1. **Purpose.** Create an original offline idle game about allocating power. Keep objectives visible. No combat. Environmental modifiers resolve through pure extraction effects. Preserve current Steam scope and presentation through migration.
2. **Determinism.** Explicit commands, integer time, seeded streams and stable ordering determine gameplay. No ambient time, random calls, network or storage in simulation. Online and offline share one transition model. Commit each interval once. Use the project Decimal abstraction for gameplay quantities and guard precision.
3. **Extension.** Namespaced, versioned data packs and typed compiled modules declare dependencies, schemas, commands and forward migrations. Validate before play. New content within existing capabilities requires no core edit.
4. **Lightweight runtime.** Separate immutable compiled definitions from active state. Bound caches and planner work. Schedule active instances only. Avoid unnecessary runtime dependencies. Measure against [ADR 02](../../docs/scale.md) including 120,000 recipes, 700 multiblock and 3,000 single-machine designs with independent active loads. Goals require evidence.
5. **Compatibility.** Port existing rules with differential tests. Preserve original save bytes, v21 progress, Steam and Vein histories, recovery and reversible cutover. Missing modules cannot destroy progress. Require explicit approval and regression cases for intentional differences.
6. **Delivery.** Each independently reversible feature needs an English specification, plan, ordered tasks and acceptance evidence. Separate decisions from results. Review amendments by recording rationale, compatibility impact and affected artifacts. Bump major for incompatible rules, minor for new obligations and patch for clarifications.

[Project index](../../README.md)
