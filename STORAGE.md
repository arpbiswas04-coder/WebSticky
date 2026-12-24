# Local development storage

Run commands from the project root in PowerShell. No global install, Python environment or machine-wide variable is needed.

```powershell
. ./scripts/environment.ps1
npm.cmd ci
npx.cmd playwright install chromium
npm.cmd run verify
```

Dot-source the script again in a new shell before installing Playwright browsers. Existing user-level browser installations are left alone. The browser test defaults to the project directory when PLAYWRIGHT_BROWSERS_PATH is unset.

| Location | Contents |
| --- | --- |
| node_modules/ | Local dependencies, WXT and Vite tooling |
| .venv/npm/ | npm downloads and logs |
| .venv/playwright/ | Browser binaries |
| .venv/profiles/ | Temporary extension copies, test profiles and fictional records |
| .wxt/ | Generated framework types |
| screenshots/ | Local test captures, separate from reviewed docs/screenshots |
| .output/ | Production build and WXT ZIP |
| release/ | Optional local release copies |

## Reclaim space

Close test browsers, WXT and any processes using these folders. In File Explorer confirm you are inside this checkout. Remove only the disposable directories you choose from node_modules, .venv, .wxt and screenshots. Inspect .venv first for any local audit reports you want to keep. Keep .output and release, especially if Chrome loads the extension from one of them. Keep docs/screenshots, source, .git and both package files. No cleanup runs automatically.

Repeat the setup above to restore dependencies and browser binaries. Rebuilding can replace generated outputs. Store valuable release copies separately before rebuilding. Real notes live in Chrome's user profile and are separate from these development folders. Export them before replacing an installation.
