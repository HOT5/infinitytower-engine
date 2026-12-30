# Working rules

Read the [constitution](.specify/memory/constitution.md) and the relevant numbered spec, plan and tasks before changes. Use the Spec Kit sequence specify → clarify if needed → plan → tasks → implement → verify. Keep scope, acceptance examples and decisions in English. Use a new numbered folder for new behavior. No CLI installation is assumed.

- Keep legacy source read-only. Use synthetic fixtures, never player files, credentials, dependency trees or copied Git metadata.
- Maintain content → engine → state → UI boundaries. Keep the host small. No code comments. Explain decisions in the records.
- Add a failing acceptance trace before each port. Record the pinned revision, deterministic seed and observed differences. Avoid unrelated refactors.
- Once tooling exists, require typecheck, lint, build and CI tests before merge. Run relevant replay and scale checks for hot paths. Report unavailable checks honestly.
- UI changes require frontend-design first, approved designs verbatim and real-input web-game-playtest. Review unnecessary complexity after implementation.
- Work on isolated branches from current main. Preserve unrelated work. End commits with Co-Authored-By attribution. No publication without authorization.
