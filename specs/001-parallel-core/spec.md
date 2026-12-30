# 001 · Prove parallel gameplay

Draft for review · [Plan](plan.md) · [Tasks](tasks.md)

**Player outcome.** Returning players can keep their progress while new production mechanics can be developed independently. This slice is a headless test profile only.

| ID | Required acceptance |
| --- | --- |
| R1 | Given fresh and migrated v21 fixtures, two forest-wood commands match the pinned game after each action. Preserve original bytes and legacy state. |
| R2 | Given the fixture press and two wood, one brace request schedules two dependent batches. A snapshot after one second resumes to exactly one brace at three seconds. |
| R3 | Missing required modules, cycles, duplicate IDs and invalid amounts fail before mutation. Reordering descriptors keeps replay identical. Removing the proof composition restores the original path. |
| R4 | Retrying completion or reloading at the same time cannot spend or credit twice. Interrupted writes preserve the last valid generation. |
| R5 | Before production adoption require the complete [port ledger](../../docs/migration.md), including historical saves, UI parity, timing decision and rollback drill. Before scale rollout require [benchmark evidence](../../docs/scale.md). |

R1–R4 gate the proof. R5 gates later releases. Exclude real storage writes, UI redesign, new live content, general-purpose planning and runtime executable extensions from 001.
