---
name: themis
description: "CLAUDE.md and AGENTS.md: create (init), prune (audit), edit or sync them so that one file holds the rules and the other references it, they keep only what the model cannot infer from the repo, and each rule is one somebody could check."
when_to_use: "Use before creating or editing any CLAUDE.md, AGENTS.md or CLAUDE.local.md, including adding rules or conventions to one, when an edit to one is rejected for its size, and when themis reports that both files hold rules or that a reference between them is broken."
argument-hint: "[init | audit | sync]"
---

Mode: $ARGUMENTS
- `init`, `audit` or `sync`: run that section below.
- Anything else, or loaded by Claude in the middle of a task: run **edit**. Change only what was requested; do not audit the rest of the file.
- Empty, invoked by the user: `sync` if themis reported a pair, else `audit` if `CLAUDE.md`, `AGENTS.md` or `.claude/CLAUDE.md` exists, else `init`.

Settings: cap `${user_config.claude_md_cap}`, main_file `${user_config.main_file}`, gate `${user_config.gate}`, gate_paths `${user_config.gate_paths}`. A value still starting with `${` was never set: use cap 2500, main_file `AGENTS.md`, gate `report`, gate_paths `false`.

The cap is in estimated tokens (characters ÷ 3.6), `@path` imports included; 0 means none. The hook rejects edits over it. Use the `Tokens:` line `audit` and `check` print; do not estimate by hand.

## One file with the rules

main_file names the **main file**, the one with the text. The other only references it:

- Main `AGENTS.md`: `CLAUDE.md` is the line `@AGENTS.md`. Lines only Claude Code needs may go under it.
- Main `CLAUDE.md`: `AGENTS.md` is `@CLAUDE.md` and the line ``Read `CLAUDE.md` before any work: it holds the project rules.`` Codex, Kimi, opencode, Zed, Cline and Roo Code do not expand `@path`: tell the user.
- Write a rule in the main file even if the user names the other one, and say where it went.
- With only one of the two, edit that one and create nothing, except in init and sync.
- `CLAUDE.local.md` and `~/.claude/` have no pair. With main_file `off`, edit the file the user names and leave the other alone.

## A rule somebody could check

For each new rule, think of one case that follows it and one that breaks it, both visible in a diff, a command's output or a reply. If you need a number, command, name or example the user did not give, the rule lacks that fact. **Ask for it**, one short question per rule; a value you suggest is a proposal, never written as theirs. If nobody can answer, write the rule as given and end with the questions.

These gate notes on a `keep` point to the same thing:
- `no-measure`: ask for a limit, a command or an example.
- `open-effort`: ask which check, on what, and when it is done.
- `no-signal`: the model cannot sense that (time, tokens, its own certainty). Ask for a fact it can see, such as a failing command.
- `needs-enforcement`: text alone does not hold it. Write it, and offer a permission rule, hook or CI check.

## The gate

`node ${CLAUDE_PLUGIN_ROOT}/hooks/dist/gate.js` judges each rule with fixed checks. In audit and init add no cuts of your own: what the gate keeps, stays.

To check new lines, Write them to a file in the system temp directory, not the repository, and run `node ${CLAUDE_PLUGIN_ROOT}/hooks/dist/gate.js check --rules <temp file> --file <main file>`. Add `--paths` to `check` and `audit` if gate_paths is `true`.

A `keep` with `no-evidence` means no check applied, not approval. Pass any `Not judged:` or `No package.json found` line on to the user, and never call a file clean because the gate kept its rules.

## init

1. Read the manifest, scripts, CI and lint config, README and some source.
2. Run the cheap test and build commands to confirm they work.
3. Draft the lines the model would get wrong without: unguessable commands, non-default conventions, gotchas, repo etiquette, `path — when to read it` pointers. No project heading; `##` only for several lines of one kind. Run `check` on the draft and apply the verdicts as in **edit**.
4. Show the draft with its size, then write the main file and the reference.

## edit

1. Read both files and their `@imports`. If they hold different text, stop and run **sync** first. If they hold the same text, make the change in the main file, turn the other into the reference and say so.
2. Write each new line in the shortest form that keeps its meaning, see that **somebody could check it**, and run `check`:
   - `keep`: write it. With `unresolved-reference`, find the path or script the rule meant: if it moved, use the right one; if you cannot tell, write it as given and tell the user what did not resolve.
   - `cut` (redundant, already enforced or generic): do not write it. Tell the user the reason and evidence in one line. Write it only if they insist.
   - `move`: do not write it here; offer the destination the gate names.
   - `rewrite`: drop the capitalised emphasis, keep the meaning, write it.
   - `conflict` with the repo's configuration: show the user both sides and ask which is right.
3. Add the two numbers of the `Tokens:` line. If the result would pass the cap, make room without asking: merge or condense lines, keeping their meaning, and say what you changed. Propose `/themis:themis audit` only if meaning would be lost.

## audit

1. Read `CLAUDE.md`, `AGENTS.md`, `.claude/CLAUDE.md`, `CLAUDE.local.md`, `.claude/rules/*.md` and every `@import`. If both files of a pair hold text, run **sync** first.
2. Run `node ${CLAUDE_PLUGIN_ROOT}/hooks/dist/gate.js audit <file> --prune` on each file with rules and show the table and the lines under it. Do not re-check by hand what it covers.
3. Name at most 10 kept rules nobody could check, those with a note first, each with its question.
4. Once the user approves, apply the verdicts as in **edit**: remove a `cut`; put a `move` where the gate says and leave a pointer if useful; `rewrite` and repair in place. Leave rules marked `accepted` alone. Remove headings left empty.
5. Run `audit` again and report the new `Tokens:` line.

## sync

For each directory with a `CLAUDE.md` or an `AGENTS.md`, Write the main file first and the reference second:

- **One file, or the same text twice.** Leave the text in the main file and only the reference in the other.
- **Different text.** You do not know which is right. Show the lines only each has (`git diff --no-index CLAUDE.md AGENTS.md`, `git log -1` on each) and ask: keep one, or merge (show the result). Never choose, even if one looks newer. If nobody can answer, change nothing and end with the question.
- **A reference to a missing file.** Look for its text in `git log`; ask before restoring it.
- **The reference points the other way from main_file.** Say which tools get no rules and ask whether to swap.
- **A symlink.** It is one file already: leave it.
