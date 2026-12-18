# Solidity for Orca

A Solidity plugin for the [Orca](https://github.com/stablyai/orca) IDE, modelled on the
[NomicFoundation Solidity extension](https://github.com/NomicFoundation/hardhat-vscode) for VS Code.

> **Status: M0 scaffold.** A compile/test command with parsed diagnostics exists. Language-server
> features (go-to-definition, completion, hover, inline diagnostics) are **not possible yet**
> because Orca's plugin API has no surface for them. See [docs/DESIGN.md](docs/DESIGN.md).
>
> Orca itself already highlights `.sol` files since
> [stablyai/orca#20928](https://github.com/stablyai/orca/pull/20928). This plugin's grammar
> (Nomic's) replaces that built-in one for `.sol`; the build tooling below is what the core lacks.
> The worker has not been run in a live Orca yet.

## What works in M0

| Feature | How |
| --- | --- |
| Alternative highlighting, brackets, comment toggling for `.sol` (core already highlights) | Vendored TextMate grammar (MIT, from hardhat-vscode) |
| Foundry / Hardhat / plain `solc` project detection | `src/project.ts` |
| **Solidity: Compile Project** | Runs `forge build`, `npx hardhat compile` or `solc`; parses `Error (1234): … --> file:line:col:` output; result shown by Orca |
| **Solidity: Run Tests** | Opens a terminal running `forge test` / `npx hardhat test` |
| Build indicator in the status bar | Click to recompile |
| `pragma solidity` → solc version resolution | `src/pragma.ts` (tested; not wired to a command yet) |

## Develop

```sh
npm test                      # 19 unit tests, Node >= 22.18, no dependencies
orca plugin types .           # writes .orca/types/ (git-ignored) for editor typings
orca plugin validate . --json # Orca's own manifest checks
orca plugin dev watch . --check --json
```

The plugin needs approval for: `workspace:read`, `terminal:send`, `notifications:show`,
`storage:own`, and it runs Node code (`trusted-worker`). `forge`, `npx` or `solc` must be on `PATH`.

## Layout

```
orca-plugin.json     manifest (id `solidity`; ids starting `orca-` are reserved by Orca)
main.ts              worker entry: Orca glue only
src/                 pure logic, no Orca imports, unit-tested
syntaxes/            TextMate grammar + language configuration
docs/DESIGN.md       Nomic parity matrix, host-API gaps, roadmap, open questions
```

## Licence

MIT. `syntaxes/solidity.tmLanguage.json` is © Nomic Labs LLC, MIT, see
`syntaxes/hardhat-vscode-LICENSE.txt`.
