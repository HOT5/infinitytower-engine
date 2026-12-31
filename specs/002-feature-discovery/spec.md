# 002 · Discoverable features and reusable job requirements

Implementation slice · [ADR 03](../../docs/superpowers/specs/2026-12-30-feature-discovery-design.md) · [Registry coverage](../../docs/registry-coverage.md) · [Constitution](../../.specify/memory/constitution.md)

**Outcome.** An author can register a machine rule once and ship multiple recipes using it. A player can keep a programming circuit installed across orders and understand shortages and waits. The isolated Outpost preview exercises this in a fresh browser profile. Steam migration and late executable delivery retain their existing gates.

| ID | Acceptance |
| --- | --- |
| F1 | Reverse discovery and import order. Require identical registry, commands, state and replay. Missing providers, cycles, duplicate overrides and unsupported schemas identify their source and preserve the prior generation. |
| F2 | Register the laminator in a separate folder. Validate two pack variants with no host edits. Reject a mixed fluid/item selector, an unknown hook and an override with a stale target. |
| F3 | Missing circuit yields no producer task or debit. Occupied circuit queues. Exclusive, shared and writer-priority traces meet ADR 03, including a writer awaiting a reader's output. |
| F4 | Compare online, offline and repeated restart at ticks 2, 4 and 8. Cancel queued and running orders separately. Check one wear debit, zero circuit loss, no duplicate outputs and exact lock restoration. A changed provider cannot silently resume old work. |
| F5 | Preserve 001 traces. Exercise the ADR 02 budgets and synthetic cases for each [registry route](../../docs/registry-coverage.md). No source catalog dependency in CI. |

## Dependency order after T001

Keep [001 tasks](../001-parallel-core/tasks.md) unchanged. T001 is solely the legacy oracle. Reuse 001 T002–T003's registry and T004–T005's fixture order and replay seams. Do not expand their proof or block T006 on this proposal.

1. After 001 gates and design approval, prepare 002 plan and tasks. First add failing registry and discovery fixtures in tests/core/registry.test.ts and tests/features/discovery.test.ts. Extend src/engine/next/builtins.ts generation and registry.ts metadata only as needed for F1.
2. Add pack validation, transformation fixtures and tests/features/laminator.test.ts for F2. Keep the 001 press executable through the original composition.
3. Add tests/orders/circuit.test.ts for F3, then extend production, stock and order admission. Add tests/replay/leases.test.ts for F4 before changing snapshot schemas. Retain migration fixtures for prior profiles.
4. Gate F5 using synthetic workloads and report actual measurements. Ship two data-only variants with the Outpost preview. Independent installation and late executable delivery remain separate scopes.

ADR 01's compiled host remains authoritative. ADR 02's locked catalysts become explicit lease records. Old Steam commands and timing remain unchanged. The preview entry, local recovery and GitHub Pages acceptance are defined in the implementation plan.
