# Design

## Ground rules from Orca's plugin system (host API 1.10)

Checked against `orca/skill-guides/orca-plugin-authoring/` and `orca/src/main/plugins/`, then
re-checked on 2026-12-18 against upstream `stablyai/orca` `main` (889c773e0) because the local
checkout was stale. The re-check changed nothing below: the manifest reference
(`docs/reference/plugin-manifest.md`) still has no language-server, diagnostics or
completion contribution point, and the reserved points (`agentHarnesses`, `skills`, `taskSources`,
`connections`, `sidebarCards`) are unrelated.

- Plugins declare an `execution` profile. Syntaxes are `data` (no approval); anything with `main`
  is `trusted-worker` and needs user approval. This plugin is one `trusted-worker` plugin.
- A worker is a plain forked Node process (`fork`, empty `execArgv`, no permission sandbox), so it
  can `spawn` `forge`, `solc`, `npx`. `.ts` is transpiled on load and relative imports resolve.
- **There is no LSP client, no diagnostics/markers API, no completion/hover/definition provider
  and no way to read the active editor file or cursor.** `grep` for `languageServer`,
  `setModelMarkers`, `vscode-languageclient` in `orca/src` finds nothing.
- `editor.open` takes `{ workspaceId, path }` only: no line or column.
- Hooks: `editor.save.before` can rewrite text (format on save) but fires *before* the file is
  written, so a compile triggered from it would see stale disk content.
- Panels are sandboxed (no network). Plugin ids must not start with `orca-`.

## Parity with the Nomic VS Code extension

| Nomic feature | Orca today | Needs |
| --- | --- | --- |
| Syntax highlighting | **Redundant**: core Orca already highlights `.sol` (stablyai/orca#20928, Monaco `sol`). The plugin's grammar replaces it, because `sol` is not in `PLUGIN_PROTECTED_CORE_LANGUAGES`; whether it looks better is unjudged | Side-by-side check, then keep or drop `contributes.syntaxes` |
| Bracket / comment config | **Done** | – |
| Hardhat / Foundry project detection | **Done** (`src/project.ts`) | – |
| Compile + errors | **Partial**: command output text and status bar | Problems panel (M1); inline squiggles need host work |
| solc version from pragma | Logic done (`src/pragma.ts`); not used yet | Downloading/locating solc binaries (M2) |
| Format on save | Feasible via `editor.save.before` | Bundle prettier-plugin-solidity or call `forge fmt` (M1) |
| Inline diagnostics (squiggles) | **Blocked** | Host: diagnostics/markers API |
| Go to definition / references / rename | **Blocked** | Host: LSP client or language-provider API |
| Completion / hover / signature help | **Blocked** | Host: same |
| Code actions, inlay hints, call hierarchy | **Blocked** | Host: same |
| Hardhat network / console integration | Feasible (`terminal.create`) | M3 |

## Strategy for the blocked rows

Nomic's server is separable: `@nomicfoundation/solidity-language-server` (MIT, v0.9.3 on npm, bin
`nomicfoundation-solidity-language-server`, LSP over stdio) is published on its own. Full parity
therefore needs **Orca to gain an LSP client**, not a reimplemented server. But upstream has
already taken a position on that (issue stablyai/orca#14872): maintainers are holding off on
built-in LSP because a server per open worktree is heavy on RAM, and servers run repo code, so they
need a trust model. A generic `contributes.languageServers` proposal would have to answer both,
so it is a long shot and is **not** the first thing to pitch.

What upstream shipped instead is zero-daemon Go to Definition, references and symbol search built
on ripgrep plus tree-sitter (`src/renderer/src/lib/editor/navigation/`). Solidity is not among its
12 grammars, and the grammars come from `@vscode/tree-sitter-wasm@0.3.1`, which bundles no
Solidity wasm. Adding Solidity there means vendoring a `tree-sitter-solidity` wasm plus a
definition query: a real, reviewable contribution, but larger than #20928 (one line). That is the
better upstream route; the LSP proposal stays as a fallback. Neither is started.

Until either lands, M1 builds the best experience the current surface allows.

## Architecture

```
orca-plugin.json ── contributes: syntaxes, commands, statusBarItems
main.ts (worker)  ── Orca glue: host.call(...), spawn, status bar, notifications
   └─ src/compile.ts      orchestrate: detect → command → run → parse → report   (runner injected)
        ├─ src/project.ts      foundry | hardhat | solc detection, command construction
        ├─ src/diagnostics.ts  parse `Error (N): msg\n --> file:L:C:`; strip ANSI; format
        └─ src/pragma.ts       range parsing and highest-satisfying-version pick
```

Rule: anything with logic lives in `src/` with no Orca imports and a test in `test/`. `main.ts`
stays thin because it can only be exercised inside Orca.

## Roadmap

- **M0 (this scaffold)** syntax, detection, compile/test commands, status item, parser + tests.
- **M1** Components panel "Problems" (list from `storage` `lastReport`; click opens the file via
  `editor.open`, no line yet); `editor.save.before` formatter (setting: `none|forge|prettier`);
  compile-on-save done correctly (observe after the write, e.g. via a workspace file event if one
  is added, otherwise a manual command); `docs/HOST-PROPOSAL.md`.
- **M2** solc binary resolution: look in Foundry's `svm` and Hardhat's compiler cache, fall back
  to a settings-supplied path; wire `resolveSolcVersion` for the plain-solc path; remappings.
- **M3** Hardhat/Foundry conveniences: run single test under cursor (needs active-file API),
  `anvil` / `hardhat node` terminals, gas report command.
- **M4** Upstream: tree-sitter Solidity go-to-definition (vendored wasm + query) first; a generic
  language-server contribution point only if maintainers' RAM/trust concerns are answered. If an
  LSP client lands, contribute the Nomic server and retire the parser-based diagnostics path.
- Catalog: listed as `mambattu.solidity` (v0.1.0; `status.json` in `stablyai/orca-community-plugins`
  shows `listed` as of 2026-12-18). Each release needs a new `vX.Y.Z` tag; versions are permanent.

## Open questions (verify inside a running Orca before relying on them)

1. Is `readContext().workspaceId` the same id space as `workspace.list` rows? `main.ts` matches by
   id then by branch+name as a hedge.
2. `editor.save.before`: is `path` absolute or workspace-relative?
3. Does `orca.storage.set(key, value)` have that exact signature? (`hello-worker-panel` uses
   `storage.get(key)`; `set` was inferred from the host method.)
4. `forge fmt` stdin flags for the M1 formatter: unverified; forge is not installed here.
5. Windows: `npx` needs `.cmd` resolution under `spawn`; M0 targets macOS/Linux.
6. Nomic's server needs Node; confirm it runs standalone without VS Code-specific bootstrap
   before committing M4 to it.

## Not verified

The worker (`main.ts`) has not been run in Orca or type-checked (needs `orca plugin types .`; the
`orca` CLI is not built in this checkout). Verified: 19 unit tests for `src/`, and the manifest
against Orca's published v2 JSON schema (not the CLI's additional `host.call` literal checks).
