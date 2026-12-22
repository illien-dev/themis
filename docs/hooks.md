# Hooks: the cap and the pair

What the three hooks of themis do, in full: which file Claude Code reads, the size cap, how one of `CLAUDE.md` and `AGENTS.md` holds the rules and the other references it, and what the hooks read and write. The [README](../README.md) has the summary.

## Which file Claude Code reads

As of Claude Code v2.1.277, from the [memory documentation](https://code.claude.com/docs/en/memory):

| The repository has | Claude Code reads |
|---|---|
| `AGENTS.md` and no `CLAUDE.md` or `CLAUDE.local.md` in the working directory or above it | `AGENTS.md` |
| `AGENTS.md` and a `CLAUDE.md` or `CLAUDE.local.md` | the `CLAUDE.md` files only |

So `CLAUDE.md` has to exist and lead to the rules, and one line is enough: `@AGENTS.md`. Claude Code puts the text of `AGENTS.md` in its place. Do not count on `AGENTS.md` alone: by the table it is no longer read once there is a `CLAUDE.local.md`, or a `CLAUDE.md` in a directory above, and in 4 sessions run here on 2.1.356 it was not read at all. Those ran below a home directory with a `~/.claude/CLAUDE.md`, which may be the reason; that was not isolated.

The rules are loaded once. With **Project instructions** set to `claude-md-and-agents-md` in `/config`, Claude Code loads both files, and skips an `AGENTS.md` that `CLAUDE.md` imports.

## The size cap

An `Edit`, `Write` or `MultiEdit` that would take `CLAUDE.md`, `AGENTS.md` or `CLAUDE.local.md` past about 2,500 tokens is denied, with instructions to condense instead. Files pulled in with `@path` count toward the total. An edit that shrinks a file already over the cap is allowed, and so is one that only moves its text to the other file of the pair or leaves the reference in its place.

Shell commands that write to those files (`>`, `>>`, `tee`, `sed -i`, `perl -i`, `Set-Content`, `Add-Content`, `Out-File`) are denied, so the cap can't be bypassed from the shell.

2,500 tokens is the size Boris Cherny reports for his own CLAUDE.md; the official guidance is "under 200 lines". The estimate is characters ÷ 3.6, and `gate audit` and `gate check` print it with the same arithmetic the hook uses, so the skill does not estimate by hand. Configure it with `claude_md_cap` (0 disables it).

## One text and a reference

One of the two files holds the rules and the other references it. The `main_file` option says which holds them, `AGENTS.md` by default:

| `main_file` | `AGENTS.md` | `CLAUDE.md` |
|---|---|---|
| `AGENTS.md` | the rules | `@AGENTS.md`, and under it any line only Claude Code needs |
| `CLAUDE.md` | `@CLAUDE.md`, and a sentence asking to read that file | the rules |
| `off` | themis does not look at the pair | |

The default is `AGENTS.md` because a reference only works in a tool that expands `@path`. Claude Code does. Many of the tools that read `AGENTS.md` do not, and take `@CLAUDE.md` for text. What each one does with the two directions, read in its source code or its documentation on 2026-12-22:

| Tool | Rules in `AGENTS.md` | Rules in `CLAUDE.md` | Source |
|---|---|---|---|
| Claude Code | works | works | [docs](https://code.claude.com/docs/en/memory) |
| Codex | works | **no rules** | [source, 0.179.0](https://raw.githubusercontent.com/openai/codex/rust-v0.179.0/codex-rs/core/src/agents_md.rs), and run here on 0.173.0 |
| Kimi Code | works | **no rules** | [source, 2.10.2](https://github.com/MoonshotAI/kimi-code) |
| opencode | works | **no rules** | [source, 2.6.7](https://github.com/anomalyco/opencode/blob/v2.6.7/packages/core/src/instruction-discovery.ts) |
| Zed | works | **no rules** | [source, 1.33.0](https://github.com/zed-industries/zed/blob/v1.33.0/crates/prompt_store/src/prompts.rs) |
| Cline | works | **no rules** | [source, 4.1.30](https://github.com/cline/cline/blob/v4.1.30/sdk/packages/core/src/extensions/config/user-instruction-config-loader.ts) |
| Roo Code | works | **no rules** | [source, 3.54.0](https://github.com/RooCodeInc/Roo-Code/blob/v3.54.0/src/core/prompts/sections/custom-instructions.ts) |
| Cursor and Grok Build, Agents Window | works | sees the name of the file, not its text | [docs](https://docs.grok.com/build/agents-window/rules) |
| Antigravity | works | sees the name of the file, not its text | [docs](https://antigravity.google/docs/rules-workflows) |
| Copilot CLI | works | works, since 1.0.66 | [docs](https://docs.github.com/en/copilot/how-tos/copilot-cli/customize-copilot/add-custom-instructions) |
| Amp | works | works | [docs](https://ampcode.com/docs/customize/agents-md) |
| Qwen Code | works | works | [source, 0.31.0](https://github.com/QwenLM/qwen-code/blob/v0.31.0/packages/core/src/memory/memoryDiscovery.ts) |
| Gemini CLI | only if `context.fileName` lists `AGENTS.md` | only if it is configured | [source, 0.74.1](https://github.com/google-gemini/gemini-cli/blob/v0.74.1/packages/core/src/utils/memoryImportProcessor.ts) |
| Copilot cloud agent and code review, Jules | works | not verified | [Copilot](https://docs.github.com/en/copilot/reference/custom-instructions-support), [Jules](https://jules.google/docs/) |

**The hooks never write either file.** They read the pair and tell Claude when it is not one text and a reference to it. Nothing is denied over it.

- At session start, for every pair of the project: the working directory up to the repository root, and every directory below it (from `git ls-files`, so ignored directories are skipped). Outside a git repository only the working directory is checked, so a session opened in your home directory says nothing about the projects under it. Reported are the same text twice, two different texts, a file whose readers get no rules (it is empty, references a file that does not exist, or both only reference each other), and an `AGENTS.md` that references `CLAUDE.md` when you did not choose that.
- On an edit: when both files or neither hold rules after it, when a rule goes into the file with the reference, and when the edit removes the reference.

`/themis:themis sync` turns two texts into one and a reference. If they differ it shows you the lines only each one has and asks which text is right.

**Sessions that start in a subdirectory.** Claude Code loads the `CLAUDE.md` of the directories above, but treats a file outside the working directory as external: its `@AGENTS.md` is not expanded until you approve it in a dialog. In a headless session there is no dialog, so on 2.1.356 the rules were missing without a warning (0 of 3 runs followed a rule of that file). When a session starts below such a pair, themis tells Claude to read the file, and then 3 of 3 did. For this it looks in every directory above, also outside the repository, since Claude Code loads `CLAUDE.md` from all of them. If you declined that dialog on purpose, set `main_file` to `off`.

What is covered:

| File | Cap | Pair |
|---|---|---|
| `CLAUDE.md` and `AGENTS.md`, in the repository root and any subdirectory | yes | yes |
| `.claude/CLAUDE.md` and `.claude/AGENTS.md` in a project | yes | yes |
| `CLAUDE.local.md` | yes | no. It is personal and uncommitted |
| `~/.claude/CLAUDE.md` and the managed-policy `CLAUDE.md` | yes | no. Those directories belong to Claude Code |
| A symlink from one to the other | yes | left alone: it is one file already. A link to some other file is read like any file |

Limits worth knowing:

- The hooks see Claude's tool calls. A change made in your editor or by git is reported at the next session start.
- The shell block matches common write commands, not every program that can write a file.

## What the hooks do

| Event | Runs on | Does |
|---|---|---|
| `PreToolUse` | `Edit`, `Write`, `MultiEdit`; shell commands that mention `CLAUDE` or `AGENTS` | Denies an edit over the cap and a shell write to a rule file. Runs the rule gate on the new rules of an edit. Tells Claude when the edit leaves rules in both files of a pair, or in the one that only references. |
| `PostToolUse` | `Edit`, `Write`, `MultiEdit` | Records the rules you approved when the gate asked. |
| `SessionStart` | every start, resume, `/clear` and compaction | Reports pairs that are not one text and a reference, and the rules a session below them does not get. Silent otherwise. |

The hooks write two things, neither of them a rule file: `.claude/themis-accepted.json` in the repository, when you approve a rule the gate asked about; and a pending-approval file under the OS temp directory in `themis-gate/`, removed once used or after 24 hours. Besides the rule files, the gate reads `package.json`, tool configs, `.claude/settings*.json`, `.gitignore`, the README, `docs/`, husky and workflow files, and the output of `git ls-files`; with `gate_paths` on, also the first 32 KB of each source file a rule describes. The hooks make no network calls and fail silent on unexpected input. See [SECURITY.md](../SECURITY.md).
