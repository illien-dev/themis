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

<p align="center"><a href="#what-you-get">What you get</a> · <a href="#claudemd-vs-agentsmd">CLAUDE.md vs AGENTS.md</a> · <a href="#how-it-works">How it works</a> · <a href="#install">Install</a> · <a href="#use-it-claudemd-best-practices-applied">Use it</a> · <a href="#questions">Questions</a> · <a href="#limits">Limits</a></p>

---

**themis is a Claude Code plugin.** With it you sync CLAUDE.md and AGENTS.md without copying by hand. It settles CLAUDE.md vs AGENTS.md for you: Claude Code reads one file, while Codex, Cursor, GitHub Copilot and other agents read the other. You write one file and the other points to it. It stays short, and every new rule is checked before it lands.

It is for anyone who works with more than one coding agent and wants them all to follow the same rules. Every line in that file is read at the start of every session, so a shorter file also costs fewer tokens.

## What you get

<p align="center"><picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/readme/features-dark.svg">
  <img src="assets/readme/features-light.svg" alt="An AGENTS.md file with four parts lit one at a time: a size meter at 1,840 of 2,500 tokens, the rule Keep handlers small with the question how small, a warning that CLAUDE.md has rules too, and the command /themis:themis audit. A card names each one: size limit, rule check, one text, one command." width="100%">
</picture></p>

- **A size limit.** An edit that would take a rule file past about 2,500 tokens is stopped, and Claude is told to make it shorter.
- **A rule check.** A new rule that repeats what the project already shows, or says something generic like "write clean code", is flagged. When nobody could tell whether a rule was followed, as in "keep handlers small", Claude asks you what is missing: how small?
- **One text.** One file holds the rules and the other only points to it. If both hold rules, themis says so and asks you which text is right. It never picks one for you.
- **One command.** `/themis:themis` writes the file from your project, prunes it, or turns two files into one text.

## CLAUDE.md vs AGENTS.md

Coding agents read their instructions from a Markdown file in your repository, and they do not agree on its name.

| File | Read by | What themis does |
|---|---|---|
| `AGENTS.md` | Codex, Cursor, GitHub Copilot and others | Holds the rules, under the size limit |
| `CLAUDE.md` | Claude Code | One line, `@AGENTS.md`: Claude Code puts the rules in its place |

You write the rules once: AGENTS.md for GitHub Copilot, Codex and Cursor, and the same text for Claude Code. You can keep them in `CLAUDE.md` instead, but Codex, Kimi, opencode and others do not follow the reference and would get no rules. [docs/hooks.md](docs/hooks.md#one-text-and-a-reference) lists what each tool does.

## How it works

<p align="center"><picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/readme/cap-dark.svg">
  <img src="assets/readme/cap-light.svg" alt="Four new lines would take AGENTS.md to about 2,760 tokens, past the 2,500 cap, so the edit is denied. Three lines are merged into one, the release steps move to docs/release.md, and the edit lands at about 2,470 tokens." width="100%">
</picture></p>

themis works through Claude Code hooks: small programs that run when a session starts and when Claude touches a file.

1. Claude starts to edit `CLAUDE.md` or `AGENTS.md`.
2. themis measures the result. A file too long for the limit is sent back: Claude merges lines that say the same thing, or moves a long procedure to a doc and leaves a link.
3. The new rules are checked. Claude tells you what was flagged and why, and asks for what a vague rule leaves out.
4. The edit lands in the file that holds the rules. The other one needs no change.

Each new session starts with a check of both files. The full detail is in [docs/hooks.md](docs/hooks.md).

## Install

In Claude Code:

```text
/plugin marketplace add illien-dev/themis
/plugin install themis@themis
```

> [!IMPORTANT]
> themis needs Node.js 18 or later on your `PATH`. Nothing is built at install.

Then run `/themis:themis` once in each repository. It writes the two files, or reviews the ones you have. If you have only one of the two, or two copies from an earlier version, run `/themis:themis sync`.

<details><summary><b>Updates</b></summary>

Run `/plugin marketplace update themis`, then `/plugin update themis@themis`. Auto-update is off by default for third-party marketplaces (you can turn it on in `/plugin`).

</details>

## Use it: CLAUDE.md best practices, applied

<p align="center"><picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/readme/audit-dark.svg">
  <img src="assets/readme/audit-light.svg" alt="In Claude Code, /themis:themis audit is typed. Each rule of AGENTS.md gets a verdict: cut, cut, rewrite, move, keep. A card asks to apply the changes, Yes is clicked, the cut and moved rules are struck through, NEVER skip the tests becomes Don't skip the tests, and the card says 4 changes applied." width="100%">
</picture></p>

Type `/themis:themis audit` and every rule gets a verdict: keep, cut, move to a doc, or rewrite. Nothing changes until you say yes. `/themis:themis init` writes a new file from your project, and `/themis:themis sync` leaves one text and a reference.

The skill follows the usual CLAUDE.md best practices: it keeps commands nobody could guess, conventions that differ from the default, and known pitfalls. It cuts overviews, what the code already shows, and generic advice. Every mode and setting is in [docs/options.md](docs/options.md).

## Questions

<details><summary><b>Does it work?</b></summary>

In sessions on Claude Code with three runs per case, from [RESULTS.md](RESULTS.md):

| Case | Without themis | With themis |
|---|---:|---:|
| `init` writes a short file with the real pitfalls | 0/3 | 3/3 |
| `audit` prunes a long file and fixes stale commands | 0/3 | 3/3 |
| An addition near the limit stays under it | 0/3 | 3/3 |

</details>

<details><summary><b>Are the rules loaded twice?</b></summary>

No. Claude Code reads `CLAUDE.md`, finds `@AGENTS.md` and loads that text once.

</details>

<details><summary><b>Why not a CLAUDE.md symlink to AGENTS.md?</b></summary>

It works, and themis leaves it alone. The reference does the same without what a link needs on Windows, and Claude Code recommends it there. It also leaves room for lines only Claude Code should read.

</details>

<details><summary><b>What if I edit one file in my editor?</b></summary>

Nothing stops you. Edit the one that holds the rules and there is nothing else to do. If both end up with rules, themis reports it at the next session start.

</details>

<details><summary><b>What about Cursor rules vs CLAUDE.md?</b></summary>

themis does not touch Cursor rules. It manages `CLAUDE.md`, `AGENTS.md` and `CLAUDE.local.md` only, and leaves `.cursor/rules` as they are. Cursor reads `AGENTS.md`, so it still gets the same text.

</details>

<details><summary><b>Can I change the limit, or build it myself?</b></summary>

The limit, the file that holds the rules and the rule check are settings, listed in [docs/options.md](docs/options.md). Building and testing themis is covered in [docs/development.md](docs/development.md).

</details>

## Limits

- **The rule check reads Node projects.** It looks for evidence in `package.json` (in other projects it finds none and keeps the rule). The size limit and the reference work in any repository.
- **It misses most redundant rules.** It catches about one in five, and what it flags is usually right. The word lists for vague rules find few too, so Claude looks at each new rule as well.
- **English and Spanish.** Its phrase lists cover those two languages.
- **Only Claude's edits are stopped.** Changes from your editor or from git are only reported after they happen.

The full list, with the measurements behind it, is in [docs/gate.md](docs/gate.md#limits).

## License

MIT, see [LICENSE](LICENSE). The logo and brand files are in [assets/brand/](assets/brand/README.md).
