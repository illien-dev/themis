# Development

How to build, test and release themis. The [README](../README.md) is for people who use it.

## Build and test

The tests need Node.js 22.18 or later, and the lint also covers `assets/`, so install there too:

```bash
npm ci && (cd assets/source && npm ci) && (cd assets/motion/source && npm ci)
npm run check    # typecheck, lint, build and test, in that order
```

The hooks are strict TypeScript in `hooks/*.ts`, compiled to `hooks/dist/`, which is committed because Claude Code runs a plugin straight from its repository. CI fails when `hooks/dist/` does not match its source.

## Run it from a clone

For one session from a local clone: `claude --plugin-dir <path-to-clone>`.

## Release

Raise `version` in `.claude-plugin/plugin.json` and `package.json` and add a section to `CHANGELOG.md`; CI tags and publishes it once it reaches `main`. Version 2.0.0 removed five skills; the migration notes are in [CHANGELOG.md](../CHANGELOG.md).

## Measurements

The A/B sessions behind the README's results, and the gate's precision on public repositories, are in [RESULTS.md](../RESULTS.md).
