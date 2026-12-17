# Solidity for Neovim: research (2026-12-17)

Legend: [V] verified from a fetched source or a local test this session. [A] assumed or recalled, not checked.
Source fetches were done with WebFetch/curl against public pages and APIs only. Nothing was installed or executed from downloads.

## 1. How Neovim users get Solidity support today

### Filetype and syntax
- [V] Neovim core maps `*.sol` to filetype `solidity` (`sol = 'solidity'` in runtime/lua/vim/filetype.lua): https://github.com/neovim/neovim/blob/master/runtime/lua/vim/filetype.lua
  Filetype detection therefore needs no plugin.
- [V] Tree-sitter: nvim-treesitter (main branch) registers `solidity` -> https://github.com/JoranHonig/tree-sitter-solidity, pinned to a revision, tier 2 (listed as "unstable", meaning it tracks HEAD). Queries shipped: highlights, folds, injections. No indents or locals.
  https://github.com/nvim-treesitter/nvim-treesitter/blob/main/lua/nvim-treesitter/parsers.lua and https://github.com/nvim-treesitter/nvim-treesitter/blob/main/SUPPORTED_LANGUAGES.md
- [V] That grammar repo: MIT, not archived, 186 stars, last push 2026-02-11 (GitHub API). Its README says the AST "is not stable". https://github.com/JoranHonig/tree-sitter-solidity
- [V] The Foundry docs still suggest `tomlion/vim-solidity` (regex syntax) for highlighting: https://www.getfoundry.sh/config/editors
- [V] The Nomic TextMate grammar cannot be used by Neovim directly. Neovim has no TextMate engine, so highlighting means tree-sitter or vim regex syntax. The Orca TextMate grammar is not reusable here. [A] Highlight quality of the tree-sitter queries versus the TextMate grammar was not compared.

### Language servers (nvim-lspconfig `lsp/*.lua`, the Neovim 0.11+ `vim.lsp.Config` layout)
Source: https://github.com/neovim/nvim-lspconfig/tree/master/lsp (file contents read directly). Repo pushed 2026-12-17, not archived.

| lspconfig name | cmd | Notes |
|---|---|---|
| `solidity_ls_nomicfoundation` | `nomicfoundation-solidity-language-server --stdio` | [V] root_markers: hardhat.config.js/ts, foundry.toml, remappings.txt, truffle*, ape-config.yaml, .git, package.json. Install: `npm i -g @nomicfoundation/solidity-language-server`. |
| `solidity_ls` | `vscode-solidity-server --stdio` | [V] Juan Blanco's server, npm `vscode-solidity-server@0.0.187` in mason. Different project from Nomic's. |
| `solidity` | `solidity-ls --stdio` | [V] qiuxiang/solidity-ls; mason lists license "proprietary" (odd, unchecked). Needs solc matching the file; settings `includePath`, `remapping`. |
| `solc` | `solc --lsp` | [V] Native solc LSP, root = `hardhat.config.*` or `.git`. Only as capable as solc's built-in server. |
| `solang` | `solang language-server --target evm` | [V] Per its own doc comment: highlighting, diagnostics, hover only. |

