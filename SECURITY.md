# Security

## What runs on your machine

themis ships three Node.js hooks (Node 18+ required). They are written in TypeScript (`hooks/*.ts`) and run from the compiled files in `hooks/dist/`, which are committed and which CI rebuilds and compares on every pull request. They have no dependencies. All three read the hook payload from stdin, exit 0 on any unexpected input and make no network calls.

| Hook | Event | What it reads | What it can do |
|---|---|---|---|
| `hooks/dist/pre-tool.js` | `PreToolUse` (`Edit`, `Write`, `MultiEdit`, shell commands mentioning `CLAUDE` or `AGENTS`) | The targeted `CLAUDE.md`, `CLAUDE.local.md` or `AGENTS.md`, the files it `@imports`, and the other file of the pair in the same directory. Unless the `gate` option is `off`, the rule gate also reads the repository the file is in (see below) | Denies the tool call when the file would exceed the size cap, or when a shell command writes to a rule file. With `gate: ask`, asks for confirmation on new rules the gate flags. Adds notes about the rules and the pair to the context. Writes one kind of file: when the gate asks, a pending-approval file (the hashes of the flagged rules) under the OS temp directory in `themis-gate/`. Every call on a rule file removes the pending file of that session and file; a file older than 24 hours is removed the next time one is written |
| `hooks/dist/post-tool.js` | `PostToolUse` (`Edit`, `Write`, `MultiEdit`) | The pending-approval file of that session and file, and, when there is one, the edited rule file and the repository as the gate reads it | When you approved a gate prompt for that edit inside a git repository, writes `.claude/themis-accepted.json` at the repository root (the hash, verdict and date of each approved rule); outside a repository nothing is remembered. Removes the pending-approval file it read |
| `hooks/dist/session-start.js` | `SessionStart` | Runs `git rev-parse` and `git ls-files` in the working directory to find rule files, then reads each `CLAUDE.md` and `AGENTS.md` it finds; outside a git repository, only those of the working directory. It also reads the `CLAUDE.md` and `.claude/CLAUDE.md` of every directory above, up to the root of the disk, to find an `AGENTS.md` they reference | Adds a note to the session context: pairs that are not one text and a reference to it, and the path of an `AGENTS.md` above the working directory that Claude should read. Writes nothing |

No hook writes `CLAUDE.md` or `AGENTS.md`. The checks of the pair can be turned off with `main_file: off`.

**What the rule gate reads.** From the rule file's directory up to the repository root: the nearest `package.json` and the `package.json` files on the way, Prettier, ESLint, Biome, commitlint, EditorConfig and TypeScript configs (following a relative `extends` of `tsconfig.json`), and lockfile names. At the root and in the rule file's directory: `.claude/settings.json` and `.claude/settings.local.json` (for `permissions.deny`), `.husky/*`, `lefthook.yml`, `.pre-commit-config.yaml`, `.github/workflows/*.yml`, `README.md`. At the root: `.gitignore`, `docs/*.md` and `.claude/themis-accepted.json`. Only when the `gate_paths` option is on (or `--paths` is given to `gate.js`), it also reads the first 32 KB of each source file that a rule names and describes (for a folder, it uses the tracked file names under it); when the rules being judged cite more than 40 distinct paths, it reads none. It runs `git rev-parse --show-toplevel` and `git ls-files` for the file list. It never runs a config file and never executes repository code.

`hooks/dist/gate.js` is the same gate as a command the skill runs. `check` and `audit` write nothing; `audit --prune` rewrites `.claude/themis-accepted.json` without the entries that match no rule. `report` copies each repository of a corpus to a temporary directory, runs `git init` there and removes the copies when it ends.

The skill is Markdown instructions. Nothing in the plugin pushes to a remote.

The `evals/` directory is a research harness, not part of the plugin. It runs billed `claude -p` sessions and is never executed by the plugin.

## Reporting a vulnerability

Open a [private security advisory](https://github.com/illien-dev/themis/security/advisories/new) on GitHub. Please do not file public issues for security problems.
