# Contributing to WebSticky

1. Fork the project on GitHub. Clone your fork, enter the directory and follow [local setup](STORAGE.md). Use Node 24, npm 11 and Git 2.x.
2. Branch from main with a short name such as `fix/quote-context` or `feat/filter-by-site`. Keep changes focused and explain any new permission.
3. Keep TypeScript strict, check storage and message inputs with Zod and preserve local-only operation. Never silently pick an ambiguous anchor. Use the existing editor and design conventions. Run `npm run format` and inspect the diff.
4. Add Vitest or DOM tests for the behavior. Run `npm run verify` with local Chromium. Check browser-only changes manually in a disposable profile. Include steps, actual results and any unverified cases.
5. Commit with a concise imperative subject, for example `fix: preserve quote context after insertion`. Push your branch to the fork and open a pull request targeting main.

Use the issue templates to reproduce ordinary bugs with fictional pages or explain a proposed improvement. Never submit user notes, profile directories, cookies, keys, raw logs or private screenshots. Only deliberately reviewed captures belong in docs/screenshots. See [Security](SECURITY.md) for confidential reports.

CI checks the dependency lockfile, types, lint, Vitest and the build. The persistent Chromium workflow remains a local release check until runner behavior has been validated.
