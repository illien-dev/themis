# Options

The settings themis reads, and what each one changes. They are the plugin's `userConfig` options, declared in `.claude-plugin/plugin.json`; Claude Code asks for them when you enable the plugin and lets you change them in `/plugin`. The [README](../README.md) has the summary.

| Option | Default | What it does |
|---|---|---|
| `claude_md_cap` | `2500` | Maximum estimated tokens for a rule file with its imports. `0` turns the cap off. |
| `parity` | `true` | Copy edits between `CLAUDE.md` and `AGENTS.md` and report pairs that differ. Turn it off to manage only one of the two. |
| `gate` | `report` | What to do with a flagged rule: `report` (tell Claude, do not interrupt), `ask` (you confirm) or `off`. |
| `gate_paths` | `false` | Also flag a line such as "`src/x.ts`: parses the CSV" whose words all come from that file. |

## The skill's modes

`/themis:themis [init | audit | sync]`. Claude also loads the skill by itself before it creates or edits a rule file.

| Mode | What it does |
|---|---|
| `init` | Reads the manifest, scripts, CI and a few source files, runs the test and build commands, and writes only the lines the model would get wrong without. |
| `audit` | Marks every line keep, cut, move, rewrite or conflict, shows the table and the token estimate, then applies what you approve. |
| *edit* | No argument: what the skill does when Claude changes a rule file during other work. It adds what was asked in the shortest form. |
| `sync` | Brings a pair back to identical: creates the missing file, or shows the difference and asks which text is right. |

It keeps commands nobody could guess, conventions that differ from the framework default, gotchas and pointers to docs. It cuts overviews, what the code already shows, generic advice and long procedures, which move to a doc.

Every check of the rule gate, its verdicts, the accepted-rules file and the `gate.js` command line are in [gate.md](gate.md). How the hooks enforce the cap and keep the pair identical is in [hooks.md](hooks.md).
