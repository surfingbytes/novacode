# Nova Code — remaining improvements

Shipped work has been removed from this list. Items below are still open.

## Features

- **Session templates** — starter sessions (“Code review”, “Add tests”) with a pre-filled first prompt.
- **Chat branching** — restore or fork conversation snapshots.
- **Suggested follow-ups** — short prompt chips after an assistant reply.
- **Orchestrator templates** — seed plans such as “Feature + tests”.
- **Recent files** — quick access to files opened in a workspace.
- **Webhooks** — outbound events when a session or orchestrator finishes.
- **Chat bots** — optional Slack / Discord / Teams entry points.
- **Email alerts** — optional mail when a plan or automation fails.
- **Multi-user** — workspaces are not owned by a user today; a second account would see everything. Invite links and an audit log belong with that work, not before it.

## UI

- Accessibility: audit the remaining icon-only controls for `aria-label`s (modal focus trap and `prefers-reduced-motion` are already in place).
- Custom theme colors.

## Code health

- Split the remaining large dashboard components (800+ lines): `NavSidebar`, `SessionChat`, `GitView`, `SessionListView`, `AutomationsView`, `SettingsIntegrationsPanel`, `WorkspaceSidebar`.

## Testing and docs

- API route tests for the routes that have none yet: `chat`, `forge`, `globalRules`, `novaMcp`, `push`, `roleTemplates`, `search`, `workspaceRules`.
- Playwright: extend the smoke test beyond setup → workspace → session (orchestrator run, git view, settings).
