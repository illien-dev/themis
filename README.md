<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/hero-dark.svg">
    <img src="assets/hero-light.svg" alt="In a Claude Code session, Claude adds the line npm run check first to AGENTS.md. themis checks it: 1,840 of 2,500 tokens, rule keep, one text. The line lands in AGENTS.md, and CLAUDE.md is a single line, @AGENTS.md, so every agent reads the same text." width="100%">
  </picture>
</p>

<p align="center"><b>English</b> · <a href="README.es.md">Español</a></p>

<h1 align="center">themis: sync CLAUDE.md and AGENTS.md for every coding agent</h1>

<p align="center"><b>One short rule file, kept to CLAUDE.md best practices, that every coding agent reads the same.</b></p>

<p align="center">
  <img alt="Claude Code plugin" src="https://img.shields.io/badge/Claude_Code-plugin-127C6E">
  <img alt="Version 3.0.0" src="https://img.shields.io/badge/version-3.0.0-127C6E">
  <img alt="Node.js 18 or later" src="https://img.shields.io/badge/node-%E2%89%A518-127C6E">
  <img alt="MIT licence" src="https://img.shields.io/badge/license-MIT-127C6E">
</p>

<p align="center"><a href="#what-you-get">What you get</a> · <a href="#claudemd-vs-agentsmd">CLAUDE.md vs AGENTS.md</a> · <a href="#from-a-vague-rule-to-a-clear-one">Clear rules</a> · <a href="#how-it-works">How it works</a> · <a href="#install">Install</a> · <a href="#use-it-claudemd-best-practices-applied">Use it</a> · <a href="#questions">Questions</a> · <a href="#limits">Limits</a></p>

---

**themis is a Claude Code plugin.** With it you sync CLAUDE.md and AGENTS.md without copying by hand. It settles CLAUDE.md vs AGENTS.md for you: Claude Code reads `CLAUDE.md`, while Codex, Cursor, GitHub Copilot and other agents read `AGENTS.md`. You write one file and the other points to it. It stays short, and a rule too vague to follow gets a question.

It is for anyone who works with more than one coding agent and wants them all to follow the same rules. Every line in that file is read at the start of every session, so a shorter file also costs fewer tokens.

## What you get

<p align="center"><picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/readme/features-dark.svg">
  <img src="assets/readme/features-light.svg" alt="An AGENTS.md file with four parts lit one at a time: a size meter at 1,840 of 2,500 tokens, the rule Keep handlers small with the question how small, a warning that CLAUDE.md has rules too with the question which one, and the command /themis:themis audit. A card names each one: size limit, rule check, two-file check, one command." width="100%">
</picture></p>