- [V] Mason (https://github.com/mason-org/mason-registry, pushed 2026-12-17) has `nomicfoundation-solidity-language-server` (pkg npm @nomicfoundation/solidity-language-server@0.9.3, MIT), `solidity` (solc binary, with `neovim.lspconfig: solc`), `solhint@6.2.5`, `vscode-solidity-server`, `solidity-ls`, `solang`, plus `prettier`/`prettierd`. There is no mason package for `forge`/foundry and none for prettier-plugin-solidity (the plugin must be installed into the project's node_modules).
- [V] Nomic server: npm 0.9.3 published 2026-09-30, GitHub releases v0.9.0 (2026-09-14) to v0.9.3, repo pushed 2026-12-03, MIT, 104 open issues. Maintained. Dependencies are `@nomicfoundation/slang` 1.3.9 and `@nomicfoundation/solidity-analyzer` 0.1.1, with `engines.node >= 22.15.1` (npm registry). The Node 22.15+ requirement is a real adoption cost for Neovim users.
- [V] Its README feature list: completion (symbols, import paths, Natspec), definition, type definition, references, rename, whole-document formatting, hover, diagnostics, quickfix code actions (add view/pure/virtual/override/visibility/SPDX/pragma/data location, fix checksums, Hardhat console.sol import). Hardhat is the full-support project type. Foundry, Truffle and Ape are "experimental". Remappings come from remappings.txt or foundry.toml. https://github.com/NomicFoundation/hardhat-vscode/blob/main/server/README.md
- [A] That README still says diagnostics come from running `solc`. The 0.9.x dependency list (slang, solidity-analyzer) suggests the internals changed. How the server obtains or selects solc, and whether it reads the pragma, is NOT confirmed. The README does not describe solc download or caching.
- [V] Real-world friction in Neovim: import resolution failures with Foundry; the workaround is `forge remappings > remappings.txt` (https://github.com/neovim/nvim-lspconfig/pull/1552, Foundry editor docs). Root detection via `.git` first can pick the wrong root in mixed repos (https://kchmielewski.xyz/posts/solidity-lsp-neovim/, 2022 blog, may be dated).
- [V] Newer alternative: Foundry ships `forge lsp` (crates/forge/src/cmd/lsp.rs exists on master; `--stdio` flag; built on the Solar compiler's LSP; reads foundry.toml, remappings, EVM version, active profile; flycheck runs `forge lint --json`). Foundry docs give a Neovim snippet using `cmd = { 'forge', 'lsp' }`. https://www.getfoundry.sh/config/editors and https://github.com/foundry-rs/foundry/blob/master/crates/forge/src/cmd/lsp.rs
  Solar's README says it is "not yet feature complete" (https://github.com/paradigmxyz/solar). [A] Feature parity of `forge lsp` with Nomic's (rename, references, completion) is not verified.
- [V] Another community server, `asyncswap/solidity-language-server` (Rust, crates.io), documents a Neovim setup with inlay hints, gas estimates, lint, call hierarchy, import updates on rename: https://solidity-language-server-docs.pages.dev/setup/neovim/. [A] Maturity unknown.

### Formatters and linters
- [V] conform.nvim ships `forge_fmt` (`forge fmt $FILENAME`, stdin=false): https://github.com/stevearc/conform.nvim/blob/master/lua/conform/formatters/forge_fmt.lua. [A] A prettier-plugin-solidity setup is by hand: conform's `prettier` entry needs `.sol` handling and the plugin installed (not verified; a first look at conform's prettier formatter found no "solidity" string).
- [V] none-ls builtins: `solhint` (diagnostics, `--formatter unix`) and `forge_fmt` (formatting). No prettier-solidity builtin. https://github.com/nvimtools/none-ls.nvim/blob/main/doc/BUILTINS.md
- [V] nvim-lint lists `solhint` only (no slither). https://github.com/mfussenegger/nvim-lint
- [V] The Nomic VS Code extension setting `solidity.formatter` defaults to `prettier`; the Foundry docs say `"forge"` is also accepted. Neovim has no equivalent switch today.

### Existing Solidity-specific Neovim plugins (all small)
- [V] forgefmt.nvim (`:ForgeFmt`, format on save via `forge fmt`): https://github.com/mmsaki/forgefmt.nvim. 8 stars, no license, last push 2025-07-31.
- [V] neotest-foundry: https://github.com/llllvvuu/neotest-foundry. 5 stars, no license, last push 2025-05-28, a fork of neotest-vitest.
- [V] chisel.nvim (REPL): archived, author moved to foundry.nvim (https://github.com/TheSnakeWitcher/foundry.nvim, 0 stars, last push 2024-02-06, no license). A search hit "neph-iap/forge.nvim" is actually a generic LSP-installer plugin, unrelated.
- [V] No Hardhat-specific or pragma-based solc-selection Lua plugin turned up in the searches. [A] Absence in search results is not proof that none exists.

## 2. Does a new Lua plugin add value over config-only?

Config-only already gives: filetype (core), highlighting (nvim-treesitter), LSP (lspconfig + mason), format (conform `forge_fmt`), lint (nvim-lint/none-ls solhint). So an LSP wrapper alone adds little. Gaps that are real [V unless marked]:
1. LSP root and remappings. Nomic's own lspconfig root list is a flat marker set, so `.git` or `package.json` can win in monorepos or hybrid Foundry+Hardhat repos. A plugin can resolve the nearest foundry.toml / hardhat.config.* first and, for Foundry, run `forge remappings` once and write or inject remappings. [A] Whether the Nomic server picks remappings up through `settings`, versus only from files on disk, is unverified. Writing remappings.txt is the documented workaround.
2. Server choice. Detect Node >= 22.15 (needed by Nomic) and fall back to `forge lsp` or `solc --lsp`. This is useful logic that config files cannot express.
3. Build/test commands with quickfix: `:SolCompile`, `:SolTest` running forge or `npx hardhat compile`, and populating quickfix and `vim.diagnostic`. None of the small plugins above do this. Only neotest-foundry covers tests.
4. Pragma to solc selection (for `solc`, solc-select, svm-rs/foundry `--use`). solc-select selects by `SOLC_VERSION` or global `use` and does not parse pragmas (https://github.com/crytic/solc-select). A plugin could parse the pragma and set `SOLC_VERSION` per command. [A] Neovim use cases are narrow if the user relies on Nomic/forge, which manage compilers themselves.
5. Unified install/health check (`:checkhealth solidity`). Cheap and useful.
Honest take: value is moderate. A thin plugin (roots, remappings, compile/test to quickfix, health) is justified. A re-implementation of LSP features is not.

### Diagnostic parser sharing with Orca
- [V, local test] Native Neovim `errorformat` parses the solc/forge text format without any Lua parser. Tested headlessly on Neovim 0.9.5 with a hand-written two-diagnostic sample (the sample was typed by me, not captured from a real compiler run):
  `%E%\s%#Error (%n): %m,%W%\s%#Warning (%n): %m,%I%\s%#Info (%n): %m,%C%\s%#--> %f:%l:%c:%.%#,%-G%.%#`
  gave `src/Counter.sol 10 9 E 7576 Undeclared identifier.` and `src/Counter.sol 12 9 W 2072 Unused local variable.` The pattern mirrors Neovim's rustc compiler plugin (https://github.com/neovim/neovim/blob/master/runtime/compiler/rustc.vim).
  So the Neovim plugin does not need a port: `:cexpr`/`setqflist({}, ' ', {lines=..., efm=...})` is enough. ANSI colours must be stripped or disabled (`--no-color` / `NO_COLOR` [A] for forge). Hardhat's format and multi-line edge cases are untested.
- Sharing options, best first:
  a. Share test fixtures, not code. Keep a corpus of real compiler outputs plus expected `{file,line,col,severity,code,message}` JSON in one place. Run it against the TS parser (Orca) and an errorformat/Lua test (Neovim). This is cheap and catches drift. Recommended.
  b. Port to Lua only if richer output is needed (e.g. error-code severity remap, context lines). The TS parser in `src/diagnostics.ts` is about 60 lines of regex, so a port is easy.
  c. CLI wrapper around the TS (Node). Possible, since Node >= 22 is already required by the Nomic server, but it adds a Node process per compile and a hard dependency. Not recommended for Neovim.
- Prefer structured output where available: `solc --standard-json` is documented as "the recommended interface for... automated uses" (https://docs.soliditylang.org/en/latest/using-the-compiler.html). `forge build` has a JSON mode via the global shell setting (`shell::is_json()` in build.rs). [A] The exact flag name (`--json` vs `--format-json`) was not confirmed. Text parsing stays the lowest common denominator across solc, forge and hardhat.

## 3. Recommended architecture and milestones

Layout (pure Lua, no build step, Neovim >= 0.11 to match `vim.lsp.config`; [A] min version choice, lspconfig's `lsp/*.lua` files use that API):
- `plugin/solidity.lua`: user commands, lazy setup.
- `lua/solidity/project.lua`: find root (foundry.toml, hardhat.config.{js,ts,cjs,mjs}, remappings.txt), framework detect, with Foundry precedence for hybrid repos (same rule as the Orca `project.ts`).
- `lua/solidity/lsp.lua`: register `vim.lsp.config('solidity', ...)` choosing among nomic / `forge lsp` / `solc --lsp` by availability; set `root_dir` from project.lua.
- `lua/solidity/build.lua`: `vim.system()` runner, errorformat to quickfix and `vim.diagnostic` (namespace per run).
- `lua/solidity/pragma.lua`: pragma parse, range check, exports `SOLC_VERSION` for child processes.
- `lua/solidity/health.lua`: `:checkhealth solidity` (node version, forge, solc, server, parser installed).
- `test/fixtures/`: shared output corpus, plenary or `nvim -l` tests.

Milestones:
1. M0 Docs-only: a README snippet using lspconfig `solidity_ls_nomicfoundation` + treesitter + conform `forge_fmt`. Verify it works on a real Foundry and a real Hardhat repo (not yet done).
2. M1 Project/root detection and server selection plus health check.
3. M2 `:SolCompile` / `:SolTest` with quickfix + diagnostics from errorformat, using fixtures shared with Orca.
4. M3 Foundry remappings handling (run `forge remappings`, write or inject).
5. M4 Pragma-to-solc (`SOLC_VERSION`) for solc/hardhat commands; optional.
6. M5 Optional neotest-foundry integration docs or formatter toggle (`forge fmt` vs prettier).

## 4. Unverified or open items
- Whether Nomic server 0.9.x still invokes solc for diagnostics, and how it chooses the solc version (README and package deps conflict).
- `forge lsp` feature coverage and stability versus Nomic's; no maturity statement in Foundry docs.
- Exact real-world output of `forge build` / `hardhat compile` / `solc` across versions (colours, multi-error layout, stdout vs stderr); my errorformat test used a hand-typed sample.
- Whether hardhat 3 changes the output format or Nomic's extension direction. Not researched.
- Tree-sitter highlight quality for modern Solidity (custom errors, transient, user-defined operators). Not tested.
- Nvim 0.9.5 is what is installed locally. Behaviour on 0.11+ (vim.lsp.config) was read from lspconfig sources, not run.
- Licence of qiuxiang/solidity-ls ("proprietary" in mason registry) was not checked at the source.
- The GitHub "last commit date" for several repos came from the API `pushed_at` and may include non-code pushes.
