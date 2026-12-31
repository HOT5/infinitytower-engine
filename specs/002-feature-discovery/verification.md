# 002 · Verification

[Spec](spec.md) · [Plan](plan.md) · [Tasks](tasks.md)

The pre-port pin is engine main 13c01d884b907e0157ac79b8d07ee73f347d35a5 with design 0789310dfdbc63c1e29282d88e7f247fcfb32c64 applied. The deterministic fixture uses clock 0, the resulting steam-0 stream and explicit order IDs A and B. Scale uses seed 4701. The legacy oracle stays pinned to d56ee39cbd4a763731c5e3a43bf1690d21e5d01d.

Before feature or state changes, the three new acceptance suites failed to collect. Main had no startup discovery or persisted Outpost composition module. Existing legacy fixtures are the baseline for unchanged gathers.
