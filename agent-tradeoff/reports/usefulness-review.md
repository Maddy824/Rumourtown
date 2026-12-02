# Local usefulness review — 2026-12-03

## Audience and priorities

Players can explore how fictional gossip spreads without an account. Developers can run a deterministic village, connect a local controller and export research observations. The simulation is research-informed, not a validated model of real people. First-run reliability and reliable controller termination take priority over new mechanics.

## Before changes

- Node v26.13.0, npm 11.20.0. The initial install could not write to the shared npm cache (`EPERM`); using a repository-local cache installed 83 packages. This was an environment restriction, not a dependency defect.
- `npm run dev` served the app and its entry module with HTTP 200. `npm test`: 79 files, 1,119 tests passed in 45.54 seconds.
- `npm run agent:demo` and `npm run bench` both failed because the SSR bundle tried to resolve the library's missing compiled distribution rather than its source export.
- The controller rejected mutation after 2,000 actions but still reported that the run was not done. The developer guide also described five rather than six tools and 2,700 rather than 4,320 ticks.

## Changes

- Use the existing development export condition for both local SSR bundles. Add a real JSON-lines CLI startup regression test, clarify the quickstart and correct the developer instructions. The benchmark can print fresh measurements without overwriting historic results, and reports the actual measurement date and tick count.
- Use the same termination predicate for `observation.done` and mutation admission. Extend the action-limit regression to cover the last permitted action, refusal afterward, observation and exact replay.
- Remove machine-specific absolute paths from current reports and browser helper scripts. Keep their historical findings and require the optional browser automation package to resolve normally. Construct synthetic URL user information in the rejection fixture; no real credential is used.

## Final verification

| Check | Observed result |
| --- | --- |
| Fresh `npm ci` with repository-local cache | 83 packages installed, exit 0 |
| `npm run typecheck` | All three workspaces passed |
| `npm test` | 80 files, 1,120 tests passed; 43.94 s |
| `npm run bench:slm:smoke` | 10 files, 71 tests passed; 4.49 s |
| `npm run build` | 182 modules transformed; exit 0 |
| `node .github/workflows/check-bundle.mjs` | 8 files, 358,883 gzip bytes of 400,000 allowed |
| `npm run dev` | Ready in 78 ms; index and entry HTTP 200 |
| `npm run agent:demo` and `npm run agent:replay -- .agent-runs/demo/actions.json` | Completed at minute 574, no inference spend; action and research exports byte-identical |
| `npm run bench -- --no-write` | Both simulation populations, 1,000 paths and 100,000 hearings completed; historical results unchanged |

## Readiness and follow-up

The required readiness check initially reported 30 blockers, 38 should-fix findings and one nice-to-have finding. After sanitization it reported 30 blockers, 37 should-fix findings and one nice-to-have finding. All 20 findings with current-file locations lost those locations. The remaining 29 non-media blockers cite historical objects or commit messages; clearing genuine historical personal data requires separate owner review and potentially history rewriting. The synthetic test finding may qualify for an exact reviewed exception. No history or review exceptions were changed. The remaining blocker concerns demo media, which was outside scope. The quickstart is now recognized, but an uncommitted working tree cannot provide a fresh committed proof snapshot.

Next: make browser share links explicit about truncation, incomplete player movement and unreachable whispers; then verify the minimum supported Node release and add a clean-install browser smoke gate. Live deployment, browser/device interaction and other Node versions were not tested. No publication, commit, account access or paid service calls were performed.