- **A size limit.** An edit that would take a rule file past about 2,500 tokens (some 9,000 characters) is stopped, and Claude is told to make it shorter.
- **A rule check.** themis tells Claude when a new rule repeats what the project already shows, says something generic like "write clean code", or could not be checked by anyone. It does not catch them all ([Limits](#limits)).
- **A two-file check.** themis warns you when `CLAUDE.md` and `AGENTS.md` both hold rules, and asks which text is right. It never picks one for you.
- **One command.** In a new project `/themis:themis` writes both files. With `audit` it removes rules that add nothing, and with `sync` it leaves the rules in one file and the reference in the other.

## CLAUDE.md vs AGENTS.md

<p align="center"><picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/readme/readers-dark.svg">
  <img src="assets/readme/readers-light.svg" alt="AGENTS.md holds three rules. A page leaves it along two paths: one goes through CLAUDE.md, whose only line is @AGENTS.md, to Claude Code. The other goes straight to the other agents. Both end with the same rules." width="100%">
</picture></p>

Coding agents read their instructions from a Markdown file in your repository, and they do not agree on its name.

| File | Read by | What themis does |
|---|---|---|
| `AGENTS.md` | Codex, Cursor, GitHub Copilot and others | Holds the rules, under the size limit |
| `CLAUDE.md` | Claude Code | One line, `@AGENTS.md`: Claude Code puts the rules in its place |

You write the rules once: AGENTS.md for GitHub Copilot, Codex and Cursor, and the same text for Claude Code. Keep them in `AGENTS.md` if anyone uses another agent, because Codex and several others do not follow a reference. If everyone uses Claude Code, the rules can live in `CLAUDE.md` instead (setting `main_file`). [docs/hooks.md](docs/hooks.md#one-text-and-a-reference) lists what each tool does.

## From a vague rule to a clear one

<p align="center"><picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/readme/clear-dark.svg">
  <img src="assets/readme/clear-light.svg" alt="In Claude Code, someone asks for the rule Keep API handlers small. themis marks the word small with the note no-measure, Claude asks what counts as small, the answer is 40 lines at most, in src/api/, and AGENTS.md gets the rule API handlers in src/api/ are at most 40 lines each." width="100%">
</picture></p>

A rule helps when anyone can tell whether it was followed. Nobody can tell with "keep API handlers small", so an agent has to guess what you meant.

themis leaves a note (`no-measure` means the rule gives no limit) and Claude asks you for the missing fact, before it writes the rule or right after. Your answer goes into the rule. With no answer, the rule stays as you wrote it, and Claude does not make up a limit. Notes never block an edit ([full list](docs/gate.md)).

The exchange is shortened from the test sessions in [RESULTS.md](RESULTS.md). Claude Opus 5.5, the model we used, also asked without themis. In themis the question is one of the fixed steps, and the rule goes to the file every agent reads.

## How it works

<p align="center"><picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/readme/cap-dark.svg">
  <img src="assets/readme/cap-light.svg" alt="Four new lines would take AGENTS.md to about 2,760 tokens, past the 2,500 cap, so the edit is denied. Three lines are merged into one, the release steps move to docs/release.md, and the edit lands at about 2,470 tokens." width="100%">
</picture></p>

themis works through Claude Code hooks: small programs that run when a session starts and when Claude touches a file. It also brings a skill: instructions Claude reads before it edits a rule file, so a vague rule can get its question first. The picture shows step 2.

1. Claude starts to edit `CLAUDE.md` or `AGENTS.md`.
2. themis measures the result, with the files its `@` lines bring in. Past the limit (the cap in the picture) the edit is denied: Claude merges lines that say the same thing, or moves a long procedure to a doc and leaves a link.
3. The new rules are checked. Claude tells you what was flagged and why, and asks for what a vague rule leaves out. The edit still goes through.
4. The edit lands. If it put a rule in the file with the reference, themis reminds Claude that rules for every agent go in the other one.

Each new session starts with a check of both files. The full detail is in [docs/hooks.md](docs/hooks.md).

## Install

In Claude Code:

```text
/plugin marketplace add illien-dev/themis
/plugin install themis@themis
```

> [!IMPORTANT]
> themis needs Node.js 18 or later on your `PATH`. Nothing is built at install.

Then run `/themis:themis` once in each repository. It decides what to do from what it finds. With no rule file, it writes both. If two files hold rules, it turns them into one text, and asks you first when they differ. If you have only one, it reviews it, and `/themis:themis sync` adds the other.

<details><summary><b>Updates</b></summary>

Run `/plugin marketplace update themis`, then `/plugin update themis@themis`. Auto-update is off by default for third-party marketplaces (you can turn it on in `/plugin`).

</details>

## Use it: CLAUDE.md best practices, applied

<p align="center"><picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/readme/audit-dark.svg">
  <img src="assets/readme/audit-light.svg" alt="In Claude Code, /themis:themis audit is typed. Five rules get a verdict: Write clean code, cut; Uses TypeScript and ESLint, cut; NEVER skip the tests, rewrite; Never run git push --force, move to a hook; npm run check before a PR, keep. A card asks to apply the changes, Yes is clicked, the cut and moved rules are struck through, NEVER skip the tests becomes Don't skip the tests, and the card says 4 changes applied." width="100%">
</picture></p>

Type `/themis:themis audit` and every rule gets a verdict: keep, cut, rewrite, or move to a doc or a hook. A hook suits a ban like "never run `git push --force`": it stops the command, where a rule can only ask.

A shouted rule loses its capitals and keeps its meaning. Nothing changes until you say yes, and then Claude makes the changes. `/themis:themis init` writes a new file from your project, and `/themis:themis sync` leaves one text and a reference.

themis follows the usual CLAUDE.md best practices: it keeps commands nobody could guess, conventions that differ from the default, and known pitfalls. It cuts overviews, what the code already shows, and generic advice. Every mode and setting is in [docs/options.md](docs/options.md).

## Questions

<details><summary><b>Does it work?</b></summary>

We ran each case three times in Claude Code, and a script graded what the session left. Without themis, the request was Claude Code's own `/init` or the same task in plain words. The details are in [RESULTS.md](RESULTS.md).

| Case | Without themis | With themis |
|---|---:|---:|
| A new file is short and has the real pitfalls | 0/3 | 3/3 |
| A long file is pruned and its stale commands fixed | 0/3 | 3/3 |
| An addition near the limit stays under it | 0/3 | 3/3 |
| A session started in a subfolder follows the rules behind the reference | 0/3 | 3/3 |

</details>

<details><summary><b>Are the rules loaded twice?</b></summary>

No. Claude Code reads `CLAUDE.md`, finds `@AGENTS.md` and loads that text once.

One case needs help. In a session started in a subfolder, Claude Code does not load the text until you approve the reference, so themis tells Claude to read that file.

</details>

<details><summary><b>Why not a CLAUDE.md symlink to AGENTS.md?</b></summary>

It works, and themis leaves it alone. The reference does the same, and on Windows a link needs administrator rights or Developer Mode. You can also add lines under the reference that only Claude Code should read, and themis accepts them.

</details>

<details><summary><b>What if I edit one file in my editor?</b></summary>

Nothing stops you. Edit the one that holds the rules and there is nothing else to do. If both end up with rules, themis reports it at the next session start.

</details>

<details><summary><b>What about Cursor rules vs CLAUDE.md?</b></summary>

themis does not touch Cursor rules. It manages `CLAUDE.md`, `AGENTS.md` and `CLAUDE.local.md` (your private notes for one project) only, and leaves `.cursor/rules` as they are. Cursor reads `AGENTS.md`, so it still gets the same text.

</details>

<details><summary><b>Can I change the limit, or build it myself?</b></summary>

The limit, the file that holds the rules and the rule check are settings, listed in [docs/options.md](docs/options.md). Building and testing themis is covered in [docs/development.md](docs/development.md).

</details>

## Limits

- **Repeated rules are found in Node projects only.** themis compares a rule with `package.json`, and in other projects it keeps the rule. The size limit, the notes on vague rules and the reference work in any repository.
- **It misses most redundant rules.** It catches about one in five, and what it flags is usually right. The word lists for vague rules find few too, so Claude looks at each new rule as well.
- **Rules in English or Spanish.** The phrase lists cover only those two languages.
- **Only Claude's edits are stopped.** Changes from your editor or from git are only reported after they happen.

The full list, with the measurements behind it, is in [docs/gate.md](docs/gate.md#limits).

## License

MIT, see [LICENSE](LICENSE). The logo and brand files are in [assets/brand/](assets/brand/README.md).
